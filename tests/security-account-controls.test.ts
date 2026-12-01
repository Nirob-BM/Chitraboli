import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const migration = readFileSync(
  new URL("../drizzle/migrations/0011_enforce_account_suspension_and_self_approval_guards.sql", import.meta.url),
  "utf8",
);

test("inactive accounts are denied private account access", () => {
  expect(migration).toContain("account_status = 'active'");
  expect(migration).toContain('ALTER POLICY "Orders readable by owner or admin"');
  expect(migration).toContain('ALTER POLICY "Users can view their own profile"');
  expect(migration).toContain("public.current_user_is_active() AND id = auth.uid()");
});

test("administrators cannot update their own order", () => {
  expect(migration).toContain('ALTER POLICY "Admins can update orders"');
  expect(migration).toContain("user_id IS DISTINCT FROM auth.uid()");
});

test("administrators cannot change their own wallet or store credit", () => {
  expect(migration).toContain("OLD.id = auth.uid()");
  expect(migration).toContain("NEW.wallet_balance IS DISTINCT FROM OLD.wallet_balance");
  expect(migration).toContain("NEW.store_credit IS DISTINCT FROM OLD.store_credit");
});