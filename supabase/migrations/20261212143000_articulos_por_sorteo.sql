-- Sorteo 1 -> N Articulos: cada articulo/premio pertenece a un sorteo.
-- Los articulos se listan dentro de su sorteo en orden de creacion (creado_en asc, id asc).
-- Idempotente: seguro de ejecutar aunque 20261212200000 ya haya creado las columnas.

do $$
begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'articulos' and column_name = 'sorteo_id') then
    alter table public.articulos add column sorteo_id uuid references public.sorteos(id) on delete cascade;
  end if;
end $$;

-- Backfill deterministico de articulos huerfanos hacia el sorteo activo mas antiguo
-- (o, en su defecto, el primer sorteo creado).
update public.articulos
set sorteo_id = (
  select id from public.sorteos
  order by (estado = 'activo') desc, creado_en asc
  limit 1
)
where sorteo_id is null
  and exists (select 1 from public.sorteos);

-- FK con cascade si la columna preexistia sin ella (p.ej. creada a mano con set null).
do $$
declare
  v_conname text;
begin
  select conname into v_conname
  from pg_constraint
  where conrelid = 'public.articulos'::regclass
    and contype = 'f'
    and pg_get_constraintdef(oid) ilike '%sorteos%';

  if v_conname is not null and pg_get_constraintdef((select oid from pg_constraint where conname = v_conname limit 1)) ilike '%set null%' then
    execute format('alter table public.articulos drop constraint %I', v_conname);
    alter table public.articulos
      add constraint articulos_sorteo_id_fkey
      foreign key (sorteo_id) references public.sorteos(id) on delete cascade;
  elsif v_conname is null then
    alter table public.articulos
      add constraint articulos_sorteo_id_fkey
      foreign key (sorteo_id) references public.sorteos(id) on delete cascade;
  end if;
end $$;

-- Indices clave: listados por sorteo en orden de creacion + busqueda publica de visibles.
create index if not exists idx_articulos_sorteo_creado on public.articulos(sorteo_id, creado_en asc, id asc);
create index if not exists idx_articulos_sorteo_visible_creado on public.articulos(sorteo_id, visible, creado_en asc, id asc);
create index if not exists idx_sorteos_estado_fecha on public.sorteos(estado, fecha_sorteo desc);

-- RLS: articulos visibles publicos; el resto solo admin (las politicas previas
-- "Anon reads visible articulos" / "Admin manages articulos" ya lo cubren).
