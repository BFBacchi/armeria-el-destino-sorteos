-- Tabla de Sorteos
create table if not exists public.sorteos (
  id uuid default gen_random_uuid() primary key,
  titulo text not null,
  descripcion text,
  fecha_inicio timestamptz not null default now(),
  fecha_sorteo timestamptz not null,
  precio_por_numero numeric(10,2) not null default 5000.00,
  estado text not null default 'borrador' check (estado in ('borrador', 'activo', 'finalizado', 'cancelado')),
  creado_en timestamptz not null default now()
);

-- Habilitar RLS en sorteos
alter table public.sorteos enable row level security;

-- Políticas RLS para sorteos
drop policy if exists "Sorteos públicos visibles" on public.sorteos;
create policy "Sorteos públicos visibles" on public.sorteos
  for select using (true);

drop policy if exists "Admins pueden gestionar sorteos" on public.sorteos;
create policy "Admins pueden gestionar sorteos" on public.sorteos
  for all using (public.es_admin()) with check (public.es_admin());

-- Insertar un sorteo por defecto inicial si no existe ninguno
insert into public.sorteos (titulo, descripcion, fecha_sorteo, precio_por_numero, estado)
select 'Sorteo Inaugural - Pistola Bersa 9mm y Artículos', 'Gran sorteo oficial de Armería El Destino del 00 al 99.', now() + interval '30 days', 5000.00, 'activo'
where not exists (select 1 from public.sorteos);

-- Relacionar numeros, ordenes y articulos con sorteos si no existen las columnas
do $$
begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'numeros' and column_name = 'sorteo_id') then
    alter table public.numeros add column sorteo_id uuid references public.sorteos(id) on delete cascade;
  end if;

  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'ordenes' and column_name = 'sorteo_id') then
    alter table public.ordenes add column sorteo_id uuid references public.sorteos(id) on delete cascade;
  end if;

  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'articulos' and column_name = 'sorteo_id') then
    alter table public.articulos add column sorteo_id uuid references public.sorteos(id) on delete cascade;
  end if;
end $$;

-- Asignar el sorteo inaugural/activo existente a los registros huérfanos de numeros, ordenes y articulos
update public.numeros set sorteo_id = (select id from public.sorteos order by (estado = 'activo') desc, creado_en asc limit 1) where sorteo_id is null;
update public.ordenes set sorteo_id = (select id from public.sorteos order by (estado = 'activo') desc, creado_en asc limit 1) where sorteo_id is null;
update public.articulos set sorteo_id = (select id from public.sorteos order by (estado = 'activo') desc, creado_en asc limit 1) where sorteo_id is null;

-- Relación Sorteo 1 -> N Artículos: FK obligatoria e indexada para consultas por sorteo
-- (se deja NULLABLE a propósito: artículos legacy ya sembrados quedan bajo el sorteo
--  activo vía el backfill anterior; nuevos artículos se exigen con sorteo_id en la API)
create index if not exists idx_articulos_sorteo_creado on public.articulos(sorteo_id, creado_en asc, id asc);
create index if not exists idx_articulos_sorteo_visible_creado on public.articulos(sorteo_id, visible, creado_en asc, id asc);
create index if not exists idx_sorteos_estado_fecha on public.sorteos(estado, fecha_sorteo desc);
