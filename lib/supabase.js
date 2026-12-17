import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import {
  supabaseConfigured,
  supabaseKey,
  supabaseUrl,
} from "./supabase-config";

export async function storeClient() {
  if (!supabaseConfigured) return null;
  const cookieStore = await cookies();
  return createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (newCookies) => {
        try {
          for (const { name, value, options } of newCookies) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // The account proxy refreshes cookies before Server Components render.
        }
      },
    },
  });
}

export async function storeSession() {
  const client = await storeClient();
  if (!client) return { client, user: null };
  const { data } = await client.auth.getUser();
  return { client, user: data?.user ?? null };
}
