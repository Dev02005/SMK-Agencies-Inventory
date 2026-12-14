import { getOrders, getProducts, getToday } from "@/lib/data";
import { OrdersBoard } from "./orders-board";

/** Every order for the board; `recent` for the main page. */
export async function OrdersData({ recent = false }: { recent?: boolean }) {
  const [orders, products, today] = await Promise.all([getOrders(), getProducts(), getToday()]);
  return <OrdersBoard orders={orders} products={products} today={today} recent={recent} />;
}
