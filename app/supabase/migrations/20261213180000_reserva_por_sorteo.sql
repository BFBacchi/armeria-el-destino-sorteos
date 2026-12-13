-- 1. Modificar la función para aceptar p_sorteo_id y validar disponibilidad correctamente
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
  -- Expiration time
  v_expira := now() + (p_minutos || ' minutes')::interval;

  -- 1. Bloqueo de filas individual sin agregación (evita error 0A000)
  perform 1
  from public.numeros
  where numero = any(p_numeros)
    and sorteo_id = p_sorteo_id
    for update;

  -- 2. Verificación de disponibilidad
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
        'error', 'El número ' || v_num || ' ya no está disponible'
      );
    end if;
  end loop;

  -- 3. Crear orden usando las columnas reales de la tabla ordenes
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
    expira_en,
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
    v_expira,
    p_sorteo_id,
    now()
  );

  -- 4. Actualizar números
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
