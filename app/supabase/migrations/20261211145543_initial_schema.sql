-- Initial Schema Migration for Armeria el destino - Sorteos

-- 1. Configuracion
create table public.configuracion (
  clave text primary key,
  valor jsonb not null,
  actualizado_en timestamptz default now()
);

-- 2. Articulos
create table public.articulos (
  id uuid primary key default gen_random_uuid(),
  titulo text not null,
  descripcion text,
  foto_url text,
  precio_numero numeric not null default 0,
  orden integer default 0,
  visible boolean default true,
  creado_en timestamptz default now()
);

-- 3. Participantes
create table public.participantes (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  apellido text not null,
  dni text not null,
  email text not null,
  telefono text not null,
  acepto_bases boolean not null default true,
  acepto_datos boolean not null default true,
  creado_en timestamptz default now()
);

-- 4. Ordenes
create table public.ordenes (
  id uuid primary key default gen_random_uuid(),
  participante_id uuid not null references public.participantes(id) on delete cascade,
  numeros text[] not null,
  monto numeric not null,
  cantidad integer not null,
  estado text not null check (estado in ('pendiente','pagado','rechazado','revision_manual','vencido')) default 'pendiente',
  external_reference text unique,
  preference_id text,
  init_point text,
  comprobante_url text,
  operacion_manual text,
  notas_admin text,
  creado_en timestamptz default now(),
  pagado_en timestamptz
);

-- 5. Numeros
create table public.numeros (
  numero text primary key check (numero ~ '^\d{2}$'),
  estado text not null check (estado in ('libre','reservado','vendido')) default 'libre',
  reserva_expira_en timestamptz,
  orden_id uuid references public.ordenes(id) on delete set null
);

-- 6. Pagos
create table public.pagos (
  id uuid primary key default gen_random_uuid(),
  orden_id uuid references public.ordenes(id) on delete cascade,
  mp_payment_id text unique,
  monto numeric,
  moneda text,
  estado_mp text,
  collector_id bigint,
  operation_number text,
  payload_json jsonb,
  creado_en timestamptz default now()
);

-- 7. Eventos Webhook
create table public.eventos_webhook (
  id uuid primary key default gen_random_uuid(),
  mp_id text,
  topic text,
  action text,
  payload_json jsonb,
  verificado boolean default false,
  creado_en timestamptz default now()
);

-- 8. Auditoria
create table public.auditoria (
  id uuid primary key default gen_random_uuid(),
  tabla text not null,
  accion text not null,
  registro_id text,
  usuario_email text,
  antes_json jsonb,
  despues_json jsonb,
  ip text,
  creado_en timestamptz default now()
);

-- Indexes for performance
create index idx_numeros_estado on public.numeros(estado);
create index idx_numeros_orden_id on public.numeros(orden_id);
create index idx_ordenes_estado on public.ordenes(estado);
create index idx_ordenes_external_ref on public.ordenes(external_reference);
create index idx_pagos_mp_id on public.pagos(mp_payment_id);
create index idx_pagos_orden_id on public.pagos(orden_id);

-- Atomic reservation function
create or replace function public.reservar_numeros_atomic(
  p_numeros text[],
  p_participante_id uuid,
  p_monto numeric,
  p_minutos int default 30
)
returns jsonb
language plpgsql
security definer
as $$
declare
  v_count int;
  v_orden_id uuid;
  v_expira timestamptz;
  v_ext_ref text;
begin
  -- Expiration time
  v_expira := now() + (p_minutos || ' minutes')::interval;

  -- Lock and check free numbers
  select count(*)
  into v_count
  from public.numeros
  where numero = any(p_numeros)
    and (
      estado = 'libre' 
      or (estado = 'reservado' and reserva_expira_en < now())
    )
  for update;

  if v_count <> array_length(p_numeros, 1) then
    return jsonb_build_object(
      'success', false,
      'error', 'Algunos números ya no están disponibles'
    );
  end if;

  -- Create order
  v_orden_id := gen_random_uuid();
  v_ext_ref := 'ORD-' || to_char(now(), 'YYYYMMDDHH24MISS') || '-' || substring(v_orden_id::text from 1 for 6);

  insert into public.ordenes (
    id,
    participante_id,
    numeros,
    monto,
    cantidad,
    estado,
    external_reference,
    creado_en
  ) values (
    v_orden_id,
    p_participante_id,
    p_numeros,
    p_monto,
    array_length(p_numeros, 1),
    'pendiente',
    v_ext_ref,
    now()
  );

  -- Update numbers status
  update public.numeros
  set estado = 'reservado',
      reserva_expira_en = v_expira,
      orden_id = v_orden_id
  where numero = any(p_numeros);

  return jsonb_build_object(
    'success', true,
    'orden_id', v_orden_id,
    'external_reference', v_ext_ref,
    'reserva_expira_en', v_expira
  );
end;
$$;

-- Function to cleanup expired reservations automatically
create or replace function public.limpiar_reservas_vencidas()
returns int
language plpgsql
security definer
as $$
declare
  v_count int;
begin
  -- Mark orders as expired if pending and numbers are expired
  update public.ordenes
  set estado = 'vencido'
  where estado = 'pendiente'
    and id in (
      select orden_id from public.numeros 
      where estado = 'reservado' and reserva_expira_en < now()
    );

  -- Set numbers back to free
  with updated as (
    update public.numeros
    set estado = 'libre',
        reserva_expira_en = null,
        orden_id = null
    where estado = 'reservado'
      and reserva_expira_en < now()
    returning numero
  )
  select count(*) into v_count from updated;

  return v_count;
end;
$$;

-- RLS Setup
alter table public.configuracion enable row level security;
alter table public.articulos enable row level security;
alter table public.participantes enable row level security;
alter table public.ordenes enable row level security;
alter table public.numeros enable row level security;
alter table public.pagos enable row level security;
alter table public.eventos_webhook enable row level security;
alter table public.auditoria enable row level security;

-- Revoke default grants
revoke all on public.configuracion from anon, authenticated;
revoke all on public.articulos from anon, authenticated;
revoke all on public.participantes from anon, authenticated;
revoke all on public.ordenes from anon, authenticated;
revoke all on public.numeros from anon, authenticated;
revoke all on public.pagos from anon, authenticated;
revoke all on public.eventos_webhook from anon, authenticated;
revoke all on public.auditoria from anon, authenticated;

-- Grants for client roles
grant select on public.configuracion to anon, authenticated;
grant select on public.articulos to anon, authenticated;
grant select on public.numeros to anon, authenticated;

-- Admin check helper function
create or replace function public.es_admin()
returns boolean
language sql
security definer
stable
as $$
  select coalesce(
    (auth.jwt() ->> 'email') in (
      select jsonb_array_elements_text(valor)
      from public.configuracion
      where clave = 'admin_emails'
    ),
    false
  );
$$;

-- Public policies
create policy "Anon reads public config" on public.configuracion for select to anon, authenticated using (true);

create policy "Anon reads visible articulos" on public.articulos for select to anon, authenticated using (
  visible = true or public.es_admin()
);

create policy "Anon reads numeros state" on public.numeros for select to anon, authenticated using (true);

-- Admin full access policies
create policy "Admin manages configuracion" on public.configuracion for all to authenticated using (public.es_admin()) with check (public.es_admin());
create policy "Admin manages articulos" on public.articulos for all to authenticated using (public.es_admin()) with check (public.es_admin());
create policy "Admin manages participantes" on public.participantes for all to authenticated using (public.es_admin()) with check (public.es_admin());
create policy "Admin manages ordenes" on public.ordenes for all to authenticated using (public.es_admin()) with check (public.es_admin());
create policy "Admin manages numeros" on public.numeros for all to authenticated using (public.es_admin()) with check (public.es_admin());
create policy "Admin manages pagos" on public.pagos for all to authenticated using (public.es_admin()) with check (public.es_admin());
create policy "Admin manages eventos_webhook" on public.eventos_webhook for all to authenticated using (public.es_admin()) with check (public.es_admin());
create policy "Admin manages auditoria" on public.auditoria for all to authenticated using (public.es_admin()) with check (public.es_admin());

-- Seed Data: 100 Numbers ("00" to "99")
insert into public.numeros (numero, estado)
select lpad(i::text, 2, '0'), 'libre'
from generate_series(0, 99) as i
on conflict (numero) do nothing;

-- Seed Data: Base Configuration
insert into public.configuracion (clave, valor) values
('precio_por_numero', '5000'::jsonb),
('fecha_sorteo', '"2026-12-31T21:00:00Z"'::jsonb),
('organizador', '"Armería El Destino"'::jsonb),
('reserva_minutos', '30'::jsonb),
('admin_emails', '["admin@armeriaeldestino.com", "armeriaeldestino@gmail.com"]'::jsonb),
('bases_y_condiciones', '"Sorteo organizado por Armería El Destino. Cada número del 00 al 99 participa por todos los premios estipulados. El sorteo se realizará ante escribano público / quiniela nocturna. El pago debe estar verificado al momento del sorteo."'::jsonb)
on conflict (clave) do nothing;

-- Seed Data: Demo Artículos
insert into public.articulos (titulo, descripcion, foto_url, precio_numero, orden, visible) values
('Rifle de Aire Comprimido Nitropistón 5.5mm', 'Rifle de alta precisión con mira telescópica 4x32 incluida. Ideal para tiro deportivo y caza menor. Acabado sintético de alta resistencia.', 'https://images.unsplash.com/photo-1595590424283-b8f17842773f?auto=format&fit=crop&w=800&q=80', 5000, 1, true),
('Pistola Co2 Beretta APX 4.5mm Blowback', 'Réplica oficial de Co2 con corredera móvil blowback y cargador de 19 balines de acero. Cuerpo metálico y polímero reforzado.', 'https://images.unsplash.com/photo-1584036561566-baf8f5f1b144?auto=format&fit=crop&w=800&q=80', 5000, 2, true),
('Kit Completo de Caza & Camping Tactical Pro', 'Incluye cuchillo táctico de acero inoxidable, linterna LED 2000 lúmenes, mochila táctica 45L y navaja multiuso con funda.', 'https://images.unsplash.com/photo-1510312305653-8ed496efae75?auto=format&fit=crop&w=800&q=80', 5000, 3, true)
on conflict do nothing;
