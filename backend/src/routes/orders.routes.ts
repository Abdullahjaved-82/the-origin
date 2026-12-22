import { createHash } from "node:crypto";
import { Router, type Request, type Response } from "express";
import { z } from "zod";
import { checkoutLimit, invalidateProductCache } from "../lib/cache.js";
import { hasPgCode, query, queryOne } from "../lib/db.js";
import { adminActorId, assertDatabaseConfigured } from "../lib/productsAdmin.js";
import { normalizeCheckoutItems, verifyCheckoutBag } from "../lib/storefront.js";
import { AppError, asyncHandler } from "../middleware/error.js";
import { env } from "../config/env.js";
import { receiptEnvelope } from "../email/resend.js";

const required = (max: number) =>
  z
    .string()
    .trim()
    .min(1, "Required")
    .max(max)
    .regex(/^[^\0]+$/);
const optional = (schema: z.ZodType<string>) =>
  z.preprocess((value) => (typeof value === "string" && !value.trim() ? null : value), schema.nullish());
const customerSchema = z.strictObject({
  name: required(160),
  phone: z
    .string()
    .trim()
    .max(32)
    .transform((value) => value.replace(/[ ()-]/g, "").replace(/^(?:0092|0|92)/, "+92"))
    .pipe(z.string().regex(/^\+923\d{9}$/, "Use a Pakistani mobile number such as 0300 1234567.")),
  email: optional(z.string().trim().max(254).pipe(z.email())),
  address_line1: required(300),
  address_line2: optional(required(300)),
  city: required(100),
  province_or_territory: z.enum([
    "Punjab",
    "Sindh",
    "Khyber Pakhtunkhwa",
    "Balochistan",
    "Islamabad Capital Territory",
    "Gilgit-Baltistan",
    "Azad Jammu and Kashmir",
  ]),
  postal_code: optional(
    z
      .string()
      .trim()
      .regex(/^\d{5}$/, "Enter five digits."),
  ),
  notes: optional(required(1000)),
});
const hex = z.string().regex(/^[0-9a-f]{64}$/);
const submission = z.strictObject({
  key: z.uuidv4(),
  token: hex,
  customer: customerSchema,
  items: z.unknown(),
  revision: hex,
});
const settings = z
  .strictObject({
    standard: z
      .string()
      .regex(/^\d{1,12}(\.\d{1,2})?$/, "Enter a non-negative PKR amount with up to two decimals."),
    minimum: z
      .string()
      .regex(/^\d{1,14}(\.\d{1,2})?$/, "Enter a valid PKR amount.")
      .nullable(),
    freeShipping: z.boolean(),
    cod: z.boolean(),
  })
  .refine((s) => !s.freeShipping || s.minimum !== null, {
    path: ["minimum"],
    message: "Enter the free delivery threshold.",
  });
const statuses = [
  "pending",
  "confirmed",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
  "returned",
] as const;
const filters = z.strictObject({
  status: z.enum(statuses).optional(),
  search: z
    .string()
    .trim()
    .max(40)
    .regex(/^[a-z0-9-]*$/i)
    .optional(),
  page: z.coerce.number().int().min(1).max(1000000).default(1),
});
const transition = z.strictObject({
  status: z.enum([...statuses, "refunded"]),
  received: z.boolean().default(false),
});

function parse<T>(schema: z.ZodType<T>, input: unknown): T {
  const parsed = schema.safeParse(input);
  if (!parsed.success)
    throw AppError.badRequest(
      "Please check the highlighted fields.",
      parsed.error.issues.map((i) => ({ field: i.path.join("."), message: i.message })),
    );
  return parsed.data;
}

function endpoint(handler: (req: Request, res: Response) => Promise<void>) {
  return asyncHandler(async (req, res) => {
    try {
      assertDatabaseConfigured();
      await handler(req, res);
    } catch (e) {
      if (e instanceof AppError) {
        if (e.statusCode === 429) res.set("Retry-After", "60");
        throw e;
      }
      if (hasPgCode(e, "P6001"))
        throw new AppError(409, "COD_DISABLED", "Cash on Delivery is currently unavailable.");
      if (hasPgCode(e, "P6002"))
        throw AppError.conflict("An item is unavailable in this quantity. Review your bag.");
      if (hasPgCode(e, "P6003") || hasPgCode(e, "23505"))
        throw new AppError(409, "ATTEMPT_CONFLICT", "Check your previous order before retrying.");
      if (hasPgCode(e, "P6004"))
        throw new AppError(
          409,
          "PRICE_CHANGED",
          "Prices or delivery changed. Review the updated total before placing your order.",
        );
      if (hasPgCode(e, "P6005")) throw AppError.notFound("Order not found.");
      if (hasPgCode(e, "P6006"))
        throw AppError.conflict("This change is unavailable. Refresh the order and check its status.");
      // Do not log order input, tokens or PostgreSQL's failing row.
      console.error("[orders] Request failed", (e as { code?: string }).code ?? "unknown");
      throw new AppError(503, "ORDERS_UNAVAILABLE", "Order service unavailable. Please retry.");
    }
  });
}

const digest = (token: string) => createHash("sha256").update(token).digest();
const statusSql = "case when o.status='packed' then 'processing' else o.status end";
const summary = `o.reference, o.created_at as "createdAt", ${statusSql} as status,
  o.payment_status as "paymentStatus", o.total::text`;

// Guest DTO is deliberately independent of the admin projection. One statement
// gives a consistent view of the items, status and timeline during an update.
async function readOrder(id: string, admin = false) {
  const privateFields = admin
    ? `o.id,o.customer_name as name,o.phone,o.email,o.address_line1,o.address_line2,
    o.city,o.province_or_territory,o.postal_code,o.notes,`
    : "";
  const order = await queryOne(
    `select ${privateFields} ${summary},
    o.subtotal::text,o.delivery_charge::text as delivery,
    (select sum((i.list_price-i.unit_price)*i.quantity)::text from origin_store.order_items i where i.order_id=o.id) as discount,
    (select jsonb_agg(jsonb_build_object('name',i.product_name,'slug',i.product_slug,
      'quantity',i.quantity,'listPrice',i.list_price::text,'unitPrice',i.unit_price::text,
      'lineTotal',i.line_total::text) order by i.product_slug)
      from origin_store.order_items i where i.order_id=o.id) as items,
    (select jsonb_agg(jsonb_build_object('event',h.event,'at',h.occurred_at,'status',h.status,
      'paymentStatus',h.payment_status) order by h.id) from origin_store.order_history h where h.order_id=o.id) as history
    from origin_store.orders o where o.id=$1`,
    [id],
  );
  if (!order) throw AppError.notFound("Order not found.");
  return order;
}

export const checkoutRouter = Router();
checkoutRouter.use((_req, res, next) => {
  res.set("Cache-Control", "private, no-store");
  next();
});
checkoutRouter.post(
  "/quote",
  endpoint(async (req, res) => {
    await checkoutLimit("quote", req.ip ?? "unknown", 60);
    const { items } = parse(z.strictObject({ items: z.unknown() }), req.body);
    const { items: lines } = await verifyCheckoutBag(items);
    const row = await queryOne("select origin_store.checkout_quote($1) as data", [
      JSON.stringify(lines),
    ]);
    res.json(row);
  }),
);
checkoutRouter.post(
  "/",
  endpoint(async (req, res) => {
    await checkoutLimit("place", req.ip ?? "unknown", 12);
    const { key, customer, items, revision, token } = parse(submission, req.body);
    const lines = normalizeCheckoutItems(items);
    await checkoutLimit("phone", customer.phone, 6);
    const placed = await queryOne<{ id: string }>(
      // The transaction-local setting is available only during the function
      // call. A replay does not insert history or replace the first envelope.
      `with context as materialized (select set_config('origin.receipt_envelope',$6,true))
       select origin_store.submit_checkout($1,$2,$3,$4,$5) as id from context`,
      [key, customer, JSON.stringify(lines), revision, digest(token),
        receiptEnvelope(env.RESEND_API_KEY, customer.email, token)],
    );
    await invalidateProductCache();
    res.json({ data: await readOrder(placed!.id) });
  }),
);
checkoutRouter.post(
  "/track",
  endpoint(async (req, res) => {
    await checkoutLimit("track", req.ip ?? "unknown", 60);
    const { token } = parse(z.strictObject({ token: hex }), req.body);
    const found = await queryOne<{ id: string | null }>("select origin_store.tracked_order($1) as id", [
      digest(token),
    ]);
    if (!found?.id) throw AppError.notFound("Order not found.");
    res.json({ data: await readOrder(found.id) });
  }),
);

// Mounted after requireAdmin in admin.routes.ts.
export const orderAdminRouter = Router();
const settingFields = 'standard::text,free_shipping as "freeShipping",minimum::text,cod';
orderAdminRouter.get(
  "/settings/delivery",
  endpoint(async (_req, res) => {
    res.json({ data: await queryOne(`select ${settingFields} from origin_store.delivery_settings`) });
  }),
);
orderAdminRouter.patch(
  "/settings/delivery",
  endpoint(async (req, res) => {
    const s = parse(settings, req.body);
    const data = await queryOne(
      `insert into origin_store.delivery_settings (standard,free_shipping,minimum,cod)
    values ($1,$2,$3,$4) on conflict (singleton) do update set standard=$1,free_shipping=$2,minimum=$3,cod=$4
    returning ${settingFields}`,
      [s.standard, s.freeShipping, s.minimum, s.cod],
    );
    res.json({ data });
  }),
);
orderAdminRouter.get(
  "/orders",
  endpoint(async (req, res) => {
    const { status, search, page } = parse(filters, req.query);
    const rows = await query(
      `select o.id,o.customer_name as name,o.city,${summary}
    from origin_store.orders o where ($1::text is null or ${statusSql}=$1)
      and o.reference like '%' || upper($2) || '%' order by o.created_at desc,o.id desc limit 26 offset $3`,
      [status ?? null, search ?? "", (page - 1) * 25],
    );
    res.json({ data: rows.slice(0, 25), more: rows.length > 25 });
  }),
);
orderAdminRouter.get(
  "/orders/:id",
  endpoint(async (req, res) => {
    res.json({ data: await readOrder(parse(z.uuid(), req.params.id), true) });
  }),
);
orderAdminRouter.patch(
  "/orders/:id",
  endpoint(async (req, res) => {
    const id = parse(z.uuid(), req.params.id);
    const { status, received } = parse(transition, req.body);
    await query("select origin_store.transition_order($1,$2,$3,$4)", [
      id,
      status,
      received,
      adminActorId(),
    ]);
    if (status === "cancelled" || status === "returned") await invalidateProductCache();
    res.json({ data: await readOrder(id, true) });
  }),
);
