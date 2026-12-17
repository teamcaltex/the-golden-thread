import { NextResponse } from "next/server";
import { storeClient } from "../../../lib/supabase";

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const origin = process.env.SITE_URL ?? "http://localhost:3086";
  const token_hash = searchParams.get("token_hash");
  const code = searchParams.get("code");
  const type = searchParams.get("type");
  const client = await storeClient();
  if (client && token_hash && ["email", "recovery"].includes(type)) {
    const { error } = await client.auth.verifyOtp({ token_hash, type });
    if (!error) {
      const path = type === "recovery" ? "/account/reset" : "/account";
      return NextResponse.redirect(new URL(path, origin));
    }
  } else if (client && code) {
    // Hosted projects can use Supabase's default confirmation and reset links.
    const { data, error } = await client.auth.exchangeCodeForSession(code);
    if (!error) {
      const path =
        data.redirectType === "recovery" ? "/account/reset" : "/account";
      return NextResponse.redirect(new URL(path, origin));
    }
  }

  return NextResponse.redirect(new URL("/account?notice=invalid-link", origin));
}
