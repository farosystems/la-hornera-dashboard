-- -----------------------------------------------------------------------------
-- Vincular un usuario que YA existe en Clerk con la tabla public.usuarios
--
-- Clerk no escribe solo en Supabase: tenés que insertar la fila acá con el
-- MISMO email que tiene la cuenta en Clerk (misma persona = mismo login).
--
-- Pasos:
-- 1) En Clerk Dashboard → Users → copiá el email del usuario.
-- 2) Reemplazá los valores entre comillas abajo (nombre, teléfono, email, rol, caja).
-- 3) Ejecutá en Supabase → SQL Editor.
--
-- fk_id_caja: id de public.cajas (ej. 1 = Caja principal, 2 = Caja diaria si la creaste).
-- rol: SOLO estos tres valores (check constraint en la tabla):
--   'vendedor' | 'cobrador' | 'supervisor'
--   No uses 'cajero' u otros textos: para perfil de caja/cobro usá 'cobrador'.
-- password_hash: el POS no valida esta contraseña si entrás con Clerk; podés poner
--    un placeholder (ej. 'clerk') o dejar vacío según restricciones NOT NULL.
-- -----------------------------------------------------------------------------

insert into public.usuarios (
  nombre,
  email,
  telefono,
  password_hash,
  rol,
  fk_id_caja,
  prueba_gratis
)
values (
  'Nombre Apellido',                    -- mismo criterio que mostrás en la app
  'mismo-email-que-en-clerk@dominio.com', -- DEBE coincidir con Clerk (sin importar mayúsculas en la app)
  '',                                   -- teléfono (NOT NULL en esquema; podés poner '-' si no aplica)
  'clerk',                              -- placeholder; el login real es por Clerk
  'cobrador',                           -- o 'vendedor' / 'supervisor'
  1,                                    -- fk_id_caja
  false
)
on conflict (email) do nothing;

-- Si tu tabla tiene UNIQUE en email y ya existe la fila, usá UPDATE en lugar de INSERT:
-- update public.usuarios
-- set nombre = '...', telefono = '...', rol = 'cobrador', fk_id_caja = 1
-- where lower(trim(email)) = lower(trim('mismo-email-que-en-clerk@dominio.com'));

select setval(
  pg_get_serial_sequence('public.usuarios', 'id'),
  (select coalesce(max(id), 1) from public.usuarios)
);
