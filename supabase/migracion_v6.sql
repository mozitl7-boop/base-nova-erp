-- BASE NOVA 5.0: actualiza una base EXISTENTE. No borra tablas ni registros. Se puede ejecutar más de una vez.
-- Las tablas de los módulos retirados se conservan intactas por si necesitas consultar su historial.
-- El catálogo de servicios se conserva; los servicios que no tengan plan de tareas lo reciben al abrir la pantalla Servicios.
BEGIN;
ALTER TABLE proyectos ADD COLUMN IF NOT EXISTS nombre text;
ALTER TABLE proyectos ADD COLUMN IF NOT EXISTS plantilla text;
ALTER TABLE proyectos ADD COLUMN IF NOT EXISTS precio numeric(12,2);
ALTER TABLE tareas ADD COLUMN IF NOT EXISTS completado_en timestamptz;

CREATE TABLE IF NOT EXISTS servicios (
  id serial PRIMARY KEY, nombre text NOT NULL, descripcion text, precio_base numeric(12,2) NOT NULL DEFAULT 0,
  duracion_estimada text, estado text NOT NULL DEFAULT 'activo' CHECK (estado IN ('activo','inactivo'))
);
ALTER TABLE servicios ADD COLUMN IF NOT EXISTS dias integer NOT NULL DEFAULT 7;
ALTER TABLE servicios ADD COLUMN IF NOT EXISTS tareas jsonb;
CREATE TABLE IF NOT EXISTS proyecto_servicios (
  id serial PRIMARY KEY, proyecto_id integer NOT NULL REFERENCES proyectos(id) ON DELETE CASCADE,
  servicio_id integer NOT NULL REFERENCES servicios(id), cantidad integer NOT NULL DEFAULT 1,
  precio numeric(12,2) NOT NULL, estado text NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente','en_progreso','completado')),
  observaciones text
);

CREATE TABLE IF NOT EXISTS gastos_proyecto (
  id serial PRIMARY KEY, proyecto_id integer REFERENCES proyectos(id), fecha date NOT NULL DEFAULT current_date,
  concepto text NOT NULL, categoria text NOT NULL CHECK (categoria IN ('hosting','licencias','servicios_externos','transporte','nomina','otros')),
  monto numeric(12,2) NOT NULL CHECK (monto > 0), notas text, creado_por integer REFERENCES usuarios(id), creado_en timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE gastos_proyecto ENABLE ROW LEVEL SECURITY;
ALTER TABLE servicios ENABLE ROW LEVEL SECURITY;
ALTER TABLE proyecto_servicios ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS pagos (
  id serial PRIMARY KEY, proyecto_id integer NOT NULL REFERENCES proyectos(id), monto numeric(12,2) NOT NULL CHECK (monto > 0),
  metodo_pago text, fecha_pago date NOT NULL DEFAULT current_date, registrado_por integer REFERENCES usuarios(id)
);
CREATE TABLE IF NOT EXISTS archivos_proyecto (
  id serial PRIMARY KEY, proyecto_id integer NOT NULL REFERENCES proyectos(id) ON DELETE CASCADE,
  nombre_archivo text NOT NULL, url_o_ruta text NOT NULL, subido_por integer REFERENCES usuarios(id),
  fecha timestamptz NOT NULL DEFAULT now()
);

-- El precio pasa a vivir en el proyecto. Solo si existen las tablas anteriores,
-- se copia de la cotización (o de los servicios del proyecto).
DO $$
BEGIN
  IF to_regclass('cotizaciones') IS NOT NULL AND EXISTS (SELECT 1 FROM information_schema.columns
       WHERE table_schema = current_schema() AND table_name = 'proyectos' AND column_name = 'cotizacion_id') THEN
    EXECUTE 'UPDATE proyectos p SET precio = c.total FROM cotizaciones c WHERE c.id = p.cotizacion_id AND p.precio IS NULL';
  END IF;
  IF to_regclass('proyecto_servicios') IS NOT NULL THEN
    EXECUTE 'UPDATE proyectos p SET precio = (SELECT SUM(cantidad * precio) FROM proyecto_servicios WHERE proyecto_id = p.id) WHERE p.precio IS NULL';
  END IF;
END $$;
UPDATE proyectos SET precio = 0 WHERE precio IS NULL;
UPDATE proyectos p SET nombre = c.nombre_negocio FROM clientes c WHERE c.id = p.cliente_id AND p.nombre IS NULL;

ALTER TABLE proyectos ALTER COLUMN precio SET DEFAULT 0;
ALTER TABLE proyectos ALTER COLUMN precio SET NOT NULL;
COMMIT;
