import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { env } from "../config/env.js";

/**
 * Server-side Supabase client.
 *
 * Uses the publishable (anon) key so that every query remains subject to the
 * table's RLS policies. These endpoints only read publicly available products,
 * so the elevated service-role key is neither needed nor appropriate.
 * Admin authentication verifies an explicit token per request. Never sign
 * a user into this shared client, which also serves public product queries.
 */
export const supabase: SupabaseClient = createClient(
  env.SUPABASE_URL,
  env.SUPABASE_PUBLISHABLE_KEY,
  {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  }
);

/**
 * The `products` table as it exists in Supabase.
 * Column names mirror the live schema exactly; nothing here is invented.
 */
export interface ProductRow {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  price: number;
  storefront_price: number;
  can_purchase: boolean;
  category: string;
  image_url: string | null;
  is_available: boolean;
  created_at: string;
}

export const PRODUCTS_TABLE = "products";

/** Columns selected for API responses — explicit, so schema drift is visible. */
export const PRODUCT_COLUMNS =
  "id,name,slug,description,price,storefront_price,can_purchase,category,image_url,is_available,created_at";
