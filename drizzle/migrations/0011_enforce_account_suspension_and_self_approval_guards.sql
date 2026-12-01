CREATE OR REPLACE FUNCTION public.current_user_is_active()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT auth.uid() IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.user_profiles
      WHERE id = auth.uid()
        AND account_status = 'active'
    );
$$;

REVOKE ALL ON FUNCTION public.current_user_is_active() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.current_user_is_active() TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT auth.uid() IS NOT NULL
    AND _user_id = auth.uid()
    AND public.current_user_is_active()
    AND EXISTS (
      SELECT 1
      FROM public.user_roles
      WHERE user_id = _user_id
        AND role = _role
    );
$$;

ALTER POLICY "Cart items deletable by owner" ON public.cart_items
USING ((public.current_user_is_active() AND user_id = auth.uid()) OR public.has_role(auth.uid(), 'admin'::public.app_role));
ALTER POLICY "Cart items readable by owner or session" ON public.cart_items
USING ((public.current_user_is_active() AND user_id = auth.uid()) OR public.has_role(auth.uid(), 'admin'::public.app_role));
ALTER POLICY "Cart items updatable by owner" ON public.cart_items
USING ((public.current_user_is_active() AND user_id = auth.uid()) OR public.has_role(auth.uid(), 'admin'::public.app_role))
WITH CHECK ((public.current_user_is_active() AND user_id = auth.uid()) OR public.has_role(auth.uid(), 'admin'::public.app_role));
ALTER POLICY "Signed-in users insert only their own cart" ON public.cart_items
WITH CHECK (public.current_user_is_active() AND user_id = auth.uid());

ALTER POLICY "Users can manage their own linked accounts" ON public.linked_accounts
USING (public.current_user_is_active() AND user_id = auth.uid())
WITH CHECK (public.current_user_is_active() AND user_id = auth.uid());
ALTER POLICY "Users can view their own linked accounts" ON public.linked_accounts
USING (public.current_user_is_active() AND user_id = auth.uid());

ALTER POLICY "Orders readable by owner or admin" ON public.orders
USING ((public.current_user_is_active() AND user_id = auth.uid()) OR public.has_role(auth.uid(), 'admin'::public.app_role));
ALTER POLICY "Admins can update orders" ON public.orders
USING (public.has_role(auth.uid(), 'admin'::public.app_role) AND user_id IS DISTINCT FROM auth.uid())
WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role) AND user_id IS DISTINCT FROM auth.uid());

ALTER POLICY "Users can view their own audit logs" ON public.profile_audit_logs
USING (public.current_user_is_active() AND user_id = auth.uid());

ALTER POLICY "Users can manage their own addresses" ON public.user_addresses
USING (public.current_user_is_active() AND user_id = auth.uid())
WITH CHECK (public.current_user_is_active() AND user_id = auth.uid());
ALTER POLICY "Users can view their own addresses" ON public.user_addresses
USING (public.current_user_is_active() AND user_id = auth.uid());

ALTER POLICY "Users can insert their own profile" ON public.user_profiles
WITH CHECK (public.current_user_is_active() AND id = auth.uid());
ALTER POLICY "Users can update their own profile" ON public.user_profiles
USING (public.current_user_is_active() AND id = auth.uid())
WITH CHECK (public.current_user_is_active() AND id = auth.uid());
ALTER POLICY "Users can view their own profile" ON public.user_profiles
USING (public.current_user_is_active() AND id = auth.uid());

ALTER POLICY "Users can view their own roles" ON public.user_roles
USING (public.current_user_is_active() AND user_id = auth.uid());

ALTER POLICY "Users can delete their own sessions" ON public.user_sessions
USING (public.current_user_is_active() AND user_id = auth.uid());
ALTER POLICY "Users can view their own sessions" ON public.user_sessions
USING (public.current_user_is_active() AND user_id = auth.uid());

ALTER POLICY "Users can view their own transactions" ON public.wallet_transactions
USING (public.current_user_is_active() AND user_id = auth.uid());

ALTER POLICY "Users can manage their own wishlist" ON public.wishlist
USING (public.current_user_is_active() AND user_id = auth.uid())
WITH CHECK (public.current_user_is_active() AND user_id = auth.uid());
ALTER POLICY "Users can view their own wishlist" ON public.wishlist
USING (public.current_user_is_active() AND user_id = auth.uid());

ALTER POLICY "Customers create their own reviews" ON public.reviews
WITH CHECK (public.current_user_is_active() AND user_id = auth.uid() AND public.user_has_ordered(auth.uid()));

CREATE OR REPLACE FUNCTION public.prevent_user_profile_privilege_escalation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    IF OLD.id = auth.uid() AND (
      NEW.id IS DISTINCT FROM OLD.id
      OR NEW.wallet_balance IS DISTINCT FROM OLD.wallet_balance
      OR NEW.store_credit IS DISTINCT FROM OLD.store_credit
    ) THEN
      RAISE EXCEPTION 'Administrators cannot change credit on their own profile'
        USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;

  NEW.wallet_balance := OLD.wallet_balance;
  NEW.store_credit := OLD.store_credit;
  NEW.loyalty_tier := OLD.loyalty_tier;
  NEW.email_verified := OLD.email_verified;
  NEW.phone_verified := OLD.phone_verified;
  NEW.account_status := OLD.account_status;
  NEW.last_login_at := OLD.last_login_at;
  NEW.last_login_ip := OLD.last_login_ip;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.enforce_active_account_cart_write()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  target_user_id uuid;
BEGIN
  IF TG_OP = 'DELETE' THEN
    target_user_id := OLD.user_id;
  ELSE
    target_user_id := NEW.user_id;
  END IF;

  IF auth.uid() IS NOT NULL
     AND target_user_id = auth.uid()
     AND NOT public.current_user_is_active() THEN
    RAISE EXCEPTION 'Account is not active' USING ERRCODE = '42501';
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER enforce_active_account_cart_write_trigger
BEFORE INSERT OR UPDATE OR DELETE ON public.cart_items
FOR EACH ROW EXECUTE FUNCTION public.enforce_active_account_cart_write();

CREATE OR REPLACE FUNCTION public.log_self_profile_audit(_action text, _field_changed text DEFAULT NULL, _old_value text DEFAULT NULL, _new_value text DEFAULT NULL)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _id uuid;
BEGIN
  IF auth.uid() IS NULL OR NOT public.current_user_is_active() THEN
    RAISE EXCEPTION 'Account is not active' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.profile_audit_logs (user_id, action, field_changed, old_value, new_value, changed_by)
  VALUES (auth.uid(), _action, _field_changed, _old_value, _new_value, auth.uid())
  RETURNING id INTO _id;
  RETURN _id;
END;
$$;