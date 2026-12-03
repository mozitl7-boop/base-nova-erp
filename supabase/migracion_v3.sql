-- BASE NOVA / Gestión 3.0. Ejecutar después de schema.sql, también en instalaciones existentes.
-- No elimina datos ni cambia los IDs. Ejecutable nuevamente.
BEGIN;
ALTER TABLE proyectos ADD COLUMN IF NOT EXISTS horas_estimadas numeric(10,2) NOT NULL DEFAULT 0 CHECK (horas_estimadas >= 0);
ALTER TABLE proyectos ADD COLUMN IF NOT EXISTS tarifa_estimada numeric(12,2) NOT NULL DEFAULT 0 CHECK (tarifa_estimada >= 0);
ALTER TABLE proyectos ADD COLUMN IF NOT EXISTS gastos_estimados numeric(12,2) NOT NULL DEFAULT 0 CHECK (gastos_estimados >= 0);
ALTER TABLE tareas ADD COLUMN IF NOT EXISTS completado_en timestamptz;
ALTER TABLE cotizaciones ADD COLUMN IF NOT EXISTS vigencia_hasta date;
ALTER TABLE cotizaciones ADD COLUMN IF NOT EXISTS costo_estimado numeric(12,2) NOT NULL DEFAULT 0 CHECK (costo_estimado >= 0);

CREATE TABLE IF NOT EXISTS diagnosticos (
 id serial primary key,
 prospecto_id integer references prospectos(id), cliente_id integer references clientes(id),
 fecha date not null default current_date,
 presencia integer not null check (presencia between 0 and 4),
 gestion integer not null check (gestion between 0 and 4),
 datos integer not null check (datos between 0 and 4),
 seguridad integer not null check (seguridad between 0 and 4),
 capacitacion integer not null check (capacitacion between 0 and 4),
 presupuesto numeric(12,2) not null default 0 check (presupuesto >= 0),
 objetivo text not null, recomendacion text not null,
 creado_por integer references usuarios(id), creado_en timestamptz not null default now(),
 check (prospecto_id is not null or cliente_id is not null)
);
CREATE TABLE IF NOT EXISTS seguimientos (
 id serial primary key, prospecto_id integer references prospectos(id), cliente_id integer references clientes(id),
 fecha date not null default current_date, canal text not null check (canal in ('llamada','whatsapp','correo','reunion','otro')),
 resultado text not null, proxima_fecha date, creado_por integer references usuarios(id),
 creado_en timestamptz not null default now(), check (prospecto_id is not null or cliente_id is not null)
);
CREATE TABLE IF NOT EXISTS entregables (
 id serial primary key, proyecto_id integer not null references proyectos(id) on delete cascade,
 nombre text not null, criterio text not null, fecha_limite date,
 estado text not null default 'pendiente' check (estado in ('pendiente','en_revision','aceptado')),
 evidencia_url text, aceptado_en timestamptz, creado_por integer references usuarios(id), creado_en timestamptz not null default now()
);
CREATE TABLE IF NOT EXISTS horas_proyecto (
 id serial primary key, proyecto_id integer not null references proyectos(id) on delete cascade,
 usuario_id integer not null references usuarios(id), fecha date not null default current_date,
 horas numeric(8,2) not null check (horas > 0 and horas <= 24),
 tarifa numeric(12,2) not null check (tarifa >= 0), actividad text not null,
 creado_por integer references usuarios(id), creado_en timestamptz not null default now()
);
CREATE TABLE IF NOT EXISTS gastos_proyecto (
 id serial primary key, proyecto_id integer references proyectos(id),
 fecha date not null default current_date, concepto text not null,
 categoria text not null check (categoria in ('hosting','licencias','servicios_externos','transporte','nomina','otros')),
 monto numeric(12,2) not null check (monto > 0), notas text,
 creado_por integer references usuarios(id), creado_en timestamptz not null default now()
);
CREATE TABLE IF NOT EXISTS hitos_cobro (
 id serial primary key, proyecto_id integer not null references proyectos(id) on delete cascade,
 concepto text not null, fecha_limite date not null, monto numeric(12,2) not null check (monto > 0),
 creado_por integer references usuarios(id), creado_en timestamptz not null default now()
);
CREATE TABLE IF NOT EXISTS bitacora (
 id serial primary key, usuario_id integer references usuarios(id), modulo text not null,
 accion text not null, referencia_id integer, descripcion text not null, creado_en timestamptz not null default now()
);
CREATE INDEX IF NOT EXISTS idx_diagnosticos_prospecto ON diagnosticos(prospecto_id);
CREATE INDEX IF NOT EXISTS idx_diagnosticos_cliente ON diagnosticos(cliente_id);
CREATE INDEX IF NOT EXISTS idx_seguimientos_prospecto ON seguimientos(prospecto_id);
CREATE INDEX IF NOT EXISTS idx_seguimientos_cliente ON seguimientos(cliente_id);
CREATE INDEX IF NOT EXISTS idx_entregables_proyecto ON entregables(proyecto_id);
CREATE INDEX IF NOT EXISTS idx_horas_proyecto ON horas_proyecto(proyecto_id);
CREATE INDEX IF NOT EXISTS idx_gastos_proyecto ON gastos_proyecto(proyecto_id);
CREATE INDEX IF NOT EXISTS idx_hitos_proyecto ON hitos_cobro(proyecto_id);
CREATE INDEX IF NOT EXISTS idx_bitacora_fecha ON bitacora(creado_en);
-- Backend uses privileged PostgreSQL connection; no direct browser access.
COMMIT;
