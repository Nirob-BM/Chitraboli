DROP POLICY IF EXISTS "Authenticated users can create their own orders" ON public.orders;
REVOKE INSERT ON public.orders FROM anon, authenticated;
GRANT ALL ON public.orders TO service_role;
DROP POLICY IF EXISTS "Anyone can submit contact messages" ON public.contact_messages;
REVOKE INSERT ON public.contact_messages FROM anon, authenticated;
GRANT ALL ON public.contact_messages TO service_role;
REVOKE EXECUTE ON FUNCTION public.track_order(text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.track_order(text,text) TO service_role;
DROP POLICY IF EXISTS "Cart items insertable" ON public.cart_items;
CREATE POLICY "Signed-in users insert only their own cart" ON public.cart_items FOR INSERT TO authenticated WITH CHECK (user_id=auth.uid());
REVOKE ALL ON public.cart_items FROM anon;
CREATE OR REPLACE FUNCTION public.validate_cart_item() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE p public.products;
BEGIN
 IF NEW.quantity IS NULL OR NEW.quantity<1 OR NEW.quantity>999 THEN RAISE EXCEPTION 'Invalid cart quantity'; END IF;
 SELECT * INTO p FROM public.products WHERE id::text=NEW.product_id;
 IF NOT FOUND OR p.price<0 OR p.price::text IN ('NaN','Infinity','-Infinity') THEN RAISE EXCEPTION 'Invalid cart product'; END IF;
 NEW.product_name:=p.name; NEW.product_price:=p.price; NEW.product_image:=p.image_url;
 RETURN NEW;
END $$;
CREATE TRIGGER validate_cart_item_before_write BEFORE INSERT OR UPDATE ON public.cart_items FOR EACH ROW EXECUTE FUNCTION public.validate_cart_item();
DROP POLICY IF EXISTS "Users with orders can create reviews" ON public.reviews;
CREATE POLICY "Customers create their own reviews" ON public.reviews FOR INSERT TO authenticated WITH CHECK (user_id=auth.uid() AND public.user_has_ordered(auth.uid()));
CREATE OR REPLACE FUNCTION public.validate_review_input() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 NEW.reviewer_name:=btrim(NEW.reviewer_name); NEW.review_text:=btrim(NEW.review_text);
 IF length(NEW.reviewer_name) NOT BETWEEN 1 AND 100 OR length(NEW.review_text) NOT BETWEEN 1 AND 1000 OR NEW.rating NOT BETWEEN 1 AND 5 OR coalesce(cardinality(NEW.images),0)>4 THEN RAISE EXCEPTION 'Invalid review'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER validate_review_before_write BEFORE INSERT OR UPDATE ON public.reviews FOR EACH ROW EXECUTE FUNCTION public.validate_review_input();