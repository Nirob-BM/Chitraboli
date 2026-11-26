import { expect, test } from "bun:test";
import { inventoryTotal, validCheckoutRequest, stockIssue } from "../supabase/functions/_shared/checkout-validation";
import { addressSchema, contactSchema, isSafeMenuUrl, profileUpdateSchema, reviewSchema } from "../src/lib/formValidation";

const request = {
  items:[{product_id:"aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",quantity:2}],
  checkout_key:"aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",checkout_token:"x".repeat(64),
  expected_total:200,payment_method:"cod",payment_flow:"gateway",
  customer_details:{name:"Test buyer",email:"qa@example.invalid",phone:"01308697630",address:"A complete delivery address"},
};
test("zero stock rejects checkout even if the product flag says in stock", () => {
  expect(stockIssue({name:"Pearl Drop Earrings",in_stock:true,stock_quantity:0},1)?.code).toBe("INSUFFICIENT_STOCK");
});
test("finite inventory rejects excess quantities but accepts the available quantity", () => {
  const product={name:"Jewellery",in_stock:true,stock_quantity:9};
  expect(stockIssue(product,10)?.success).toBe(false);
  expect(stockIssue(product,9)).toBeNull();
  expect(stockIssue({...product,stock_quantity:null},10)).toBeNull();
  expect(stockIssue({...product,in_stock:false},1)?.success).toBe(false);
  expect(stockIssue(undefined,1)?.success).toBe(false);
});
test("checkout validates contact details and bounded capabilities before querying",()=>{
  expect(validCheckoutRequest(request)).toBe(true);
  expect(validCheckoutRequest({...request,checkout_token:"x".repeat(257)})).toBe(false);
  expect(validCheckoutRequest({...request,customer_details:{...request.customer_details,email:"x".repeat(255)+"@a.co"}})).toBe(false);
  expect(validCheckoutRequest({...request,items:[null]})).toBe(false);
});
test("duplicate cart lines cannot bypass the 999-unit limit",()=>{
  expect(validCheckoutRequest({...request,items:[{...request.items[0],quantity:999},request.items[0]]})).toBe(false);
});
test("totals use inventory prices and minor-unit arithmetic",()=>{
  expect(inventoryTotal([{price:0.1,quantity:3},{price:0.2,quantity:1}])).toBe(0.5);
  expect(inventoryTotal([{price:-1,quantity:1}])).toBeNull();
  expect(inventoryTotal([{price:NaN,quantity:1}])).toBeNull();
});
test("contact rejects oversized or malformed form fields",()=>{
  const c={name:"Buyer",email:"qa@example.invalid",phone:"",subject:"Order question",message:"My order question"};
  expect(contactSchema.safeParse(c).success).toBe(true);
  expect(contactSchema.safeParse({...c,message:"x".repeat(5001)}).success).toBe(false);
  expect(contactSchema.safeParse({...c,phone:"not a phone"}).success).toBe(false);
});
test("reviews enforce rating and text limits",()=>{
  expect(reviewSchema.safeParse({reviewer_name:"Buyer",review_text:"Good",rating:5}).success).toBe(true);
  expect(reviewSchema.safeParse({reviewer_name:"Buyer",review_text:"x".repeat(1001),rating:5}).success).toBe(false);
  expect(reviewSchema.safeParse({reviewer_name:"Buyer",review_text:"Good",rating:6}).success).toBe(false);
});
test("addresses and profile names are bounded",()=>{
  expect(addressSchema.partial().safeParse({full_name:" "}).success).toBe(false);
  expect(addressSchema.partial().safeParse({city:"x".repeat(101)}).success).toBe(false);
  expect(profileUpdateSchema.safeParse({full_name:"x".repeat(101)}).success).toBe(false);
  expect(profileUpdateSchema.safeParse({full_name:"Buyer"}).success).toBe(true);
});
test("menu destinations cannot run scripts or escape through protocol-relative links",()=>{
  expect(isSafeMenuUrl("javascript:alert(1)")).toBe(false);
  expect(isSafeMenuUrl("//attacker.example")).toBe(false);
  expect(isSafeMenuUrl("/\\attacker.example")).toBe(false);
  expect(isSafeMenuUrl("/shop")).toBe(true);
});