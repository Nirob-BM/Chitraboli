CREATE OR REPLACE FUNCTION public.validate_profile_input() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF length(NEW.email)>254 OR coalesce(length(NEW.full_name),0)>100 OR coalesce(length(NEW.phone),0)>20 OR coalesce(length(NEW.avatar_url),0)>2048 THEN RAISE EXCEPTION 'Invalid profile fields'; END IF;
 IF TG_OP='INSERT' AND auth.role()='authenticated' AND NOT public.has_role(auth.uid(),'admin') THEN
  NEW.wallet_balance:=0; NEW.store_credit:=0; NEW.loyalty_tier:='silver'; NEW.account_status:='active'; NEW.email_verified:=false; NEW.phone_verified:=false; NEW.last_login_at:=NULL; NEW.last_login_ip:=NULL;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER validate_profile_before_write BEFORE INSERT OR UPDATE ON public.user_profiles FOR EACH ROW EXECUTE FUNCTION public.validate_profile_input();
CREATE OR REPLACE FUNCTION public.validate_address_input() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF length(btrim(NEW.full_name)) NOT BETWEEN 1 AND 100 OR length(btrim(NEW.address_line1)) NOT BETWEEN 1 AND 500 OR length(btrim(NEW.city)) NOT BETWEEN 1 AND 100 OR coalesce(length(NEW.phone),0)>20 OR coalesce(length(NEW.address_line2),0)>500 OR coalesce(length(NEW.state),0)>100 OR coalesce(length(NEW.postal_code),0)>30 OR coalesce(length(NEW.country),0)>100 OR length(NEW.label)>100 THEN RAISE EXCEPTION 'Invalid address fields'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER validate_address_before_write BEFORE INSERT OR UPDATE ON public.user_addresses FOR EACH ROW EXECUTE FUNCTION public.validate_address_input();
CREATE OR REPLACE FUNCTION public.validate_product_input() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF length(btrim(NEW.name)) NOT BETWEEN 1 AND 200 OR length(btrim(NEW.category)) NOT BETWEEN 1 AND 100 OR NEW.price<0 OR NEW.price::text IN ('NaN','Infinity','-Infinity') OR NEW.stock_quantity<0 OR coalesce(length(NEW.description),0)>10000 OR coalesce(length(NEW.sku),0)>100 OR coalesce(cardinality(NEW.images),0)>4 THEN RAISE EXCEPTION 'Invalid product fields'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER validate_product_before_write BEFORE INSERT OR UPDATE ON public.products FOR EACH ROW EXECUTE FUNCTION public.validate_product_input();
CREATE OR REPLACE FUNCTION public.validate_menu_input() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 NEW.label:=btrim(NEW.label); NEW.url:=btrim(NEW.url);
 IF length(NEW.label) NOT BETWEEN 1 AND 100 OR length(NEW.url) NOT BETWEEN 1 AND 2048 OR NEW.url ~ '[[:cntrl:]]' OR NEW.url ~ E'\\\\' OR NOT (NEW.url ~ '^/[^/]' OR NEW.url='/' OR NEW.url ~ '^#[A-Za-z0-9_-]+$' OR NEW.url ~* '^https?://[^/[:space:]]+') THEN RAISE EXCEPTION 'Use a safe website address or local path'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER validate_menu_before_write BEFORE INSERT OR UPDATE ON public.menu_items FOR EACH ROW EXECUTE FUNCTION public.validate_menu_input();