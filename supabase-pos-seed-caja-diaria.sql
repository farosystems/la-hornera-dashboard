-- -----------------------------------------------------------------------------
-- Caja "Caja diaria" para abrir turno y facturar (lotes_operaciones → ventas)
-- Ejecutá UNA VEZ en Supabase → SQL Editor si tu base ya existía y solo tenía
-- "Caja principal". Es idempotente: no duplica la fila.
-- -----------------------------------------------------------------------------

insert into public.cajas (descripcion, turno)
select 'Caja diaria', 'diario'
where not exists (
  select 1
  from public.cajas c
  where trim(lower(c.descripcion)) = trim(lower('Caja diaria'))
);

select setval(
  pg_get_serial_sequence('public.cajas', 'id'),
  (select coalesce(max(id), 1) from public.cajas)
);
