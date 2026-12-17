import "server-only";
import { storeSession } from "../../lib/supabase";

export async function adminSession() {
  const session = await storeSession();
  if (!session.user) return { ...session, authorized: false, error: null };
  const { data, error } = await session.client.rpc("is_store_admin");
  return { ...session, authorized: data === true, error };
}
