-- BASE NOVA 5.0: instalación NUEVA (base vacía). Para una base existente usa migracion_v6.sql.
BEGIN;
CREATE TABLE roles (id serial PRIMARY KEY, nombre text UNIQUE NOT NULL, descripcion text);
CREATE TABLE usuarios (
  id serial PRIMARY KEY, nombre text NOT NULL, correo text UNIQUE NOT NULL, password_hash text NOT NULL, puesto text,
  rol_id integer NOT NULL REFERENCES roles(id), activo boolean NOT NULL DEFAULT true, fecha_ingreso date,
  creado_en timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE clientes (
  id serial PRIMARY KEY, nombre_negocio text NOT NULL, nombre_responsable text, telefono text, correo text, direccion text,
  tipo_negocio text, creado_en timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE servicios (
  id serial PRIMARY KEY, nombre text NOT NULL, descripcion text, precio_base numeric(12,2) NOT NULL DEFAULT 0,
  duracion_estimada text, dias integer NOT NULL DEFAULT 7, tareas jsonb,
  estado text NOT NULL DEFAULT 'activo' CHECK (estado IN ('activo','inactivo'))
);
CREATE TABLE proyectos (
  id serial PRIMARY KEY, cliente_id integer NOT NULL REFERENCES clientes(id), nombre text, plantilla text,
  precio numeric(12,2) NOT NULL DEFAULT 0 CHECK (precio >= 0), fecha_inicio date, fecha_entrega_estimada date,
  estado text NOT NULL DEFAULT 'planeacion' CHECK (estado IN ('planeacion','en_progreso','en_revision','entregado','cancelado')),
  responsable_id integer REFERENCES usuarios(id), notas text, creado_en timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE tareas (
  id serial PRIMARY KEY, nombre text NOT NULL, descripcion text, proyecto_id integer REFERENCES proyectos(id) ON DELETE CASCADE,
  responsable_id integer REFERENCES usuarios(id), fecha_limite date,
  estado text NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente','en_proceso','completada')),
  peso numeric(6,2) NOT NULL DEFAULT 1, completado_en timestamptz, creado_en timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE proyecto_servicios (
  id serial PRIMARY KEY, proyecto_id integer NOT NULL REFERENCES proyectos(id) ON DELETE CASCADE,
  servicio_id integer NOT NULL REFERENCES servicios(id), cantidad integer NOT NULL DEFAULT 1 CHECK (cantidad > 0),
  precio numeric(12,2) NOT NULL, estado text NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente','en_progreso','completado')),
  observaciones text
);
CREATE TABLE pagos (
  id serial PRIMARY KEY, proyecto_id integer NOT NULL REFERENCES proyectos(id), monto numeric(12,2) NOT NULL CHECK (monto > 0),
  metodo_pago text, fecha_pago date NOT NULL DEFAULT current_date, registrado_por integer REFERENCES usuarios(id)
);
CREATE TABLE gastos_proyecto (
  id serial PRIMARY KEY, proyecto_id integer REFERENCES proyectos(id), fecha date NOT NULL DEFAULT current_date,
  concepto text NOT NULL, categoria text NOT NULL CHECK (categoria IN ('hosting','licencias','servicios_externos','transporte','nomina','otros')),
  monto numeric(12,2) NOT NULL CHECK (monto > 0), creado_por integer REFERENCES usuarios(id), creado_en timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE archivos_proyecto (
  id serial PRIMARY KEY, proyecto_id integer NOT NULL REFERENCES proyectos(id) ON DELETE CASCADE,
  nombre_archivo text NOT NULL, url_o_ruta text NOT NULL, subido_por integer REFERENCES usuarios(id),
  fecha timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_proyectos_cliente ON proyectos(cliente_id);
CREATE INDEX idx_tareas_proyecto ON tareas(proyecto_id);
CREATE INDEX idx_proyecto_servicios ON proyecto_servicios(proyecto_id);
CREATE INDEX idx_pagos_proyecto ON pagos(proyecto_id);
-- Acceso solo desde el servidor: sin políticas, la clave pública de Supabase no puede leer nada.
ALTER TABLE roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE usuarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE clientes ENABLE ROW LEVEL SECURITY;
ALTER TABLE proyectos ENABLE ROW LEVEL SECURITY;
ALTER TABLE tareas ENABLE ROW LEVEL SECURITY;
ALTER TABLE servicios ENABLE ROW LEVEL SECURITY;
ALTER TABLE proyecto_servicios ENABLE ROW LEVEL SECURITY;
ALTER TABLE pagos ENABLE ROW LEVEL SECURITY;
ALTER TABLE gastos_proyecto ENABLE ROW LEVEL SECURITY;
ALTER TABLE archivos_proyecto ENABLE ROW LEVEL SECURITY;
COMMIT;
