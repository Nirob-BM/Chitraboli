const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const text = (value: unknown, min: number, max: number): value is string =>
  typeof value === "string" && value.trim().length >= min && value.length <= max;

export function stockIssue(product: { name: string; in_stock: boolean | null; stock_quantity: number | null } | undefined, quantity: number) {
  if (!product) return { success: false, code: "INSUFFICIENT_STOCK", error: "An item is no longer available. Please remove it from your cart." };
  if (product.in_stock === false || product.stock_quantity === 0) {
    return { success: false, code: "INSUFFICIENT_STOCK", error: `${product.name} is out of stock. Please remove it from your cart.` };
  }
  if (product.stock_quantity !== null && quantity > product.stock_quantity) {
    return { success: false, code: "INSUFFICIENT_STOCK", error: `Only ${product.stock_quantity} of ${product.name} are available. Please reduce the quantity in your cart.` };
  }
  return null;
}

/** Validate before hashing, querying inventory, or recording an order. */
export function validCheckoutRequest(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const b = value as Record<string, unknown>;
  if (!Array.isArray(b.items) || b.items.length < 1 || b.items.length > 100) return false;
  const quantities = new Map<string, number>();
  for (const item of b.items) {
    if (!item || typeof item !== "object" || typeof item.product_id !== "string" || !uuid.test(item.product_id) ||
      !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 999) return false;
    const sum = (quantities.get(item.product_id) ?? 0) + item.quantity;
    if (sum > 999) return false;
    quantities.set(item.product_id, sum);
  }
  if (b.quote === true) return true;
  if (typeof b.checkout_key !== "string" || !uuid.test(b.checkout_key) || !text(b.checkout_token, 32, 256)) return false;
  if (typeof b.expected_total !== "number" || !Number.isFinite(b.expected_total) || b.expected_total < 0) return false;
  if (b.session_id != null && !text(b.session_id, 1, 128)) return false;
  if (!["cod", "bkash", "nagad"].includes(String(b.payment_method))) return false;
  if (b.payment_flow != null && b.payment_flow !== "manual" && b.payment_flow !== "gateway") return false;
  if (b.transaction_id != null && !text(b.transaction_id, 0, 100)) return false;
  if (b.payment_method !== "cod" && b.payment_flow !== "gateway" && !text(b.transaction_id, 1, 100)) return false;
  if (!b.customer_details || typeof b.customer_details !== "object") return false;
  const c = b.customer_details as Record<string, unknown>;
  return text(c.name, 2, 100) && text(c.email, 3, 254) && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email.trim()) &&
    text(c.phone, 10, 16) && /^\+?\d{10,15}$/.test(c.phone.trim()) && text(c.address, 10, 500);
}

/** Prices are server inventory values; calculate in minor units. */
export function inventoryTotal(items: { price: number; quantity: number }[]): number | null {
  let minor = 0;
  for (const item of items) {
    if (!Number.isFinite(item.price) || item.price < 0 || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 999) return null;
    minor += Math.round(item.price * 100) * item.quantity;
    if (!Number.isSafeInteger(minor)) return null;
  }
  return minor / 100;
}