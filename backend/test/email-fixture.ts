import type { Order } from "../src/email/templates.js";

export const example: Order = {
  id: "11111111-1111-4111-8111-111111111111", reference: "OR-01AB23CD45EF",
  createdAt: new Date("2026-12-20T10:20:00Z"),
  name: "Amina Example", phone: "+923000000000", email: "amina@example.test",
  address: "12 Sample Lane, Model Town, Lahore, Punjab, Pakistan",
  notes: "Please call before delivery.",
  subtotal: "2700.00", delivery: "200.00", total: "2900.00", discount: "0.00",
  items: [
    { slug: "daily-hydration-moisturizer", name: "Daily Hydration Moisturizer",
      quantity: 1, listPrice: "1250.00", unitPrice: "1250.00", lineTotal: "1250.00" },
    { slug: "natural-glow-bb-cream", name: "Natural Glow BB Cream",
      quantity: 1, listPrice: "1450.00", unitPrice: "1450.00", lineTotal: "1450.00" },
  ],
};
