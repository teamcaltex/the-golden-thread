import {
  collections,
  fabrics,
  nextOrderStatuses,
  orderFields,
  orderStatusLabels,
  price,
  storeDate,
} from "../../lib/store";
import { Orders } from "../orders";
import {
  adminSignIn,
  adminSignOut,
  adjustStock,
  archiveProduct,
  saveProduct,
  updateOrderStatus,
} from "./actions";
import { adminSession } from "./auth";

export const metadata = {
  title: "Store admin | The Golden Thread",
  robots: { index: false, follow: false },
};

const tabs = {
  products: "Products",
  customers: "Customers",
  orders: "Orders",
};

const notices = {
  signin: "Couldn’t sign in. Check your email and password.",
  signout: "Couldn’t sign out. Please try again.",
  "invalid-product": "Check the product details, price and HTTPS image URL.",
  "duplicate-sku": "That SKU already belongs to a product.",
  "product-saved": "Product saved.",
  "product-failed": "Couldn’t save the product. Refresh and try again.",
  "product-archived": "Product archived.",
  "invalid-stock":
    "Enter a nonzero adjustment that keeps stock between 0 and 1,000,000.",
  "stock-failed": "Couldn’t adjust inventory. Please try again.",
  "stock-saved": "Inventory updated.",
  "order-conflict":
    "Couldn’t update this order. Refresh to check its current status.",
  "order-saved": "Order status updated.",
};

function ProductForm({ product }) {
  return (
    <form action={saveProduct} className="product-form">
      {product && <input type="hidden" name="id" value={product.id} />}
      <label>
        SKU
        <input name="sku" maxLength={40} defaultValue={product?.sku} required />
      </label>
      <label>
        Name
        <input
          name="name"
          maxLength={120}
          defaultValue={product?.name}
          required
        />
      </label>
      <label>
        Fabric
        <select name="fabric" defaultValue={product?.fabric ?? fabrics[0]}>
          {fabrics.map((fabric) => (
            <option key={fabric}>{fabric}</option>
          ))}
        </select>
      </label>
      <label>
        Colour
        <input
          name="color"
          maxLength={80}
          defaultValue={product?.color}
          required
        />
      </label>
      <label>
        Collection
        <select name="collection" defaultValue={product?.collection ?? ""}>
          <option value="">Unassigned</option>
          {collections.map((collection) => (
            <option key={collection}>{collection}</option>
          ))}
        </select>
      </label>
      <label>
        Price (₹)
        <input
          name="price"
          type="number"
          step="0.01"
          min="0.01"
          max="1000000"
          defaultValue={product ? product.price_paise / 100 : undefined}
          required
        />
      </label>
      <label className="span-two">
        Image URL
        <input
          name="image_url"
          type="url"
          maxLength={2048}
          defaultValue={product?.image_url ?? ""}
        />
      </label>
      <label className="span-two">
        Description
        <textarea
          name="description"
          rows={3}
          maxLength={4000}
          defaultValue={product?.description}
        />
      </label>
      {!product && (
        <label>
          Opening stock
          <input
            name="stock_quantity"
            type="number"
            step="1"
            min="0"
            max="1000000"
            defaultValue="0"
            required
          />
        </label>
      )}
      <label className="checkbox-label">
        <input
          name="is_active"
          type="checkbox"
          defaultChecked={product?.is_active ?? false}
        />
        Visible in storefront
      </label>
      <button className="btn">
        {product ? "Save changes" : "Add product"}
      </button>
    </form>
  );
}

function ProductList({ products }) {
  return (
    <>
      <details className="management-card">
        <summary>Add a product</summary>
        <ProductForm />
      </details>
      {products.length === 0 && <p>No products on this page.</p>}
      {products.map((product) => (
        <article className="management-card" key={product.id}>
          <div className="row">
            <h3>{product.name}</h3>
            <span>{product.is_active ? "Visible" : "Archived or draft"}</span>
          </div>
          <p>
            {product.sku} · {price(product.price_paise)} ·{" "}
            {product.stock_quantity} in stock
          </p>
          <details>
            <summary>Edit product</summary>
            <ProductForm product={product} />
          </details>
          <form className="stock-form" action={adjustStock}>
            <input type="hidden" name="id" value={product.id} />
            <label>
              Stock change (use a negative number to remove units)
              <input
                name="quantity_change"
                type="number"
                step="1"
                min="-1000000"
                max="1000000"
                required
              />
            </label>
            <button className="btn">Adjust stock</button>
          </form>
          {product.is_active && (
            <form action={archiveProduct}>
              <input type="hidden" name="id" value={product.id} />
              <button className="btn light">Archive product</button>
            </form>
          )}
        </article>
      ))}
    </>
  );
}

function OrderControls({ order }) {
  const available = nextOrderStatuses[order.status];
  if (!available.length) return null;
  return (
    <form className="stock-form" action={updateOrderStatus}>
      <input type="hidden" name="id" value={order.id} />
      <input type="hidden" name="previous" value={order.status} />
      <label>
        Order status
        <select name="status" defaultValue="" required>
          <option value="" disabled>
            Select a status
          </option>
          {available.map((status) => (
            <option key={status} value={status}>
              {orderStatusLabels[status]}
            </option>
          ))}
        </select>
      </label>
      <button className="btn">Update status</button>
    </form>
  );
}

export default async function Admin({ searchParams }) {
  const [session, params] = await Promise.all([adminSession(), searchParams]);
  const { client, user, authorized, error } = session;
  const tab =
    typeof params.tab === "string" && Object.hasOwn(tabs, params.tab)
      ? params.tab
      : "products";
  const page = Math.max(
    1,
    Math.min(10000, Number.parseInt(params.page, 10) || 1),
  );
  const size = 20;
  const offset = (page - 1) * size;
  const notice =
    Object.hasOwn(notices, params.notice) && notices[params.notice];

  if (!authorized) {
    return (
      <main className="narrow account-page">
        <a href="/">← The Golden Thread</a>
        <h1>Store admin</h1>
        {notice && <p role="status">{notice}</p>}
        {!client ? (
          <p>Store administration is temporarily unavailable.</p>
        ) : user ? (
          <>
            <p role="alert">
              {error
                ? "Couldn’t verify store administrator access."
                : "This account doesn’t have store administrator access."}
            </p>
            <form action={adminSignOut}>
              <button className="btn">Sign out</button>
            </form>
          </>
        ) : (
          <form action={adminSignIn}>
            <label>
              Email
              <input
                name="email"
                type="email"
                autoComplete="username"
                required
              />
            </label>
            <label>
              Password
              <input
                name="password"
                type="password"
                autoComplete="current-password"
                required
              />
            </label>
            <button className="btn">Sign in</button>
          </form>
        )}
      </main>
    );
  }

  const fields = {
    products:
      "id, sku, name, description, fabric, color, collection, price_paise, stock_quantity, image_url, is_active",
    customers: "id, email, display_name, created_at",
    orders: orderFields,
  };

  const [list, active, ...counts] = await Promise.all([
    client
      .from(tab === "customers" ? "profiles" : tab)
      .select(fields[tab])
      .order("created_at", { ascending: false })
      .order("id")
      .range(offset, offset + size - 1),
    client
      .from("products")
      .select("id", { count: "exact", head: true })
      .eq("is_active", true),
    ...["products", "profiles", "orders"].map((table) =>
      client.from(table).select("id", { count: "exact", head: true }),
    ),
  ]);
  const ids =
    tab === "orders" && !list.error
      ? [
          ...new Set(
            list.data.map((order) => order.customer_id).filter(Boolean),
          ),
        ]
      : [];
  const buyers = ids.length
    ? await client
        .from("profiles")
        .select("id, display_name, email")
        .in("id", ids)
    : { data: [] };
  const customers = new Map(
    (buyers.data ?? []).map((profile) => [profile.id, profile]),
  );
  const currentCount = counts[Object.keys(tabs).indexOf(tab)].count;
  const customer = (order) => {
    const profile = customers.get(order.customer_id);
    if (!profile)
      return order.customer_id
        ? "Customer profile unavailable"
        : "No linked customer account";
    return profile.display_name
      ? `${profile.display_name} · ${profile.email}`
      : profile.email;
  };

  return (
    <main className="admin-page">
      <div className="admin-top row">
        <a href="/">← View storefront</a>
        <form action={adminSignOut}>
          <button className="btn light">Sign out</button>
        </form>
      </div>
      <h1>Store admin</h1>
      <div className="admin-metrics" aria-label="Store activity">
        <div>
          <strong>{active.count ?? "—"}</strong>
          <span>Visible products</span>
        </div>
        {Object.entries(tabs).map(([key, label], index) => (
          <div key={key}>
            <strong>{counts[index].count ?? "—"}</strong>
            <span>{label}</span>
          </div>
        ))}
      </div>
      <div
        className="admin-tabs"
        role="navigation"
        aria-label="Dashboard sections"
      >
        {Object.entries(tabs).map(([key, label]) => (
          <a
            key={key}
            href={`/admin?tab=${key}`}
            aria-current={tab === key ? "page" : undefined}
          >
            {label}
          </a>
        ))}
      </div>
      <h2>{tabs[tab]}</h2>
      {notice && <p role="status">{notice}</p>}
      {list.error ? (
        <p role="alert">Couldn’t load {tab}. Please refresh.</p>
      ) : (
        <>
          {tab === "products" && <ProductList products={list.data} />}
          {tab === "customers" &&
            (list.data.length ? (
              list.data.map((profile) => (
                <article className="management-card" key={profile.id}>
                  <h3>{profile.display_name || profile.email}</h3>
                  {profile.display_name && <p>{profile.email}</p>}
                  <p>Joined {storeDate(profile.created_at)}</p>
                </article>
              ))
            ) : (
              <p>No customer accounts on this page.</p>
            ))}
          {tab === "orders" && (
            <Orders
              orders={list.data}
              customer={customer}
              controls={(order) => <OrderControls order={order} />}
            />
          )}
          <div className="row admin-pagination">
            {page > 1 && (
              <a href={`/admin?tab=${tab}&page=${page - 1}`}>Previous page</a>
            )}
            {page * size < currentCount && (
              <a href={`/admin?tab=${tab}&page=${page + 1}`}>Next page</a>
            )}
          </div>
        </>
      )}
    </main>
  );
}
