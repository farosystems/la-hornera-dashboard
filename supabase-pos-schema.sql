-- =============================================================================
-- Esquema POS / facturación para Supabase (PostgreSQL)
-- PREREQUISITO: debe existir la tabla public.productos (catálogo La Hornera).
-- Ejecutar en: Supabase → SQL Editor → New query → pegar y Run
-- Si en tu BD la FK de ordenes_venta_detalle apunta a `articulos` (error: Key is not
-- present in table "articulos"), ejecutá en SQL Editor: supabase-pos-migration-productos.sql
-- =============================================================================

-- Las líneas de venta referencian public.productos (catálogo ya existente en La Hornera).
-- Opcional: columna de stock para descontar al facturar (ver migración productos).

-- Cajas físicas / turnos
create table if not exists public.cajas (
  id serial primary key,
  descripcion text not null,
  turno text not null default ''
);

-- Medios de cobro / cuentas de tesorería (efectivo, MP, cuenta corriente, etc.)
create table if not exists public.cuentas_tesoreria (
  id serial primary key,
  descripcion text not null,
  tipo text not null default 'otro',
  activo boolean not null default true
);

-- Usuarios de caja (vinculá emails con Clerk o cargá manualmente)
create table if not exists public.usuarios (
  id serial primary key,
  nombre text not null,
  email text not null unique,
  telefono text not null default '',
  password_hash text not null default '',
  rol text not null check (rol in ('vendedor', 'cobrador', 'supervisor')),
  fk_id_caja integer not null references public.cajas (id) on delete restrict,
  creado_el timestamptz not null default now(),
  prueba_gratis boolean not null default false
);

-- Tipos de comprobante (Factura, Nota de crédito, etc.)
create table if not exists public.tipos_comprobantes (
  id serial primary key,
  descripcion text not null,
  descuenta_stock boolean not null default false,
  reingresa_stock boolean not null default false,
  admite_impuestos boolean not null default false,
  imprime_pdf boolean not null default true,
  activo boolean not null default true,
  creado_el timestamptz not null default now()
);

-- Clientes / proveedores (tabla entidades)
create table if not exists public.entidades (
  id serial primary key,
  razon_social text not null,
  tipo text not null check (tipo in ('cliente', 'proveedor')),
  email text not null default '',
  tipo_doc text not null check (tipo_doc in ('dni', 'cuit', 'cuil')),
  num_doc text not null default '',
  telefono text not null default '',
  categoria_iva text not null,
  maximo_cuenta_corriente numeric(14,4),
  created_at timestamptz not null default now()
);

-- Lotes de caja (apertura / cierre)
create table if not exists public.lotes_operaciones (
  id_lote serial primary key,
  fk_id_usuario integer not null references public.usuarios (id) on delete restrict,
  fk_id_caja integer not null references public.cajas (id) on delete restrict,
  abierto boolean not null default true,
  tipo_lote text not null check (tipo_lote in ('apertura', 'cierre')),
  fecha_apertura date,
  hora_apertura text,
  fecha_cierre date,
  hora_cierre text,
  observaciones text,
  saldo_inicial numeric(14,4) not null default 0
);

create table if not exists public.detalle_lotes_operaciones (
  idd serial primary key,
  fk_id_lote integer not null references public.lotes_operaciones (id_lote) on delete cascade,
  fk_id_cuenta_tesoreria integer not null references public.cuentas_tesoreria (id) on delete restrict,
  tipo text not null check (tipo in ('ingreso', 'egreso')),
  monto numeric(14,4) not null
);

-- Órdenes de venta
create table if not exists public.ordenes_venta (
  id serial primary key,
  fk_id_entidades integer references public.entidades (id) on delete set null,
  fk_id_usuario integer not null references public.usuarios (id) on delete restrict,
  fk_id_lote integer not null references public.lotes_operaciones (id_lote) on delete restrict,
  fk_id_tipo_comprobante integer not null references public.tipos_comprobantes (id) on delete restrict,
  fecha timestamptz not null default now(),
  total numeric(14,4) not null default 0,
  subtotal numeric(14,4) not null default 0,
  anulada boolean not null default false,
  fk_id_orden_anulada integer references public.ordenes_venta (id) on delete set null
);

create table if not exists public.ordenes_venta_detalle (
  idd serial primary key,
  fk_id_orden integer not null references public.ordenes_venta (id) on delete cascade,
  fk_id_articulo integer not null references public.productos (id) on delete restrict,
  cantidad numeric(14,4) not null,
  precio_unitario numeric(14,4) not null,
  subtotal numeric(14,4) not null
);

create table if not exists public.ordenes_venta_medios_pago (
  idd serial primary key,
  fk_id_orden integer not null references public.ordenes_venta (id) on delete cascade,
  fk_id_cuenta_tesoreria integer not null references public.cuentas_tesoreria (id) on delete restrict,
  monto_pagado numeric(14,4) not null
);

create table if not exists public.ordenes_venta_impuestos (
  idd serial primary key,
  id_orden integer not null references public.ordenes_venta (id) on delete cascade,
  porcentaje_iva numeric(8,4) not null default 0,
  base_gravada numeric(14,4) not null default 0,
  monto_iva numeric(14,4) not null default 0
);

-- Cuentas corrientes por venta
create table if not exists public.cuentas_corrientes (
  id serial primary key,
  creada_el timestamptz not null default now(),
  fk_id_orden integer not null references public.ordenes_venta (id) on delete restrict,
  fk_id_cliente integer not null references public.entidades (id) on delete restrict,
  total numeric(14,4) not null,
  saldo numeric(14,4) not null,
  estado text not null check (estado in ('pendiente', 'pagada', 'cancelado'))
);

create table if not exists public.pagos_cuenta_corriente (
  id serial primary key,
  fk_id_cuenta_corriente integer not null references public.cuentas_corrientes (id) on delete cascade,
  monto numeric(14,4) not null,
  fk_id_cuenta_tesoreria integer not null references public.cuentas_tesoreria (id) on delete restrict,
  creado_el timestamptz not null default now(),
  fk_id_lote integer not null references public.lotes_operaciones (id_lote) on delete restrict
);

create table if not exists public.movimientos_stock (
  id serial primary key,
  fk_id_articulos integer not null references public.productos (id) on delete restrict,
  origen text not null,
  fk_id_orden integer references public.ordenes_venta (id) on delete set null,
  tipo text not null,
  cantidad numeric(14,4) not null,
  creado_el timestamptz not null default now(),
  stock_actual numeric(14,4)
);

create index if not exists idx_ordenes_venta_fecha on public.ordenes_venta (fecha desc);
create index if not exists idx_ordenes_venta_lote on public.ordenes_venta (fk_id_lote);
create index if not exists idx_cuentas_cc_cliente on public.cuentas_corrientes (fk_id_cliente);
create index if not exists idx_pagos_cc_cuenta on public.pagos_cuenta_corriente (fk_id_cuenta_corriente);

-- -----------------------------------------------------------------------------
-- Datos mínimos (IDs fijos usados en el código del POS)
-- -----------------------------------------------------------------------------
insert into public.cajas (id, descripcion, turno) values (1, 'Caja principal', 'mañana')
  on conflict (id) do nothing;
insert into public.cajas (id, descripcion, turno) values (2, 'Caja diaria', 'diario')
  on conflict (id) do nothing;
select setval(pg_get_serial_sequence('public.cajas', 'id'), (select coalesce(max(id), 1) from public.cajas));

-- Cuentas tesorería: 1 = detalle apertura; 4 = ventas “a cuenta corriente” (referenciado en cierre de caja)
insert into public.cuentas_tesoreria (id, descripcion, tipo, activo) values
  (1, 'Efectivo / caja general', 'efectivo', true),
  (2, 'Mercado Pago', 'electronico', true),
  (3, 'Transferencia', 'banco', true),
  (4, 'CUENTA CORRIENTE', 'cuenta_corriente', true)
on conflict (id) do nothing;
select setval(pg_get_serial_sequence('public.cuentas_tesoreria', 'id'), (select coalesce(max(id), 1) from public.cuentas_tesoreria));

insert into public.tipos_comprobantes (id, descripcion, descuenta_stock, reingresa_stock, admite_impuestos, imprime_pdf, activo)
values
  (1, 'FACTURA', true, false, true, true, true),
  (2, 'NOTA DE CREDITO', false, true, true, true, true)
on conflict (id) do nothing;
select setval(pg_get_serial_sequence('public.tipos_comprobantes', 'id'), (select coalesce(max(id), 1) from public.tipos_comprobantes));

insert into public.entidades (id, razon_social, tipo, email, tipo_doc, num_doc, telefono, categoria_iva)
values (1, 'Consumidor Final', 'cliente', '', 'dni', '', '', 'Consumidor Final')
on conflict (id) do nothing;
select setval(pg_get_serial_sequence('public.entidades', 'id'), (select coalesce(max(id), 1) from public.entidades));

-- Usuario de ejemplo: reemplazá el email por el de Clerk y ajustá rol / caja
insert into public.usuarios (id, nombre, email, telefono, password_hash, rol, fk_id_caja, prueba_gratis)
values (1, 'Administrador', 'admin@ejemplo.com', '', '', 'supervisor', 1, false)
on conflict (id) do nothing;
select setval(pg_get_serial_sequence('public.usuarios', 'id'), (select coalesce(max(id), 1) from public.usuarios));

-- -----------------------------------------------------------------------------
-- Row Level Security (ajustá en producción: policies por usuario JWT, etc.)
-- -----------------------------------------------------------------------------
alter table public.cajas enable row level security;
alter table public.cuentas_tesoreria enable row level security;
alter table public.usuarios enable row level security;
alter table public.tipos_comprobantes enable row level security;
alter table public.entidades enable row level security;
alter table public.lotes_operaciones enable row level security;
alter table public.detalle_lotes_operaciones enable row level security;
alter table public.ordenes_venta enable row level security;
alter table public.ordenes_venta_detalle enable row level security;
alter table public.ordenes_venta_medios_pago enable row level security;
alter table public.ordenes_venta_impuestos enable row level security;
alter table public.cuentas_corrientes enable row level security;
alter table public.pagos_cuenta_corriente enable row level security;
alter table public.movimientos_stock enable row level security;

-- Política permisiva solo para desarrollo con anon key (reemplazar en producción)
do $$
begin
  perform 1 from pg_policies where schemaname = 'public' and tablename = 'ordenes_venta' and policyname = 'pos_dev_all';
  if not found then
    create policy "pos_dev_all" on public.cajas for all using (true) with check (true);
    create policy "pos_dev_all" on public.cuentas_tesoreria for all using (true) with check (true);
    create policy "pos_dev_all" on public.usuarios for all using (true) with check (true);
    create policy "pos_dev_all" on public.tipos_comprobantes for all using (true) with check (true);
    create policy "pos_dev_all" on public.entidades for all using (true) with check (true);
    create policy "pos_dev_all" on public.lotes_operaciones for all using (true) with check (true);
    create policy "pos_dev_all" on public.detalle_lotes_operaciones for all using (true) with check (true);
    create policy "pos_dev_all" on public.ordenes_venta for all using (true) with check (true);
    create policy "pos_dev_all" on public.ordenes_venta_detalle for all using (true) with check (true);
    create policy "pos_dev_all" on public.ordenes_venta_medios_pago for all using (true) with check (true);
    create policy "pos_dev_all" on public.ordenes_venta_impuestos for all using (true) with check (true);
    create policy "pos_dev_all" on public.cuentas_corrientes for all using (true) with check (true);
    create policy "pos_dev_all" on public.pagos_cuenta_corriente for all using (true) with check (true);
    create policy "pos_dev_all" on public.movimientos_stock for all using (true) with check (true);
  end if;
end $$;
