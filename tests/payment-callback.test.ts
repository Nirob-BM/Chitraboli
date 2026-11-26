import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { isUnverifiedCancellation, normalizePaymentReturnOrigin, DEFAULT_PAYMENT_RETURN_ORIGIN } from "../supabase/functions/_shared/security-rules";

test("public cancellation callbacks leave order and transaction records untouched",async()=>{
  // Execute the actual handler with an isolated database double. No live
  // payment records or provider calls are involved in this regression test.
  const source=readFileSync(new URL("../supabase/functions/payment-callback/index.ts",import.meta.url),"utf8")
    .replace(/import\s+[\s\S]*?from\s+["'][^"']+["'];/g,"");
  const js=new Bun.Transpiler({loader:"ts"}).transformSync(source);
  let handler:((request:Request)=>Promise<Response>)|undefined;
  const writes:unknown[]=[];
  const tx={id:"aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",order_id:"ffffffff-bbbb-cccc-dddd-eeeeeeeeeeee",status:"initiated",provider:"bkash",return_url:DEFAULT_PAYMENT_RETURN_ORIGIN};
  const savedOrder={status:"pending",payment_status:"unpaid"};
  const chain={select(){return this;},eq(){return this;},maybeSingle:async()=>({data:tx}),update(value:unknown){writes.push(value);return this;}};
  const register=(fn:(request:Request)=>Promise<Response>)=>{handler=fn;};
  new Function("serve","createClient","Deno","normalizePaymentReturnOrigin","DEFAULT_PAYMENT_RETURN_ORIGIN","isUnverifiedCancellation",js)(register,()=>({from:(table:string)=>({...chain,maybeSingle:async()=>({data:table==="orders"?savedOrder:tx})})}),{env:{get:()=>"test-only"}},normalizePaymentReturnOrigin,DEFAULT_PAYMENT_RETURN_ORIGIN,isUnverifiedCancellation);
  if(!handler)throw Error("Callback did not register");
  for(const status of ["cancel","failure","aborted"]){
    const response=await handler(new Request(`https://example.invalid/callback?tx=${tx.id}&status=${status}`));
    expect(response.status).toBe(302);
    expect(new URL(response.headers.get("Location")||"").searchParams.get("status")).toBe("pending");
    expect(writes).toHaveLength(0);
  }
  for(const status of ["delivered","cancelled","returned","refunded"]){
    savedOrder.status=status;
    const response=await handler(new Request(`https://example.invalid/callback?tx=${tx.id}&status=success`));
    expect(response.status).toBe(302);
    expect(writes).toHaveLength(0);
  }
});