/** Finds the order number in an order link such as https://www.fiverr.com/orders/FO4235C8CE686/activities, or takes it as typed. */
export function orderId(raw: string): string | null {
  const id = (/fiverr\.com\/(?:.*\/)?orders\/([a-z0-9]+)/i.exec(raw)?.[1] ?? raw.trim().replace(/^#/, "")).toUpperCase();
  return /^FO[A-Z0-9]{8,20}$/.test(id) ? id : null;
}

export const orderLink = (id: string) => `https://www.fiverr.com/orders/${id}/activities`;
