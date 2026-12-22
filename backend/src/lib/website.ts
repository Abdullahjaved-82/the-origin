import { randomUUID } from "node:crypto";
import type { PoolClient } from "pg";
import { cacheGet, cacheSet, cacheInvalidate } from "./cache.js";
import { queryOne, withTransaction } from "./db.js";
import { AppError } from "../middleware/error.js";
import {
  schemas,
  policySchema,
  policySlugs,
  images,
  patch,
  type Fields,
  type Sections,
} from "./websiteInput.js";

type Versions = Record<string, string>;
type Policy = { slug: string; title: string; body: string; published: boolean; updatedAt: string };
type Snapshot = {
  revisions: Versions;
  homepage: Sections;
  contact_details: Fields;
  social_links: Fields;
  footer: Fields;
  announcement_enabled: boolean;
  announcement_text: string | null;
  announcement_url: string | null;
  announcement_label: string | null;
  assets: Record<string, string>;
  policies: Policy[];
  products: { id: string; slug: string; name: string }[];
  categories: { slug: string; name: string }[];
};
const live = "publication_status='published' and is_available";
const key = (section: string, rev?: string) =>
  "the-origin:website:v1:" + section + ":" + (rev || "initial");
const columns = { contact: "contact_details", social: "social_links", footer: "footer" } as const;
const conflict = () =>
  AppError.conflict(
    "This section changed in another session. Copy your edits and reload before saving again.",
  );

// One statement gives the editor a coherent snapshot of fields, drafts and revisions.
// The public query never selects policy bodies or unpublished rows.
async function snapshot(admin: boolean) {
  const row = await queryOne<Snapshot>(
    `select s.*,
    (select coalesce(jsonb_object_agg(id,secure_url),'{}') from origin_store.website_uploads where state='attached') assets,
    (select coalesce(jsonb_agg(to_jsonb(p) order by slug),'[]') from
      (select slug,title ${admin ? `,coalesce(body,'') body,published,updated_at as "updatedAt"` : ""}
       from origin_store.business_policies where slug=any($1::text[]) ${admin ? "" : "and published"}) p) policies
    ${
      admin
        ? `,(select coalesce(jsonb_agg(to_jsonb(p) order by name),'[]') from (select id,slug,name from public.products where ${live}) p) products,
    (select jsonb_agg(jsonb_build_object('slug',slug,'name',name) order by display_order) from origin_store.categories) categories`
        : ""
    }
    from origin_store.website_settings s where singleton`,
    [policySlugs],
  );
  if (!row) throw AppError.upstream();
  const sections: Sections = {};
  for (const [name, schema] of Object.entries(schemas)) {
    let raw: unknown = row.homepage[name];
    if (Object.hasOwn(columns, name)) raw = row[columns[name as keyof typeof columns]];
    if (name === "announcement") {
      if (!row.revisions.announcement && row.announcement_text === null) continue;
      raw = {
        enabled: row.announcement_enabled,
        text: row.announcement_text ?? "",
        url: row.announcement_url ?? "",
        label: row.announcement_label ?? "",
      };
    }
    const parsed = schema.safeParse(raw);
    if (parsed.success) {
      sections[name] = parsed.data;
    } else if (name === "announcement") {
      sections[name] = { enabled: false };
    } else if (raw && typeof raw === "object") {
      // Older partial JSON can still supply valid overrides. Never forward
      // unknown fields, unchecked links or a value that failed validation.
      const known: Fields = {};
      for (const [field, validator] of Object.entries(schema.shape)) {
        const result = validator.safeParse((raw as Fields)[field]);
        if (result.success) known[field] = result.data;
      }
      if (Object.keys(known).length) sections[name] = known;
    }
    if (!admin && sections[name]?.enabled === false) sections[name] = { enabled: false };
  }
  return { row, sections };
}

export async function editor() {
  const { row, sections } = await snapshot(true);
  const dates: Versions = {};
  for (const { slug, title, body, published, updatedAt } of row.policies) {
    sections[slug] = { title, body, published };
    dates[slug] = updatedAt;
  }
  return {
    sections,
    dates,
    assets: row.assets,
    revisions: row.revisions,
    products: row.products,
    categories: row.categories,
  };
}

type PublicSettings = { sections: Sections; policies: { slug: string; title: string }[] };
// A DB revision fence prevents late cache fills (or a failed Redis DEL) from
// making old content visible. Check only selected catalogue references on hits.
export async function website() {
  const current = await queryOne<{ version: string; ids: string[] }>(`
    select revisions->>'site' as version, array(
      select id from public.products where ${live} and id::text in (
        select jsonb_array_elements_text(case when jsonb_typeof(homepage#>'{featured,products}')='array'
          then homepage#>'{featured,products}' else '[]'::jsonb end)
        union all select homepage#>>'{ritual,oneProduct}'
        union all select homepage#>>'{ritual,twoProduct}'
      )) ids from origin_store.website_settings where singleton`);
  if (!current) throw AppError.upstream();
  let result = await cacheGet<PublicSettings>(key("site", current.version));
  if (!result?.sections || !Array.isArray(result.policies)) {
    const { row, sections } = await snapshot(false);
    for (const { name, key: field, id } of images(sections))
      sections[name]![field] = row.assets[id] ?? "";
    result = { sections, policies: row.policies };
    await cacheSet(key("site", row.revisions.site), result, 300);
  }
  const { sections } = structuredClone(result);
  const ids = new Set(current.ids);
  const products = sections.featured?.products;
  if (sections.featured && Array.isArray(products))
    sections.featured.products = products.filter((id) => ids.has(id));
  const ritual = sections.ritual;
  if (ritual)
    for (const field of ["oneProduct", "twoProduct"])
      if (!ids.has(String(ritual[field]))) ritual[field] = "";
  return { sections, policies: result.policies };
}

export async function policy(slug: string) {
  if (!policySlugs.some((s) => s === slug)) throw AppError.notFound();
  const version = await queryOne<{ revision: string }>(
    `select revisions->>$1::text revision
    from origin_store.website_settings,origin_store.business_policies where singleton and slug=$1 and published`,
    [slug],
  );
  if (!version) throw AppError.notFound();
  const cacheKey = key(slug, version.revision);
  const cached = await cacheGet<Policy>(cacheKey);
  if (cached) return cached;
  const data = await queryOne<Pick<Policy, "slug" | "title" | "body" | "updatedAt">>(
    `
    select slug,title,body,updated_at as "updatedAt" from origin_store.business_policies
    where slug=$1 and published`,
    [slug],
  );
  if (!data) throw AppError.notFound();
  await cacheSet(cacheKey, data, 300);
  return data;
}

async function reconcile(client: PoolClient, homepage: Sections) {
  const ids = [...new Set(images(homepage).map((asset) => asset.id))];
  const added = await client.query(
    `update origin_store.website_uploads set state='attached',cleanup_at=null
    where id=any($1::uuid[]) and secure_url is not null and (state='attached' or (state='pending' and cleanup_at>now()))`,
    [ids],
  );
  if (added.rowCount !== ids.length)
    throw AppError.badRequest("An image is unavailable or expired. Please upload it again.");
  await client.query(
    `update origin_store.website_uploads set state='retired',cleanup_at=now()+interval '15 minutes'
    where state='attached' and not (id=any($1::uuid[]))`,
    [ids],
  );
}

async function validateRelationships(client: PoolClient, name: string, value: Fields) {
  if (name === "categories") {
    const matched = await client.query(
      "select slug from origin_store.categories where slug=any($1::text[])",
      [value.order],
    );
    if (matched.rowCount !== (value.order as string[]).length)
      throw AppError.badRequest("Reload to see the current categories.");
  }
  if (name !== "featured" && name !== "ritual") return;
  const ids = [
    ...new Set(
      name === "featured"
        ? (value.products as string[])
        : [value.oneProduct, value.twoProduct].filter(Boolean),
    ),
  ];
  const matched = await client.query(
    `select id from public.products where ${live} and id=any($1::uuid[]) for share`,
    [ids],
  );
  if (matched.rowCount !== ids.length)
    throw AppError.badRequest("A selected product is no longer published. Remove or replace it.");
}

export async function saveSection(name: string, input: unknown) {
  const isPolicy = policySlugs.some((s) => s === name);
  if (!isPolicy && !Object.hasOwn(schemas, name)) throw AppError.notFound();
  const body = patch.safeParse(input);
  if (!body.success) throw AppError.badRequest("Invalid section or revision.");
  const schema = isPolicy ? policySchema : schemas[name as keyof typeof schemas];
  const parsed = schema.safeParse(body.data.value);
  if (!parsed.success)
    throw AppError.badRequest(
      "Please check the highlighted fields.",
      parsed.error.issues.map((issue) => ({ field: issue.path.join("."), message: issue.message })),
    );
  const value: Fields = parsed.data;
  const revision = randomUUID();
  const { old, updatedAt } = await withTransaction(async (client) => {
    const {
      rows: [row],
    } = await client.query<Pick<Snapshot, "homepage" | "revisions">>(
      "select homepage,revisions from origin_store.website_settings where singleton for update",
    );
    if (!row) throw AppError.upstream();
    const old = row.revisions;
    if ((old[name] ?? "") !== body.data.revision) throw conflict();
    await validateRelationships(client, name, value);
    let updatedAt: Date | undefined;
    if (isPolicy) {
      const result = await client.query<{ updated_at: Date }>(
        `update origin_store.business_policies
        set title=$2,body=$3,published=$4,updated_at=clock_timestamp() where slug=$1 returning updated_at`,
        [name, value.title, value.body, value.published],
      );
      if (!result.rows[0]) throw AppError.notFound();
      updatedAt = result.rows[0].updated_at;
    } else if (name === "announcement") {
      await client.query(
        `update origin_store.website_settings set announcement_enabled=$1,announcement_text=$2,
        announcement_url=$3,announcement_label=$4 where singleton`,
        [value.enabled, value.text, value.url, value.label],
      );
    } else if (Object.hasOwn(columns, name)) {
      const col = columns[name as keyof typeof columns];
      await client.query(`update origin_store.website_settings set ${col}=$1::jsonb where singleton`, [
        value,
      ]);
    } else {
      await reconcile(client, { ...row.homepage, [name]: value });
      await client.query(
        "update origin_store.website_settings set homepage=jsonb_set(homepage,array[$1::text],$2::jsonb) where singleton",
        [name, value],
      );
    }
    await client.query(
      "update origin_store.website_settings set revisions=revisions||$1::jsonb where singleton",
      [{ [name]: revision, site: revision }],
    );
    return { old, updatedAt };
  });
  await cacheInvalidate([key("site", old.site), ...(isPolicy ? [key(name, old[name])] : [])]);
  return { revision, value, updatedAt };
}
