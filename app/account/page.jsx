import { storeSession } from "../../lib/supabase";
import { orderFields } from "../../lib/store";
import { Orders } from "../orders";
import {
  register,
  requestPasswordReset,
  signIn,
  signOut,
  updateProfile,
} from "./actions";

export const metadata = { title: "Your account | The Golden Thread" };

const notices = {
  signin:
    "Couldn’t sign in. Check your email, password and email confirmation.",
  registration:
    "Couldn’t create the account. Check your email and use a password of at least 12 characters.",
  confirm: "Check your inbox for an account confirmation link.",
  "reset-sent": "If this email has an account, look for a password reset link.",
  "password-updated": "Your password has been updated.",
  "invalid-link":
    "This link is invalid or has expired. Request a new password reset link or try signing in.",
  "profile-error": "Couldn’t save your profile. Please try again.",
  "profile-saved": "Your profile has been saved.",
  signout: "Couldn’t sign out. Please try again.",
  unavailable: "Accounts are temporarily unavailable.",
};

export default async function Account({ searchParams }) {
  const [{ client, user }, { notice, page }] = await Promise.all([
    storeSession(),
    searchParams,
  ]);
  const orderPage = Math.max(
    1,
    Math.min(10000, Number.parseInt(page, 10) || 1),
  );
  const pageSize = 10;
  const offset = (orderPage - 1) * pageSize;
  const [profile, orders] = user
    ? await Promise.all([
        client
          .from("profiles")
          .select("display_name")
          .eq("id", user.id)
          .maybeSingle(),
        client
          .from("orders")
          .select(orderFields, { count: "exact" })
          .eq("customer_id", user.id)
          .order("created_at", { ascending: false })
          .order("id")
          .range(offset, offset + pageSize - 1),
      ])
    : [null, null];

  return (
    <main className="narrow account-page">
      <a href="/">← The Golden Thread</a>
      <h1>Your account</h1>
      {Object.hasOwn(notices, notice) && <p role="status">{notices[notice]}</p>}
      {!client ? (
        <p>Accounts are temporarily unavailable.</p>
      ) : user ? (
        <>
          <p>{user.email}</p>
          {profile.error || !profile.data ? (
            <p role="alert">Your profile is unavailable.</p>
          ) : (
            <form action={updateProfile}>
              <label>
                Name
                <input
                  name="display_name"
                  autoComplete="name"
                  defaultValue={profile.data.display_name}
                  maxLength={100}
                  required
                />
              </label>
              <button className="btn">Save profile</button>
            </form>
          )}
          <h2>My orders</h2>
          {orders.error ? (
            <p role="alert">Couldn’t load your orders. Please refresh.</p>
          ) : (
            <>
              <Orders orders={orders.data} />
              <div className="row">
                {orderPage > 1 && (
                  <a href={`/account?page=${orderPage - 1}`}>Previous orders</a>
                )}
                {orderPage * pageSize < orders.count && (
                  <a href={`/account?page=${orderPage + 1}`}>More orders</a>
                )}
              </div>
            </>
          )}
          <form action={signOut}>
            <button className="btn light">Sign out</button>
          </form>
        </>
      ) : (
        <>
          <h2>Sign in</h2>
          <form action={signIn}>
            <label>
              Email
              <input type="email" name="email" autoComplete="email" required />
            </label>
            <label>
              Password
              <input
                type="password"
                name="password"
                autoComplete="current-password"
                required
              />
            </label>
            <button className="btn">Sign in</button>
          </form>
          <details open={notice === "registration"}>
            <summary>Create an account</summary>
            <form action={register}>
              <label>
                Name
                <input
                  name="display_name"
                  autoComplete="name"
                  maxLength={100}
                  required
                />
              </label>
              <label>
                Email
                <input
                  type="email"
                  name="email"
                  autoComplete="email"
                  required
                />
              </label>
              <label>
                Password (12 characters minimum)
                <input
                  type="password"
                  name="password"
                  autoComplete="new-password"
                  minLength={12}
                  maxLength={72}
                  required
                />
              </label>
              <button className="btn">Create account</button>
            </form>
          </details>
          <details>
            <summary>Forgot your password?</summary>
            <form action={requestPasswordReset}>
              <label>
                Email
                <input
                  type="email"
                  name="email"
                  autoComplete="email"
                  required
                />
              </label>
              <button className="btn">Send reset link</button>
            </form>
          </details>
        </>
      )}
    </main>
  );
}
