-- =====================================================================
-- MIGRACIÓN OPCIONAL: solo necesitas correr esto si ya ejecutaste el
-- seed ANTERIOR (con los roles Admin, Ventas, Coordinador, Tecnico,
-- Soporte) contra tu base de Supabase. Si tu base es nueva y aún no
-- has corrido ningún seed, IGNORA este archivo — scripts/seed.js ya
-- crea directamente los 2 roles correctos (Admin y Equipo).
--
-- Qué hace: reasigna todos los usuarios de los roles operativos
-- (Ventas, Coordinador, Tecnico, Soporte) al nuevo rol "Equipo",
-- crea ese rol si no existe, y borra los 4 roles que ya no se usan.
-- Ejecuta esto en el SQL Editor de Supabase.
-- =====================================================================

do $$
declare
  id_equipo integer;
begin
  -- Crear el rol "Equipo" si no existe
  insert into roles (nombre, descripcion)
    values ('Equipo', 'Resto del equipo. Acceso operativo completo — la única diferencia con Admin es que no gestiona cuentas de usuario.')
    on conflict (nombre) do nothing;

  select id into id_equipo from roles where nombre = 'Equipo';

  -- Reasignar a "Equipo" a cualquier usuario que tuviera uno de los roles viejos
  update usuarios set rol_id = id_equipo
    where rol_id in (select id from roles where nombre in ('Ventas','Coordinador','Tecnico','Soporte'));

  -- Borrar los roles viejos que ya nadie usa
  delete from roles where nombre in ('Ventas','Coordinador','Tecnico','Soporte');
end $$;

-- Verifica el resultado:
select id, nombre, descripcion from roles order by id;
select u.nombre, u.correo, r.nombre as rol from usuarios u join roles r on r.id = u.rol_id order by u.nombre;
