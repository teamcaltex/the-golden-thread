import { createServerClient } from "@supabase/ssr";
import { NextResponse } from "next/server";
import {
  supabaseConfigured,
  supabaseKey,
  supabaseUrl,
} from "./lib/supabase-config";

export async function proxy(request) {
  let response = NextResponse.next({ request });
  if (!supabaseConfigured) return response;

  const client = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookies, headers) => {
        for (const { name, value } of cookies) {
          request.cookies.set(name, value);
        }
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookies) {
          response.cookies.set(name, value, options);
        }
        for (const [name, value] of Object.entries(headers ?? {})) {
          response.headers.set(name, value);
        }
      },
    },
  });

  await client.auth.getClaims();
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = {
  matcher: ["/account/:path*", "/admin/:path*"],
};
