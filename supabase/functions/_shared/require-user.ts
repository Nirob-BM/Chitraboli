import { createClient } from "npm:@supabase/supabase-js@2";

export async function getAuthenticatedUserId(req: Request): Promise<string | null> {
  const authorization = req.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) return null;

  const token = authorization.slice("Bearer ".length).trim();
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!token || !supabaseUrl || !anonKey) return null;

  try {
    const client = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await client.auth.getClaims(token);
    const subject = data?.claims?.sub;
    if (error || typeof subject !== "string" || subject.length === 0) return null;
    const { data: accountIsActive, error: accountStatusError } = await client.rpc("current_user_is_active");
    if (accountStatusError || accountIsActive !== true) return null;
    return subject;
  } catch {
    return null;
  }
}