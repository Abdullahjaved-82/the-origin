import { createHash } from "node:crypto";
import { query, queryOne } from "../lib/db.js";
import { renderEmail, type Kind, type Order } from "./templates.js";
import { email, seal, sendEmail, unseal, type MailConfig, type Outcome } from "./resend.js";

type Job = {
  id: string;
  order_id: string;
  kind: Kind;
  attempts: number;
  lease: string;
  sealed: string | null;
  images: Record<string, string | null> | null;
};

// Atomic lease, committed before rendering or making an external request.
// Preserve customer event order while allowing admin delivery independently.
async function claim() {
  return queryOne<Job>(`with candidate as (
    select q.id from origin_store.email_outbox q
    where q.due_at <= now() and q.attempts < 6 and q.created_at > now()-interval '23 hours'
      and (q.kind='admin' or not exists (
        select from origin_store.email_outbox earlier where earlier.order_id=q.order_id
          and earlier.kind<>'admin' and earlier.id<q.id and earlier.due_at is not null))
    order by q.due_at,q.id limit 1 for update of q skip locked
  ) update origin_store.email_outbox q set lease=gen_random_uuid(),
      attempts=attempts+1, due_at=now()+interval '90 seconds'
    from candidate c where q.id=c.id returning q.*`);
}

export async function expireMail() {
  await query(`update origin_store.email_outbox set due_at=null,lease=null,sealed=null,images=null,
    result=case when attempts>=6 then 'failed' else 'expired' end
    where due_at is not null and (lease is null or due_at<=now())
      and (attempts>=6 or created_at<=now()-interval '23 hours')`);
}

async function readSnapshot(job: Job) {
  return queryOne<Order & { support: string | null }>(`select o.id,o.reference,
    o.created_at as "createdAt",o.customer_name as name,o.email,
    case when $2='admin' then o.phone else '' end as phone,
    case when $2='admin' then o.notes end as notes,
    concat_ws(', ',o.address_line1,nullif(o.address_line2,''),o.city,o.province_or_territory,o.postal_code,'Pakistan') as address,
    o.subtotal::text,o.delivery_charge::text as delivery,o.total::text,
    (select contact_details->>'email' from origin_store.website_settings where singleton) as support,
    (select sum((i.list_price-i.unit_price)*i.quantity)::text from origin_store.order_items i where i.order_id=o.id) as discount,
    (select jsonb_agg(jsonb_build_object('name',i.product_name,'slug',i.product_slug,
      'quantity',i.quantity,'listPrice',i.list_price::text,'unitPrice',i.unit_price::text,
      'lineTotal',i.line_total::text) order by i.product_slug)
      from origin_store.order_items i where i.order_id=o.id) as items
    from origin_store.orders o where o.id=$1`, [job.order_id, job.kind]);
}

async function deliver(job: Job, config: MailConfig, request: typeof fetch): Promise<Outcome> {
  const identity = createHash("sha256").update(job.order_id + "/" + job.kind).digest("hex");
  let body: string;
  if (job.sealed?.startsWith("body:")) {
    body = unseal(config.key, identity, job.sealed.slice(5));
  } else {
    const order = await readSnapshot(job);
    if (!order) return { result: "invalid" };
    const admin = job.kind === "admin";
    const to = admin ? config.admin : email(order.email);
    if (!to) return { result: admin ? "configuration" : "skipped" };
    const token = job.kind === "received" && job.sealed
      ? unseal(config.key, "receipt/" + to, job.sealed) : undefined;
    const message = renderEmail(job.kind, order, email(order.support) ?? config.reply, job.images ?? {}, token);
    body = JSON.stringify({ from: config.from, to: [to], reply_to: config.reply, ...message });
    // Freeze the exact request before the first send. Even a process crash,
    // CMS edit or template deployment cannot change a retried request body.
    const saved = await queryOne(`update origin_store.email_outbox set sealed=$3,images=null
      where id=$1 and lease=$2 and due_at>now() returning id`,
      [job.id, job.lease, "body:" + seal(config.key, identity, body)]);
    if (!saved) return { result: "retry" };
  }
  return sendEmail(config.key, identity, body, request);
}

export function retrySeconds(attempt: number, outcome: Outcome) {
  if (attempt >= 6 || !["quota", "retry"].includes(outcome.result)) return null;
  return Math.max(30 * 4 ** (attempt - 1), outcome.delay ?? 0);
}

export async function processOne(config: MailConfig, request: typeof fetch = fetch) {
  const job = await claim();
  if (!job) return null;
  let outcome: Outcome;
  try {
    outcome = await deliver(job, config, request);
  } catch (error) {
    const code = (error as { code?: string })?.code;
    outcome = { result: code === "ERR_OSSL_BAD_DECRYPT" ? "configuration" : "retry" };
  }
  const delay = retrySeconds(job.attempts, outcome);
  const result = delay === null && outcome.result === "retry" ? "failed" : outcome.result;
  await query(`update origin_store.email_outbox set lease=null,result=$3,
    due_at=case when $4::integer is not null then now()+make_interval(secs=>$4) end,
    sealed=case when $4::integer is null then null else sealed end,
    images=case when $4::integer is null then null else images end
    where id=$1 and lease=$2`, [job.id, job.lease, result, delay]);
  if (result !== "sent" && result !== "skipped") {
    console.warn("[mail]", job.kind, result, "attempt", job.attempts);
  }
  return outcome;
}

// One paced loop inside Express. No connection stays open while awaiting
// Resend. A stopped/crashed process leaves a reclaimable lease.
export function startMail(config: MailConfig | undefined) {
  let stopped = false;
  let timer: NodeJS.Timeout;
  let inFlight: Promise<void> | undefined;
  let pausedUntil = 0;
  let cleanupAt = 0;
  if (!config) console.warn("[mail] Delivery paused: check Railway email settings.");
  else if (!config.admin) console.warn("[mail] Admin notification address unavailable.");
  async function run() {
    let wait = 15_000;
    try {
      if (Date.now() >= cleanupAt) {
        await expireMail();
        cleanupAt = Date.now() + 300_000;
      }
      if (config && Date.now() >= pausedUntil && !stopped) {
        const outcome = await processOne(config);
        if (outcome) {
          wait = 750;
          if (outcome.result === "quota" || (outcome.result === "retry" && outcome.delay)) {
            pausedUntil = Date.now() + (outcome.delay ?? 60) * 1000;
          }
        }
      } else wait = 60_000;
    } catch {
      console.warn("[mail] Queue unavailable. Retrying later.");
      wait = 60_000;
    }
    if (!stopped) timer = setTimeout(tick, wait).unref();
  }
  function tick() {
    inFlight = run();
  }
  tick();
  return async () => {
    stopped = true;
    clearTimeout(timer);
    await inFlight;
  };
}
