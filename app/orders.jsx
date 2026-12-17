import { orderStatusLabels, price, storeDate } from "../lib/store";

export function Orders({ orders, controls, customer }) {
  if (!orders.length) return <p>No orders yet.</p>;
  return (
    <div className="order-list">
      {orders.map((order) => (
        <article className="management-card" key={order.id}>
          <div className="row">
            <h3>Order {order.id.slice(0, 8).toUpperCase()}</h3>
            <span>{orderStatusLabels[order.status]}</span>
          </div>
          <p>
            <time dateTime={order.created_at}>
              {storeDate(order.created_at)}
            </time>
          </p>
          {customer && <p>{customer(order)}</p>}
          <ul>
            {order.order_items.map((item) => (
              <li key={item.id}>
                {item.product_name} · {item.sku} · {item.quantity} ×{" "}
                {price(item.unit_price_paise)}
              </li>
            ))}
          </ul>
          <p>
            <strong>{price(order.total_paise)}</strong>
          </p>
          {controls?.(order)}
        </article>
      ))}
    </div>
  );
}
