import { randomUUID } from "node:crypto";
import { v2 as cloudinary } from "cloudinary";
import sharp from "sharp";
import { env } from "../config/env.js";
import { AppError } from "../middleware/error.js";
import { query, queryOne } from "./db.js";
import { isCloudinaryImage } from "./productInput.js";

export const MAX_BYTES = 4 * 1024 * 1024;
export const formats = new Map([["image/jpeg", "jpeg"], ["image/png", "png"], ["image/webp", "webp"]]);

function credentials() {
  const { CLOUDINARY_CLOUD_NAME: cloud_name, CLOUDINARY_API_KEY: api_key,
    CLOUDINARY_API_SECRET: api_secret } = env;
  if (!cloud_name || !/^[\w-]+$/.test(cloud_name) || !api_key || !api_secret) return null;
  return { cloud_name, api_key, api_secret, timeout: 30_000 };
}

// Decode all pixels, reject multi-frame files and strip metadata by re-encoding.
async function normalize(file: Buffer, mime: string) {
  try {
    const signature = mime === "image/jpeg" ? file.subarray(0, 3).equals(Buffer.from([255, 216, 255]))
      : mime === "image/png" ? file.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex"))
      : mime === "image/webp" && file.toString("latin1", 0, 4) === "RIFF"
        && file.toString("latin1", 8, 12) === "WEBP";
    if (!signature || file.length > MAX_BYTES) throw new Error();
    const image = sharp(file, { limitInputPixels: 24_000_000, failOn: "warning" });
    const meta = await image.metadata();
    if (meta.format !== formats.get(mime) || (meta.pages ?? 1) !== 1 ||
        meta.width > 10000 || meta.height > 10000) throw new Error();
    return await image.rotate().resize(2400, 2400, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 90 }).toBuffer();
  } catch {
    throw AppError.badRequest("Choose a valid still JPEG, PNG or WebP up to 24 megapixels and 10,000 pixels per side.");
  }
}

export async function uploadImage(file: Buffer, mime: string) {
  const auth = credentials();
  if (!auth) throw new AppError(503, "IMAGES_UNAVAILABLE", "Image uploads are not configured.");
  const bytes = await normalize(file, mime);
  const id = randomUUID();
  const publicId = "the-origin/products/" + id;
  // Reserve before contacting Cloudinary so even a lost response is recoverable.
  await query("insert into origin_store.image_uploads(id, cloud_name, public_id) values ($1,$2,$3)",
    [id, auth.cloud_name, publicId]);
  try {
    const result = await cloudinary.uploader.upload("data:image/webp;base64," + bytes.toString("base64"), {
      ...auth, public_id: publicId, overwrite: false, resource_type: "image",
    });
    const url = result.secure_url;
    if (result.public_id !== publicId || !isCloudinaryImage(url) ||
        !url.startsWith("https://res.cloudinary.com/" + auth.cloud_name + "/image/upload/") ||
        !url.endsWith("/" + publicId + ".webp")) throw new Error();
    await query("update origin_store.image_uploads set secure_url=$2 where id=$1", [id, url]);
    return { id, url };
  } catch {
    // Leave time for a timed-out request to finish before attempting destruction.
    await query("update origin_store.image_uploads set state='retired', cleanup_at=now()+interval '10 minutes' where id=$1", [id])
      .catch(() => undefined);
    throw AppError.upstream("Image upload failed. Please retry.");
  }
}

// Claim due records atomically. A crashed worker leaves a retryable lease.
// Only app-generated IDs in the configured cloud can ever be destroyed.
export async function cleanImages() {
  const auth = credentials();
  if (!auth) return;
  const due = await query<{ id: string; public_id: string }>(
    `with due as (
       select id from origin_store.image_uploads u
       where cleanup_at <= now() and cloud_name=$1 and state <> 'attached'
       and not exists (select from origin_store.product_images i
                       where i.cloudinary_public_id=u.public_id or i.secure_url=u.secure_url)
       and not exists (select from public.products p where p.image_url=u.secure_url)
       order by cleanup_at limit 10 for update skip locked
     )
     update origin_store.image_uploads u set state='retired', cleanup_at=now()+interval '15 minutes'
     from due where u.id=due.id returning u.id, u.public_id`, [auth.cloud_name]);
  for (const asset of due) {
    try {
      const response = await cloudinary.uploader.destroy(asset.public_id, { ...auth, invalidate: true });
      if (!["ok", "not found"].includes(response.result)) throw new Error();
      await queryOne("delete from origin_store.image_uploads where id=$1 and state='retired' returning id", [asset.id]);
    } catch {
      console.warn("[images] Cloudinary cleanup will be retried.");
    }
  }
}
