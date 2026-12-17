import { createClient } from "@supabase/supabase-js";
import {
  supabaseConfigured,
  supabaseKey,
  supabaseUrl,
} from "../lib/supabase-config";
import Store from "./store";

export const dynamic = "force-dynamic";

export default async function Home() {
  let products = [];
  let catalogUnavailable = !supabaseConfigured;
  if (supabaseConfigured) {
    const client = createClient(supabaseUrl, supabaseKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    // Read bounded pages so sorting and search also cover larger catalogs.
    const pageSize = 500;
    for (let start = 0; ; start += pageSize) {
      const { data, error } = await client
        .from("products")
        .select(
          "id, name, description, fabric, color, collection, price_paise, stock_quantity, image_url",
        )
        .eq("is_active", true)
        .order("created_at", { ascending: false })
        .order("id")
        .range(start, start + pageSize - 1);
      if (error) {
        catalogUnavailable = true;
        break;
      }
      products.push(...data);
      if (data.length < pageSize) break;
    }
  }

  return <Store products={products} catalogUnavailable={catalogUnavailable} />;
}
