export interface CheckoutIssue {
  error?: string;
  code?: string;
  total_amount?: number;
}

/** Read legacy non-2xx responses as well as normal checkout rejections. */
export async function readCheckoutIssue(data: unknown, error: unknown): Promise<CheckoutIssue> {
  if (data && typeof data === "object") return data as CheckoutIssue;
  if (error && typeof error === "object" && "context" in error && error.context instanceof Response) {
    try { return await error.context.clone().json(); } catch { /* use safe fallback */ }
  }
  return { error: "Could not check current prices and stock. Please try again." };
}