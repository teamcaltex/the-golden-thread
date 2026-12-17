export const collections = ["Festive", "Wedding", "Pastels", "Evening"];
export const fabrics = ["Silk", "Tissue", "Georgette", "Crepe", "Other"];

export const orderStatusLabels = {
  pending: "Pending",
  processing: "Processing",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export const nextOrderStatuses = {
  pending: ["processing", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
};

const currencyFormat = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

const dateFormat = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  dateStyle: "medium",
  timeStyle: "short",
});

export const price = (paise) => currencyFormat.format(paise / 100);
export const storeDate = (timestamp) => dateFormat.format(new Date(timestamp));

export const orderFields =
  "id, customer_id, created_at, status, total_paise, order_items(id, sku, product_name, unit_price_paise, quantity)";
