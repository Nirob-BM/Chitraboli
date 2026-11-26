DROP POLICY IF EXISTS "Menu items are publicly readable" ON public.menu_items;
CREATE POLICY "Visible menu items are publicly readable" ON public.menu_items FOR SELECT TO anon, authenticated USING (is_visible IS TRUE);

DROP POLICY IF EXISTS "Page content is publicly readable" ON public.page_content;
CREATE POLICY "Visible page content is publicly readable" ON public.page_content FOR SELECT TO anon, authenticated USING (is_visible IS TRUE);

DROP POLICY IF EXISTS "Collections are publicly readable" ON public.collections;
CREATE POLICY "Active collections are publicly readable" ON public.collections FOR SELECT TO anon, authenticated USING (is_active IS TRUE);
CREATE POLICY "Admins can view all collections" ON public.collections FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS "Avatar images are publicly accessible" ON storage.objects;
CREATE POLICY "Avatar owners can list their own files" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'avatars' AND owner_id = (SELECT auth.uid()::text));

DROP POLICY IF EXISTS "Product images are publicly accessible" ON storage.objects;
CREATE POLICY "Product owners and admins can list product files" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'products' AND (owner_id = (SELECT auth.uid()::text) OR public.has_role(auth.uid(), 'admin'::app_role)));