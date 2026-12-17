import { redirect } from "next/navigation";
import { storeSession } from "../../../lib/supabase";
import { updatePassword } from "../actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Update password | The Golden Thread" };

export default async function ResetPassword({ searchParams }) {
  const { user } = await storeSession();
  if (!user) redirect("/account");
  const { notice } = await searchParams;
  return (
    <main className="narrow account-page">
      <a href="/account">← Your account</a>
      <h1>Update your password</h1>
      {notice === "failed" && (
        <p role="alert">Couldn’t update your password. Please try again.</p>
      )}
      <form action={updatePassword}>
        <label>
          New password
          <input
            name="password"
            type="password"
            autoComplete="new-password"
            minLength={12}
            maxLength={72}
            required
          />
        </label>
        <button className="btn">Update password</button>
      </form>
    </main>
  );
}
