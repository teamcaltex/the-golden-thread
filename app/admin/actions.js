"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { storeClient } from "../../lib/supabase";
import { collections, fabrics, nextOrderStatuses } from "../../lib/store";
import { adminSession } from "./auth";

const value = (form, field) => String(form.get(field) ?? "").trim();
const integer = (input) => (/^-?\d+$/.test(input) ? Number(input) : NaN);
const uuid = (input) =>
  /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(input);

async function requireAdmin() {
  const { client, authorized } = await adminSession();
  if (!authorized) redirect("/admin");
  return client;
}

function result(tab, notice) {
  revalidatePath("/");
  revalidatePath("/admin");
  redirect(`/admin?tab=${tab}&notice=${notice}`);
}

export async function adminSignIn(form) {
  const client = await storeClient();
  if (!client) redirect("/admin");
  const { error } = await client.auth.signInWithPassword({
    email: value(form, "email"),
    password: String(form.get("password") ?? ""),
  });
  redirect(error ? "/admin?notice=signin" : "/admin");
}

export async function adminSignOut() {
  const client = await storeClient();
  if (!client) redirect("/admin");
  const { error } = await client.auth.signOut({ scope: "local" });
  redirect(error ? "/admin?notice=signout" : "/admin");
}

export async function saveProduct(form) {
  const client = await requireAdmin();
  const id = value(form, "id");
  const sku = value(form, "sku").toUpperCase();
  const name = value(form, "name");
  const description = value(form, "description");
  const fabric = value(form, "fabric");
  const color = value(form, "color");
  const collection = value(form, "collection") || null;
  const amount = value(form, "price");
  const imageUrl = value(form, "image_url");
  const image = URL.canParse(imageUrl) ? new URL(imageUrl) : null;
  const pricePaise = /^\d{1,7}(\.\d{1,2})?$/.test(amount)
    ? Math.round(Number(amount) * 100)
    : NaN;

  if (
    (id && !uuid(id)) ||
    !/^[A-Z0-9][A-Z0-9_-]{0,39}$/.test(sku) ||
    !name ||
    name.length > 120 ||
    description.length > 4000 ||
    !fabrics.includes(fabric) ||
    !color ||
    color.length > 80 ||
    (collection && !collections.includes(collection)) ||
    !Number.isInteger(pricePaise) ||
    pricePaise < 1 ||
    pricePaise > 100000000 ||
    (imageUrl &&
      (image?.protocol !== "https:" ||
        image.username ||
        image.password ||
        image.href.length > 2048))
  )
    result("products", "invalid-product");

  const product = {
    sku,
    name,
    description,
    fabric,
    color,
    collection,
    price_paise: pricePaise,
    image_url: image?.href ?? null,
    is_active: form.get("is_active") === "on",
  };
  let query;
  if (id) {
    query = client.from("products").update(product).eq("id", id);
  } else {
    const stock = integer(value(form, "stock_quantity"));
    if (!Number.isInteger(stock) || stock < 0 || stock > 1000000) {
      result("products", "invalid-product");
    }
    query = client
      .from("products")
      .insert({ ...product, stock_quantity: stock });
  }
  const { data, error } = await query.select("id").maybeSingle();
  if (error?.code === "23505") result("products", "duplicate-sku");
  result("products", error || !data ? "product-failed" : "product-saved");
}

export async function archiveProduct(form) {
  const client = await requireAdmin();
  const id = value(form, "id");
  if (!uuid(id)) result("products", "product-failed");
  const { data, error } = await client
    .from("products")
    .update({ is_active: false })
    .eq("id", id)
    .select("id")
    .maybeSingle();
  result("products", error || !data ? "product-failed" : "product-archived");
}

export async function adjustStock(form) {
  const client = await requireAdmin();
  const id = value(form, "id");
  const change = integer(value(form, "quantity_change"));
  if (
    !uuid(id) ||
    !Number.isInteger(change) ||
    !change ||
    Math.abs(change) > 1000000
  ) {
    result("products", "invalid-stock");
  }

  const { error } = await client.rpc("adjust_inventory", {
    product_id: id,
    quantity_change: change,
  });
  result(
    "products",
    error?.code === "23514"
      ? "invalid-stock"
      : error
        ? "stock-failed"
        : "stock-saved",
  );
}

export async function updateOrderStatus(form) {
  const client = await requireAdmin();
  const id = value(form, "id");
  const previous = value(form, "previous");
  const status = value(form, "status");
  if (
    !uuid(id) ||
    !Object.hasOwn(nextOrderStatuses, previous) ||
    !nextOrderStatuses[previous].includes(status)
  ) {
    result("orders", "order-conflict");
  }
  const { data, error } = await client
    .from("orders")
    .update({ status })
    .eq("id", id)
    .eq("status", previous)
    .select("id")
    .maybeSingle();
  result("orders", error || !data ? "order-conflict" : "order-saved");
}
