import { isCloudinaryImage } from "../lib/productInput.js";

export const kinds = ["received", "admin", "confirmed", "shipped", "delivered", "cancelled"] as const;
export type Kind = typeof kinds[number];
export type Order = {
  id: string;
  reference: string;
  createdAt: Date;
  name: string;
  phone: string;
  email: string | null;
  address: string;
  notes: string | null;
  subtotal: string;
  delivery: string;
  total: string;
  discount: string;
  items: {
    slug: string; name: string; quantity: number;
    unitPrice: string; listPrice: string; lineTotal: string;
  }[];
};

const site = "https://www.theorigincare.com";
const photos = new Map([
  ["daily-hydration-moisturizer", "/images/home/moisturizer.webp"],
  ["natural-glow-bb-cream", "/images/home/bb-cream.webp"],
]);
const titles = {
  received: "We've received your order",
  admin: "New order",
  confirmed: "Your order is confirmed",
  shipped: "Your order has shipped",
  delivered: "Your order has been delivered",
  cancelled: "Your order has been cancelled",
};
const message = {
  received: "Thank you for shopping with The Origin. We’ve received your order and it’s awaiting confirmation.",
  admin: "Review this new Cash on Delivery order in the admin dashboard.",
  confirmed: "We’ve confirmed your order. We’ll let you know when it ships.",
  shipped: "Your order is on its way. Please have the Cash on Delivery total ready when it arrives.",
  delivered: "Thank you for choosing The Origin. We hope you enjoy your new essentials.",
  cancelled: "Your order has been cancelled. No payment is due. If you have any questions, please reply to this email.",
};

function escape(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

export function money(amount: string) {
  const [whole, fraction] = amount.split(".");
  return BigInt(whole!).toLocaleString("en-PK") + (Number(fraction) ? "." + fraction!.padEnd(2, "0") : "");
}

const table = '<table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="border-collapse:collapse;width:100%">';
const rule = "border-top:1px solid #ddd6c7;";
const label = "font:600 11px Arial,sans-serif;letter-spacing:1.6px;text-transform:uppercase;color:#586b4d;";
const body = "font:15px/1.6 Arial,sans-serif;color:#333a2b;overflow-wrap:anywhere;word-break:break-word;";
const price = (value: string) => "PKR " + money(value);

export function renderEmail(kind: Kind, order: Order, support: string,
  images: Record<string, string | null> = {}, token?: string) {
  if (!/^OR-[0-9A-F]{12}$/.test(order.reference)) throw new Error("Invalid order reference");
  const admin = kind === "admin";
  const details = admin || kind === "received";
  const ref = "#" + order.reference;
  const date = new Intl.DateTimeFormat("en-PK", {
    timeZone: "Asia/Karachi", dateStyle: "medium", timeStyle: "short",
  }).format(order.createdAt) + " PKT";
  const subject = admin ? `New order ${ref} | Rs. ${money(order.total)}` : `${titles[kind]} | The Origin ${ref}`;
  const greeting = admin ? "" : "Hello " + order.name + ",";
  const text = [titles[kind], ref + " · " + date, greeting, message[kind]];
  const rows: string[] = [];

  for (const line of details ? order.items : []) {
    const remote = images[line.slug];
    const local = photos.get(line.slug);
    const src = remote && isCloudinaryImage(remote) ? remote : local ? site + local : undefined;
    const unit = line.quantity + " × " + price(line.unitPrice);
    const was = money(line.listPrice) !== money(line.unitPrice) ? "List price " + price(line.listPrice) + " each" : "";
    text.push([line.name, unit, was, price(line.lineTotal)].filter(Boolean).join(" · "));
    rows.push(`<tr>
      ${!admin && src ? `<td width="70" style="${rule}padding:14px 8px 14px 0"><img src="${escape(src)}" width="62" alt="${escape(line.name)}" style="display:block;width:62px;height:auto;border:0"></td>` : ""}
      <td colspan="${!admin && !src ? 2 : 1}" style="${rule}${body}padding:14px 4px"><strong>${escape(line.name)}</strong><br>
        <span style="font-size:13px;color:#5a6054">${unit}${was ? "<br>" + was : ""}</span></td>
      <td align="right" style="${rule}${body}padding:14px 0;font-size:14px;white-space:nowrap">${price(line.lineTotal)}</td></tr>`);
  }
  const totals: string[] = [];
  function amount(name: string, value: string, total = false) {
    text.push(name + ": " + price(value));
    const style = total ? rule + "font:bold 18px Georgia,serif;padding:14px 0;" : "padding:5px 0;";
    totals.push(`<tr><td style="${style}">${name}</td><td align="right" style="${style}">${price(value)}</td></tr>`);
  }
  if (details) {
    if (Number(order.discount)) amount("Discount included", order.discount);
    amount("Subtotal", order.subtotal);
    amount("Delivery", order.delivery);
  }
  amount("Order total", order.total, true);
  const info = ["Cash on Delivery"];
  if (admin) info.push(order.name, order.phone, order.email || "No customer email");
  if (details) info.push(order.address);
  if (admin && order.notes) info.push("Customer notes: " + order.notes);
  if (kind === "confirmed" || kind === "shipped" || (kind === "received" && !token)) {
    info.push("For updates, use the private tracking link saved when you placed your order.");
  }
  text.push(...info);
  let action: [string, string] | undefined;
  if (admin) action = ["View Order", site + "/admin/orders/" + encodeURIComponent(order.id)];
  if (kind === "received" && token && /^[a-f0-9]{64}$/.test(token)) action = ["Track My Order", site + "/track#" + token];
  if (kind === "delivered") action = ["Continue Shopping", site + "/products"];
  if (action) text.push(action.join(": "));
  if (!admin) text.push("Customer care: " + support);
  text.push("The Origin · Because You Matter");
  const html = `<!doctype html>
<html lang="en-PK"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light"><title>${escape(subject)}</title>
<style>@media(max-width:520px){.sheet{padding:20px 16px!important}.edge{padding:12px 6px!important}h1{font-size:25px!important}}
@media(prefers-color-scheme:dark){.sheet,.summary{background:#faf7f2!important;color:#333a2b!important}}</style></head>
<body style="margin:0;background:#f4efe6;${body}">
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all">${escape(message[kind])}</div>
${table}<tr><td class="edge" align="center" bgcolor="#F4EFE6" style="padding:28px 12px">
<!--[if mso]><table role="presentation" width="600"><tr><td><![endif]-->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#faf7f2;border:1px solid #e8e2d5">
<tr><td class="sheet" bgcolor="#FAF7F2" style="padding:28px 36px;${body}">
<center><img src="${site}/images/logo-crop.png" width="${admin ? 80 : 106}" alt="The Origin" style="display:block;border:0;margin:0 auto 20px"></center>
<div style="${rule}padding-top:21px;${label}">Order ${ref}</div>
<div style="font-size:13px;color:#5a6054;margin-top:4px">${escape(date)}</div>
<h1 style="font:normal 29px/1.18 Georgia,serif;margin:18px 0;color:#333a2b">${escape(titles[kind])}</h1>
${greeting ? `<p style="margin:0 0 6px">${escape(greeting)}</p>` : ""}
<p style="margin:0 0 20px">${escape(message[kind])}</p>
${rows.length ? table + rows.join("") + "</table>" : ""}
<div class="summary" style="${body}background:#f4efe6;padding:10px 14px;margin:12px 0 20px">
${table}${totals.join("")}</table></div>
<div style="${label}">${details ? "Payment &amp; delivery" : "Payment method"}</div>
<p style="margin:7px 0 18px">${info.map(escape).join("<br>")}</p>
${action ? `<table role="presentation" cellpadding="0" cellspacing="0" align="center"><tr><td bgcolor="#37452F" style="mso-padding-alt:15px 26px;text-align:center">
<a href="${escape(action[1])}" style="display:inline-block;padding:15px 26px;color:#faf7f2;text-decoration:none;font:bold 14px Arial,sans-serif">${action[0]}</a></td></tr></table>${table}<tr><td height="20"></td></tr></table>` : ""}
${admin ? "" : `<p style="${rule}text-align:center;padding-top:18px;font-size:13px;margin:0">Questions? Reply to this email or contact<br><a style="color:#37452f" href="mailto:${escape(support)}">${escape(support)}</a></p>`}
</td></tr><tr><td align="center" bgcolor="#303B2C" style="padding:20px;color:#faf7f2;font:18px Georgia,serif">The Origin<br>
<span style="font:11px Arial,sans-serif;letter-spacing:1.8px;text-transform:uppercase;color:#e6d4ac">Because You Matter</span></td></tr></table>
<!--[if mso]></td></tr></table><![endif]--></td></tr></table></body></html>`;
  return { subject, html, text: text.filter(Boolean).join("\n\n") };
}
