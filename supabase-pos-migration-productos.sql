-- =============================================================================
-- Migración obligatoria si el error dice:
--   Key is not present in table "articulos"
--   (FK vieja en ordenes_venta_detalle / movimientos_stock → articulos)
--
-- La app POS usa el catálogo public.productos; hay que apuntar las FK allí.
-- Ejecutar UNA VEZ en Supabase → SQL Editor (todo el script).
--
-- PREREQUISITO: public.productos existe. Si hay filas en ordenes_venta_detalle con
-- fk_id_articulo que NO existen en productos, el ADD CONSTRAINT fallará: corregir
-- datos o borrar esas filas de prueba antes.
-- =============================================================================

-- Stock opcional para descontar al facturar (si no existe)
alter table public.productos add column if not exists stock numeric(14,4) default 0;

-- Quitar CUALQUIER FK hacia public.articulos en estas tablas (nombres pueden variar)
do $$
declare
  r record;
begin
  for r in
    select c.conname
    from pg_constraint c
    join pg_class t on t.oid = c.conrelid
    join pg_namespace n on n.oid = t.relnamespace
    where n.nspname = 'public'
      and t.relname = 'ordenes_venta_detalle'
      and c.contype = 'f'
      and pg_get_constraintdef(c.oid) like '%articulos%'
  loop
    execute format('alter table public.ordenes_venta_detalle drop constraint %I', r.conname);
  end loop;

  for r in
    select c.conname
    from pg_constraint c
    join pg_class t on t.oid = c.conrelid
    join pg_namespace n on n.oid = t.relnamespace
    where n.nspname = 'public'
      and t.relname = 'movimientos_stock'
      and c.contype = 'f'
      and pg_get_constraintdef(c.oid) like '%articulos%'
  loop
    execute format('alter table public.movimientos_stock drop constraint %I', r.conname);
  end loop;
end $$;

-- Por si el nombre era el estándar y el bloque anterior no lo encontró (defensa en profundidad)
alter table public.ordenes_venta_detalle
  drop constraint if exists ordenes_venta_detalle_fk_id_articulo_fkey;
alter table public.ordenes_venta_detalle
  drop constraint if exists ordenes_venta_detalle_fk_id_articulo_fkey1;

alter table public.movimientos_stock
  drop constraint if exists movimientos_stock_fk_id_articulos_fkey;
alter table public.movimientos_stock
  drop constraint if exists movimientos_stock_fk_id_articulos_fkey1;

-- Nuevas FK al catálogo web
alter table public.ordenes_venta_detalle
  add constraint ordenes_venta_detalle_fk_id_articulo_fkey
  foreign key (fk_id_articulo) references public.productos (id) on delete restrict;

alter table public.movimientos_stock
  add constraint movimientos_stock_fk_id_articulos_fkey
  foreign key (fk_id_articulos) references public.productos (id) on delete restrict;
