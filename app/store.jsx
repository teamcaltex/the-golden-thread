"use client";
import { useEffect, useRef, useState } from "react";
import {
  Search,
  UserRound,
  Heart,
  ShoppingBag,
  ChevronDown,
  ArrowRight,
  ArrowLeft,
  Menu,
  X,
  Minus,
  Plus,
  Trash2,
} from "lucide-react";
import { collections as edits, fabrics, price } from "../lib/store";
import { campaigns } from "./data";

const preferencesKey = "izya-preferences";
const legacyPreferencesKey = "golden-thread-preferences";
const initial = { cart: {}, saved: [] };
const logo = (
  <a href="/" className="brand">
    <img src="/icon.svg" alt="" />{" "}
    <span>
      Izya<small>BY CALTEX</small>
    </span>
  </a>
);
const photo = (product) =>
  product.image_url ? (
    <img
      src={product.image_url}
      alt={product.name}
      loading="lazy"
      referrerPolicy="no-referrer"
    />
  ) : (
    <div className="photo-placeholder" aria-hidden="true">
      <img src="/icon.svg" alt="" />
    </div>
  );

function Title({ children }) {
  return (
    <h2 className="title">
      <i />
      {children}
      <i />
    </h2>
  );
}
function Hero() {
  const [s, set] = useState(0),
    [edit, line, italic] = campaigns[s];
  return (
    <section
      className="hero"
      style={{ backgroundImage: "url(/hero" + s + ".webp)" }}
    >
      <div className="copy" key={s}>
        <div className="eyebrow">
          <i />
          The {edit} Edit
        </div>
        <h1>
          {line}
          <br />
          <em>{italic}</em>
        </h1>
        <a className="btn light" href={"#" + edit}>
          Explore Collection <ArrowRight />
        </a>
      </div>
      <div className="controls">
        <div className="pages">
          0{s + 1}
          <div>
            {campaigns.map(([e], i) => (
              <button
                key={e}
                aria-label={e + " campaign"}
                onClick={() => set(i)}
                className={s === i ? "active" : ""}
              />
            ))}
          </div>
          03
        </div>
        <div className="arrows">
          <button
            aria-label="Previous campaign"
            onClick={() => set((s + 2) % 3)}
          >
            <ArrowLeft />
          </button>
          <button aria-label="Next campaign" onClick={() => set((s + 1) % 3)}>
            <ArrowRight />
          </button>
        </div>
      </div>
    </section>
  );
}
export default function Store({ products, catalogUnavailable }) {
  const [data, set] = useState(initial),
    [ready, load] = useState(false),
    [route, go] = useState(""),
    [menu, toggle] = useState(""),
    [modal, show] = useState(""),
    [q, search] = useState(""),
    [sort, order] = useState("");
  const dialog = useRef(null);
  const cart = Object.fromEntries(
    products.flatMap((product) => {
      const quantity = Math.min(
        data.cart[product.id] ?? 0,
        product.stock_quantity,
      );
      return quantity > 0 ? [[product.id, quantity]] : [];
    }),
  );
  const saved = products
    .map((product) => product.id)
    .filter((id) => data.saved.includes(id));
  const lines = products.filter((product) => cart[product.id]);
  const total = lines.reduce(
    (amount, product) => amount + product.price_paise * cart[product.id],
    0,
  );
  const change = (patch) => set((old) => ({ ...old, ...patch }));

  useEffect(() => {
    try {
      // Remove account and order details stored by the old preview.
      localStorage.removeItem("thread-v1");
      const preferences = JSON.parse(
        localStorage.getItem(preferencesKey) ??
          localStorage.getItem(legacyPreferencesKey),
      );
      if (preferences) {
        set({
          cart: Object.fromEntries(
            Object.entries(preferences.cart ?? {}).filter(
              ([, quantity]) => Number.isInteger(quantity) && quantity > 0,
            ),
          ),
          saved: Array.isArray(preferences.saved) ? preferences.saved : [],
        });
      }
    } catch {}
    load(true);
    function navigate() {
      let hash = "";
      try {
        hash = decodeURIComponent(location.hash.slice(1));
      } catch {}
      go(hash);
      show("");
      toggle("");
      order("");
      window.scrollTo(0, 0);
    }
    navigate();
    addEventListener("hashchange", navigate);
    function close(e) {
      if (!e.target.closest("nav") || e.target.closest("a")) toggle("");
    }
    document.addEventListener("click", close);
    return () => {
      removeEventListener("hashchange", navigate);
      document.removeEventListener("click", close);
    };
  }, []);
  useEffect(() => {
    if (ready) {
      try {
        localStorage.setItem(preferencesKey, JSON.stringify(data));
        localStorage.removeItem(legacyPreferencesKey);
      } catch {}
    }
  }, [data, ready]);
  useEffect(() => {
    if (modal) {
      dialog.current.showModal();
      dialog.current.scrollTop = 0;
    } else dialog.current.close();
  }, [modal]);
  function quantity(id, n) {
    const c = { ...data.cart };
    if (n) c[id] = n;
    else delete c[id];
    change({ cart: c });
  }
  const count = Object.values(cart).reduce((a, b) => a + b, 0);
  function favorite(id) {
    return (
      <button
        aria-label={
          saved.includes(id) ? "Remove from wishlist" : "Save to wishlist"
        }
        className="heart"
        onClick={() =>
          change({
            saved: saved.includes(id)
              ? data.saved.filter((x) => x !== id)
              : [...data.saved, id],
          })
        }
      >
        <Heart fill={saved.includes(id) ? "currentColor" : "none"} />
      </button>
    );
  }
  const browse = (
    <>
      <a href="#New">New Arrivals</a>
      {[
        ["Sarees", ["All", ...fabrics]],
        ["Collections", edits],
      ].map(([label, values]) => (
        <div className="drop" key={label}>
          <button
            aria-expanded={menu === label}
            onClick={() => toggle(menu === label ? "" : label)}
          >
            {label}
            <ChevronDown size={14} />
          </button>
          {menu === label && (
            <div>
              {values.map((x) => (
                <a key={x} href={"#" + x}>
                  {x} {label === "Sarees" ? "Sarees" : "Edit"}
                </a>
              ))}
            </div>
          )}
        </div>
      ))}
      <a href="#Story">Our Story</a>
    </>
  );
  const current = products.find((p) => route === "item-" + p.id);
  const match = (p) =>
    [p.name, p.description, p.fabric, p.collection, p.color]
      .join(" ")
      .toLowerCase()
      .includes(q.trim().toLowerCase());
  let list = products.filter((p, i) =>
    route === "New"
      ? i < 8
      : route === "Wishlist"
        ? saved.includes(p.id)
        : route === "Search"
          ? match(p)
          : edits.includes(route)
            ? p.collection === route
            : fabrics.includes(route)
              ? p.fabric === route
              : true,
  );
  if (sort) list.sort((a, b) => (a.price_paise - b.price_paise) * Number(sort));
  const grid = (arr) => (
    <div className="grid">
      {arr.map((p) => (
        <div className="product" key={p.id}>
          <a href={"#item-" + p.id}>
            <div className="frame">{photo(p)}</div>
            <h3>{p.name}</h3>
            <div className="row">
              <span>{p.color}</span>
              {price(p.price_paise)}
            </div>
          </a>
          {favorite(p.id)}
        </div>
      ))}
    </div>
  );
  const button = (
    <a href="#All" className="btn">
      Shop all sarees <ArrowRight />
    </a>
  );
  const emptyCatalog = catalogUnavailable
    ? "The catalogue is temporarily unavailable."
    : "No sarees are available here yet.";

  return (
    <>
      <header>
        <button
          className="mobile"
          aria-label="Menu"
          onClick={() => show("Menu")}
        >
          <Menu />
        </button>
        {logo}
        <nav>{browse}</nav>
        <div className="tools">
          <button
            aria-label="Search"
            onClick={() => {
              search("");
              show("Search");
            }}
          >
            <Search />
          </button>
          <a className="desktop" href="/account" aria-label="Account">
            <UserRound />
          </a>
          <a className="desktop" href="#Wishlist" aria-label="Wishlist">
            <Heart />
            {saved.length > 0 && <b>{saved.length}</b>}
          </a>
          <button
            aria-label="Shopping bag"
            onClick={() => show("Shopping bag")}
          >
            <ShoppingBag />
            <b>{count}</b>
          </button>
        </div>
      </header>
      <main>
        {!route ? (
          <>
            <Hero />
            <section className="block">
              <Title>Shop by Collection</Title>
              <div className="grid edits">
                {edits.map((edit) => {
                  const representative = products.find(
                    (product) =>
                      product.collection === edit && product.image_url,
                  );
                  return (
                    <a
                      href={"#" + edit}
                      key={edit}
                      className={representative ? "" : "collection-placeholder"}
                    >
                      {representative && photo(representative)}
                      <h3>
                        {edit} <ArrowRight />
                      </h3>
                    </a>
                  );
                })}
              </div>
            </section>
            <section className="block center">
              <Title>New Arrivals</Title>
              {products.length ? (
                grid(products.slice(0, 4))
              ) : (
                <p>{emptyCatalog}</p>
              )}
              <a className="btn" href="#New">
                View New Arrivals <ArrowRight />
              </a>
            </section>
          </>
        ) : route === "Story" ? (
          <section className="story">
            <img src="/hero1.webp" alt="Ivory silk campaign" />
            <div>
              <small>BY CALTEX</small>
              <h2>Our Story</h2>
              <p>
                Izya began with a familiar ritual. A mother opens
                her wardrobe, lifts a saree from its folds and tells you where
                she wore it.
              </p>
              <p>
                Our first collection at Caltex pairs the silks of those memories
                with lighter tissues and flowing georgettes. Choose a piece for
                the occasion you have in mind, then wear it for years to come.
              </p>
              {button}
            </div>
          </section>
        ) : current ? (
          <section className="detail">
            {photo(current)}
            <div>
              <a href={current.collection ? "#" + current.collection : "#All"}>
                ←{" "}
                {current.collection
                  ? "The " + current.collection + " Edit"
                  : "All Sarees"}
              </a>
              <h2>{current.name}</h2>
              <h3>{price(current.price_paise)}</h3>
              <article>
                {current.color} · {current.fabric}
                {current.description && <p>{current.description}</p>}
              </article>
              <div className="row">
                <button
                  className="btn"
                  disabled={
                    !current.stock_quantity ||
                    (cart[current.id] || 0) >= current.stock_quantity
                  }
                  onClick={() => {
                    quantity(current.id, (cart[current.id] || 0) + 1);
                    show("Shopping bag");
                  }}
                >
                  {!current.stock_quantity
                    ? "Out of stock"
                    : (cart[current.id] || 0) >= current.stock_quantity
                      ? "In your bag"
                      : "Add to bag"}
                  <ShoppingBag />
                </button>
                {favorite(current.id)}
              </div>
            </div>
          </section>
        ) : route === "Checkout" ? (
          <section className="narrow center">
            <h2>Checkout is currently unavailable</h2>
            <button className="btn" onClick={() => show("Shopping bag")}>
              View bag
            </button>
          </section>
        ) : route.startsWith("item-") ? (
          <section className="narrow center">
            <h2>
              {catalogUnavailable
                ? "Catalogue unavailable"
                : "Saree unavailable"}
            </h2>
            {button}
          </section>
        ) : (
          <section className="block">
            <Title>
              {{
                New: "New Arrivals",
                All: "All Sarees",
                Search: "Search",
                Wishlist: "Wishlist",
              }[route] || route + (edits.includes(route) ? " Edit" : " Sarees")}
            </Title>
            {route === "Search" && (
              <input
                value={q}
                placeholder="Search sarees"
                onChange={(e) => search(e.target.value)}
              />
            )}
            <div className="row bar">
              {list.length} sarees
              <select
                aria-label="Sort"
                value={sort}
                onChange={(e) => order(e.target.value)}
              >
                <option value="">Featured</option>
                <option value="1">Price low to high</option>
                <option value="-1">Price high to low</option>
              </select>
            </div>
            {list.length ? (
              grid(list)
            ) : (
              <div className="center">
                <p>
                  {route === "Wishlist"
                    ? "Save your favourite sarees with the heart icon."
                    : route === "Search" &&
                        !catalogUnavailable &&
                        products.length
                      ? "No sarees found. Try a fabric or colour."
                      : emptyCatalog}
                </p>
                {button}
              </div>
            )}
          </section>
        )}
      </main>
      <footer>
        {logo}
        <a href="/#All">All Sarees</a>
        <a href="/#Story">Our Story</a>
        <a href="/account">Account</a>
        <span>© Caltex 2026</span>
      </footer>
      <dialog
        ref={dialog}
        onCancel={() => show("")}
        onClick={(e) => {
          if (e.target === dialog.current) show("");
        }}
      >
        <div
          className="panel"
          onClick={(e) => {
            if (e.target.closest("a")) show("");
          }}
        >
          <div className="row">
            <h2>{modal}</h2>
            <button aria-label="Close" onClick={() => show("")}>
              <X />
            </button>
          </div>
          {modal === "Menu" && (
            <div className="links">
              <a href="#New">New Arrivals</a>
              <a href="#All">All Sarees</a>
              {[...fabrics, ...edits].map((x) => (
                <a key={x} href={"#" + x}>
                  {x} {edits.includes(x) ? "Edit" : "Sarees"}
                </a>
              ))}
              <a href="#Story">Our Story</a>
              <a href="#Wishlist">Wishlist</a>
              <a href="/account">Account</a>
            </div>
          )}
          {modal === "Search" && (
            <>
              <input
                autoFocus
                placeholder="Search by name, fabric or colour"
                value={q}
                onChange={(e) => search(e.target.value)}
              />
              {products
                .filter(match)
                .slice(0, 4)
                .map((p) => (
                  <a key={p.id} className="line" href={"#item-" + p.id}>
                    {photo(p)}
                    {p.name}
                  </a>
                ))}
              {products.some(match) ? (
                <a href="#Search" className="btn">
                  View all results
                </a>
              ) : (
                <p>{catalogUnavailable ? emptyCatalog : "No matches found"}</p>
              )}
            </>
          )}
          {modal === "Shopping bag" &&
            (count ? (
              <>
                {lines.map((p) => (
                  <div className="line" key={p.id}>
                    {photo(p)}
                    <div>
                      <a href={"#item-" + p.id}>{p.name}</a>
                      <p>{price(p.price_paise * cart[p.id])}</p>
                      <div className="row">
                        <button
                          aria-label="Decrease"
                          onClick={() => quantity(p.id, cart[p.id] - 1)}
                        >
                          <Minus />
                        </button>
                        {cart[p.id]}
                        <button
                          aria-label="Increase"
                          disabled={cart[p.id] >= p.stock_quantity}
                          onClick={() => quantity(p.id, cart[p.id] + 1)}
                        >
                          <Plus />
                        </button>
                        <button
                          aria-label="Remove"
                          onClick={() => quantity(p.id, 0)}
                        >
                          <Trash2 />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
                <div className="row">
                  <strong>Subtotal</strong>
                  <strong>{price(total)}</strong>
                </div>
                <p>Checkout is currently unavailable.</p>
              </>
            ) : (
              <>
                <p>Your bag is empty.</p>
                {button}
              </>
            ))}
        </div>
      </dialog>
    </>
  );
}
