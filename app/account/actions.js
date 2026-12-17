"use server";

import { redirect } from "next/navigation";
import { storeClient, storeSession } from "../../lib/supabase";

const account = "/account";
const siteUrl = () => process.env.SITE_URL ?? "http://localhost:3086";
const value = (form, key) => String(form.get(key) ?? "");
const validPassword = (password) =>
  password.length >= 12 && password.length <= 72;

export async function signIn(form) {
  const client = await storeClient();
  if (!client) redirect(account + "?notice=unavailable");
  const { error } = await client.auth.signInWithPassword({
    email: value(form, "email").trim(),
    password: value(form, "password"),
  });
  redirect(error ? account + "?notice=signin" : account);
}

export async function register(form) {
  const client = await storeClient();
  if (!client) redirect(account + "?notice=unavailable");
  const password = value(form, "password");
  const name = value(form, "display_name").trim();
  if (!validPassword(password) || name.length < 1 || name.length > 100) {
    redirect(account + "?notice=registration");
  }

  const { data, error } = await client.auth.signUp({
    email: value(form, "email").trim(),
    password,
    options: {
      data: { display_name: name },
      emailRedirectTo: new URL("/account/confirm", siteUrl()).href,
    },
  });
  if (error) redirect(account + "?notice=registration");
  redirect(data.session ? account : account + "?notice=confirm");
}

export async function requestPasswordReset(form) {
  const client = await storeClient();
  if (!client) redirect(account + "?notice=unavailable");
  await client.auth.resetPasswordForEmail(value(form, "email").trim(), {
    redirectTo: new URL("/account/confirm", siteUrl()).href,
  });
  redirect(account + "?notice=reset-sent");
}

export async function updatePassword(form) {
  const { client, user } = await storeSession();
  if (!user) redirect(account);
  const password = value(form, "password");
  if (!validPassword(password)) redirect(account + "/reset?notice=failed");
  const { error } = await client.auth.updateUser({ password });
  if (error) redirect(account + "/reset?notice=failed");
  redirect(account + "?notice=password-updated");
}

export async function signOut() {
  const client = await storeClient();
  if (!client) redirect(account);
  const { error } = await client.auth.signOut({ scope: "local" });
  redirect(error ? account + "?notice=signout" : account);
}

export async function updateProfile(form) {
  const { client, user } = await storeSession();
  if (!user) redirect(account);
  const name = value(form, "display_name").trim();
  if (!name || name.length > 100) redirect(account + "?notice=profile-error");
  const { data, error } = await client
    .from("profiles")
    .update({ display_name: name })
    .eq("id", user.id)
    .select("id")
    .maybeSingle();
  redirect(
    account +
      (error || !data ? "?notice=profile-error" : "?notice=profile-saved"),
  );
}
