-- Storage buckets para artículos y comprobantes
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('articulos', 'articulos', true, 5242880, array['image/jpeg','image/png','image/webp']),
  ('comprobantes', 'comprobantes', false, 5242880, array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict (id) do nothing;

-- Políticas para bucket articulos (público)
create policy "Articulos public read" on storage.objects for select
  using (bucket_id = 'articulos');

create policy "Admin upload articulos" on storage.objects for insert
  with check (
    bucket_id = 'articulos' and
    (select public.es_admin())
  );

create policy "Admin update articulos" on storage.objects for update
  using (
    bucket_id = 'articulos' and
    (select public.es_admin())
  );

create policy "Admin delete articulos" on storage.objects for delete
  using (
    bucket_id = 'articulos' and
    (select public.es_admin())
  );

-- Políticas para bucket comprobantes (privado, solo admin)
create policy "Admin read comprobantes" on storage.objects for select
  using (bucket_id = 'comprobantes' and (select public.es_admin()));

create policy "Admin upload comprobantes" on storage.objects for insert
  with check (bucket_id = 'comprobantes' and (select public.es_admin()));
