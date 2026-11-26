import { expect, test } from "bun:test";
import { readCheckoutIssue } from "../src/lib/checkoutResponse";

test("checkout reads structured rejection without a transport error", async () => {
  const issue={success:false,code:"INSUFFICIENT_STOCK",error:"Out of stock"};
  expect(await readCheckoutIssue(issue,null)).toEqual(issue);
});
test("checkout reads legacy HTTP rejection details without consuming its response", async () => {
  const context=new Response(JSON.stringify({code:"INSUFFICIENT_STOCK",error:"Out of stock"}),{status:400});
  expect((await readCheckoutIssue(null,{context})).code).toBe("INSUFFICIENT_STOCK");
  expect(context.bodyUsed).toBe(false);
});