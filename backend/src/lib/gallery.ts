import { createHash } from "node:crypto";
import type { PoolClient } from "pg";
import { AppError } from "../middleware/error.js";
import { isDatabaseConfigured, query, queryOne } from "./db.js";
import { isCloudinaryImage, type GalleryInput } from "./productInput.js";

interface ImageRow { id: string; url: string; alt: string }
const selectImages = `select id, secure_url as url, alt_text as alt
  from origin_store.product_images where product_id=$1 order by display_order`;

function gallery(images: ImageRow[], primary: string | null) {
  return { images, revision: createHash("sha256").update(JSON.stringify([primary, images])).digest("hex") };
}

export async function adminGallery(id: string, primary: string | null) {
  return gallery(await query<ImageRow>(selectImages, [id]), primary);
}

// Only invoked after the publishable client verifies visibility through RLS.
export async function publicProductDetails(id: string) {
  if (!isDatabaseConfigured()) return { images: [] };
  try {
    // Start from the product so editorial fields also work without gallery images.
    const row = await queryOne<{
      benefits: string[];
      ingredients: string | null;
      usage_instructions: string | null;
      images: { url: string; alt: string }[];
    }>(
      `select p.benefits, p.ingredients, p.usage_instructions,
         coalesce((select json_agg(json_build_object('url', i.secure_url, 'alt', i.alt_text)
                                   order by i.display_order)
                   from origin_store.product_images i where i.product_id=p.id), '[]') as images
       from public.products p
       where p.id=$1 and p.is_available and p.publication_status='published'`, [id]);
    if (!row) return null;
    return {
      images: row.images.filter(i => isCloudinaryImage(i.url)),
      benefits: row.benefits,
      ingredients: row.ingredients,
      usageInstructions: row.usage_instructions,
    };
  } catch {
    console.warn("[products] Detail fields unavailable, using the catalogue summary.");
    return { images: [] };
  }
}

// Caller holds the product lock until both the product and its gallery commit.
export async function saveGallery(client: PoolClient, product: {id: string; name: string; image_url: string | null},
  input: GalleryInput, creating: boolean) {
  const { id } = product;
  const current = (await client.query<ImageRow>(selectImages, [id])).rows;
  if (input.revision !== (creating ? "" : gallery(current, product.image_url).revision)) {
    throw AppError.conflict("The gallery has changed. Reload before saving.");
  }

  const ids = input.images.map(image => image.id);
  const removed = current.filter(image => !ids.includes(image.id)).map(image => image.id);
  if (removed.length) {
    await client.query(
      `update origin_store.image_uploads u set state='retired', cleanup_at=now()+interval '5 minutes'
       from origin_store.product_images i where i.product_id=$1 and i.id=any($2::uuid[])
       and u.id=i.id and i.cloudinary_public_id=u.public_id and u.state='attached'`, [id, removed]);
    await client.query("delete from origin_store.product_images where product_id=$1 and id=any($2::uuid[])", [id, removed]);
  }

  // The display_order uniqueness constraint from 001 is deferrable for swaps.
  await client.query("set constraints all deferred");
  for (const [order, image] of input.images.entries()) {
    const alt = image.alt || product.name;
    if (current.some(item => item.id === image.id)) {
      await client.query(
        "update origin_store.product_images set display_order=$3, alt_text=$4 where product_id=$1 and id=$2",
        [id, image.id, order, alt]);
    } else {
      const added = await client.query(
        `with asset as (
           update origin_store.image_uploads set state='attached', cleanup_at=null
           where id=$2 and state='pending' and secure_url is not null and cleanup_at>now()
           returning id, public_id, secure_url
         )
         insert into origin_store.product_images (product_id,id,cloudinary_public_id,secure_url,display_order,alt_text)
         select $1,id,public_id,secure_url,$3,$4 from asset`, [id, image.id, order, alt]);
      if (!added.rowCount) throw AppError.conflict("An upload expired or is already in use. Please upload again.");
    }
  }
  const saved = (await client.query<ImageRow>(selectImages, [id])).rows;
  const primary = saved[0]?.url ?? null;
  await client.query("update public.products set image_url=$2 where id=$1", [id, primary]);
  return { imageUrl: primary, gallery: gallery(saved, primary) };
}
