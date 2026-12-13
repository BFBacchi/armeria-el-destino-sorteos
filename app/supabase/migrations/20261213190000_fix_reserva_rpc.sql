-- Solucion definitiva para POST /api/reserva:
-- 1. Elimina el overload viejo (4 args) de reservar_numeros_atomic que contiene
--    `SELECT count(*) ... FOR UPDATE` (error 0A000). PostgREST resolvia contra el.
-- 2. Reescribe la funcion contra las columnas reales de public.ordenes
--    (numeros, monto, cantidad; NO monto_total/expira_en) y public.numeros
--    (numero, estado, reserva_expira_en, orden_id, sorteo_id).
-- 3. Garantiza el indice unico sobre participantes.dni para el upsert onConflict.
--    Si hay DNIs duplicados preexistentes, conserva el participante mas antiguo
--    y reasigna sus ordenes antes de crear el indice.

-- ---------------------------------------------------------------------------
-- 1. Eliminar overloads previos (viejos y el intermedio roto)
-- ---------------------------------------------------------------------------
drop function if exists public.reservar_numeros_atomic(text[], uuid, numeric, int);
drop function if exists public.reservar_numeros_atomic(text[], uuid, numeric, uuid, int);

-- ---------------------------------------------------------------------------
-- 2. Indice unico en participantes.dni
-- ---------------------------------------------------------------------------
do $$
declare
  v_dup_dni text;
  v_keep_id uuid;
  v_dup_id uuid;
begin
  -- dedupe: por cada dni duplicado, reasignar ordenes al participante mas
  -- antiguo y eliminar el resto (los duplicados suelen ser reservas fallidas
  -- previas al unique, que insertaron participante sin llegar a la orden).
  for v_dup_dni in
    select dni from public.participantes group by dni having count(*) > 1
  loop
    select id into v_keep_id
    from public.participantes where dni = v_dup_dni
    order by creado_en asc, id asc limit 1;

    for v_dup_id in
      select id from public.participantes
      where dni = v_dup_dni and id <> v_keep_id
    loop
      update public.ordenes set participante_id = v_keep_id where participante_id = v_dup_id;
      delete from public.participantes where id = v_dup_id;
    end loop;
  end loop;
end $$;

create unique index if not exists participantes_dni_unique_idx
  on public.participantes (dni);

-- ---------------------------------------------------------------------------
-- 3. Funcion atomica de reserva (unico overload, 5 args)
--    - Bloquea fila por fila (sin agregacion + FOR UPDATE) => sin error 0A000.
--    - Valida disponibilidad dentro del mismo lock.
--    - Inserta en ordenes con las columnas reales del esquema.
--    - Actualiza numeros filtrando por sorteo_id.
-- ---------------------------------------------------------------------------
create or replace function public.reservar_numeros_atomic(
  p_numeros text[],
  p_participante_id uuid,
  p_monto numeric,
  p_sorteo_id uuid,
  p_minutos int default 30
)
returns jsonb
language plpgsql
security definer
as $$
declare
  v_num text;
  v_orden_id uuid;
  v_expira timestamptz;
  v_ext_ref text;
begin
  if p_numeros is null or coalesce(array_length(p_numeros, 1), 0) = 0 then
    return jsonb_build_object('success', false, 'error', 'Sin numeros solicitados');
  end if;

  if p_sorteo_id is null then
    return jsonb_build_object('success', false, 'error', 'Sorteo no especificado. Recarga la grilla e intenta de nuevo.');
  end if;

  -- Expiration time
  v_expira := now() + (p_minutos || ' minutes')::interval;

  -- 1. Bloqueo fila por fila sin agregacion (nunca contar con FOR UPDATE)
  perform 1
  from public.numeros
  where numero = any(p_numeros)
    and sorteo_id = p_sorteo_id
  for update;

  -- 2. Validacion de disponibilidad dentro del lock
  foreach v_num in array p_numeros
  loop
    if not exists (
      select 1 from public.numeros
      where numero = v_num
        and sorteo_id = p_sorteo_id
        and (estado = 'libre' or (estado = 'reservado' and reserva_expira_en < now()))
    ) then
      return jsonb_build_object(
        'success', false,
        'error', 'El numero ' || v_num || ' ya no esta disponible'
      );
    end if;
  end loop;

  -- 3. Crear orden con las columnas reales de public.ordenes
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
    sorteo_id,
    creado_en
  ) values (
    v_orden_id,
    p_participante_id,
    p_numeros,
    p_monto,
    array_length(p_numeros, 1),
    'pendiente',
    v_ext_ref,
    p_sorteo_id,
    now()
  );

  -- 4. Actualizar numeros (UPDATE puro, sin INSERT: las 100 filas ya existen)
  update public.numeros
  set estado = 'reservado',
      reserva_expira_en = v_expira,
      orden_id = v_orden_id
  where numero = any(p_numeros)
    and sorteo_id = p_sorteo_id;

  return jsonb_build_object(
    'success', true,
    'orden_id', v_orden_id,
    'external_reference', v_ext_ref,
    'reserva_expira_en', v_expira
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. Limpiar vencidas: version consistente con columnas reales (sin expira_en
--    en ordenes). La anterior referenciaba columnas inexistentes en algunos
--    entornos; esta solo usa estado/creado_en y numeros.reserva_expira_en.
-- ---------------------------------------------------------------------------
create or replace function public.limpiar_reservas_vencidas()
returns int
language plpgsql
security definer
as $$
declare
  v_count int;
begin
  update public.ordenes
  set estado = 'vencido'
  where estado = 'pendiente'
    and id in (
      select orden_id from public.numeros
      where estado = 'reservado' and reserva_expira_en < now()
    );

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
