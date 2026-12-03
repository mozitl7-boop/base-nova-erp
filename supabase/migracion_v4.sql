-- BASE NOVA 4.0. Ejecutar después de migracion_v3.sql. No borra registros.
BEGIN;
CREATE TABLE IF NOT EXISTS proveedores (
 id serial PRIMARY KEY, nombre text NOT NULL, categoria text NOT NULL, contacto text, correo text, telefono text, sitio text, notas text,
 activo boolean NOT NULL DEFAULT true, creado_en timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS campanas (
 id serial PRIMARY KEY, nombre text NOT NULL, canal text NOT NULL CHECK(canal IN ('redes','busqueda','referidos','correo','presencial','otro')),
 objetivo text NOT NULL, fecha_inicio date NOT NULL, fecha_fin date, presupuesto numeric(12,2) NOT NULL DEFAULT 0 CHECK(presupuesto>=0),
 estado text NOT NULL DEFAULT 'planeada' CHECK(estado IN ('planeada','activa','finalizada','cancelada')),
 responsable_id integer REFERENCES usuarios(id), creado_en timestamptz NOT NULL DEFAULT now(), CHECK(fecha_fin IS NULL OR fecha_fin>=fecha_inicio)
);
ALTER TABLE prospectos ADD COLUMN IF NOT EXISTS campana_id integer REFERENCES campanas(id);
CREATE TABLE IF NOT EXISTS compras (
 id serial PRIMARY KEY, proveedor_id integer NOT NULL REFERENCES proveedores(id), proyecto_id integer REFERENCES proyectos(id), campana_id integer REFERENCES campanas(id),
 concepto text NOT NULL, categoria text NOT NULL CHECK(categoria IN ('hosting','licencias','servicios_externos','transporte','otros')),
 fecha date NOT NULL, vencimiento date NOT NULL, monto numeric(12,2) NOT NULL CHECK(monto>0),
 estado text NOT NULL DEFAULT 'pendiente' CHECK(estado IN ('pendiente','pagada','cancelada')),
 fecha_pago date, metodo_pago text, gasto_id integer UNIQUE REFERENCES gastos_proyecto(id), notas text,
 creado_por integer REFERENCES usuarios(id), creado_en timestamptz NOT NULL DEFAULT now(),
 CHECK(vencimiento>=fecha), CHECK(proyecto_id IS NULL OR campana_id IS NULL),
 CHECK((estado='pagada' AND gasto_id IS NOT NULL AND fecha_pago IS NOT NULL AND metodo_pago IS NOT NULL) OR (estado<>'pagada' AND gasto_id IS NULL AND fecha_pago IS NULL AND metodo_pago IS NULL))
);
CREATE TABLE IF NOT EXISTS expedientes_empleado (
 usuario_id integer PRIMARY KEY REFERENCES usuarios(id), telefono text, departamento text NOT NULL,
 tipo_contrato text NOT NULL CHECK(tipo_contrato IN ('indefinido','temporal','honorarios','otro')),
 sueldo_mensual numeric(12,2) NOT NULL DEFAULT 0 CHECK(sueldo_mensual>=0), horario text, funciones text, notas text,
 actualizado_en timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS nomina_administrativa (
 id serial PRIMARY KEY, usuario_id integer NOT NULL REFERENCES usuarios(id), periodo_inicio date NOT NULL, periodo_fin date NOT NULL,
 fecha_limite date NOT NULL, base numeric(12,2) NOT NULL CHECK(base>=0), bono numeric(12,2) NOT NULL DEFAULT 0 CHECK(bono>=0),
 deduccion numeric(12,2) NOT NULL DEFAULT 0 CHECK(deduccion>=0), estado text NOT NULL DEFAULT 'pendiente' CHECK(estado IN ('pendiente','pagada','cancelada')),
 fecha_pago date, metodo_pago text, gasto_id integer UNIQUE REFERENCES gastos_proyecto(id), notas text, creado_por integer REFERENCES usuarios(id),
 creado_en timestamptz NOT NULL DEFAULT now(), CHECK(periodo_fin>=periodo_inicio), CHECK(fecha_limite>=periodo_inicio), CHECK(base+bono-deduccion>0),
 CHECK((estado='pagada' AND gasto_id IS NOT NULL AND fecha_pago IS NOT NULL AND metodo_pago IS NOT NULL) OR (estado<>'pagada' AND gasto_id IS NULL AND fecha_pago IS NULL AND metodo_pago IS NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_nomina_periodo_vigente ON nomina_administrativa(usuario_id,periodo_inicio,periodo_fin) WHERE estado<>'cancelada';
CREATE TABLE IF NOT EXISTS vacantes (
 id serial PRIMARY KEY, puesto text NOT NULL, departamento text NOT NULL, motivo text NOT NULL, analisis text NOT NULL, descripcion text NOT NULL, perfil text NOT NULL,
 plazas integer NOT NULL DEFAULT 1 CHECK(plazas>0), fecha_apertura date NOT NULL, estado text NOT NULL DEFAULT 'solicitada' CHECK(estado IN ('solicitada','autorizada','publicada','seleccion','cubierta','cancelada')),
 responsable_id integer REFERENCES usuarios(id), creado_en timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_compras_proveedor ON compras(proveedor_id);
CREATE INDEX IF NOT EXISTS idx_compras_campana ON compras(campana_id);
CREATE INDEX IF NOT EXISTS idx_compras_vencimiento ON compras(estado,vencimiento);
CREATE INDEX IF NOT EXISTS idx_prospectos_campana ON prospectos(campana_id);
CREATE INDEX IF NOT EXISTS idx_nomina_estado ON nomina_administrativa(estado,fecha_limite);
-- Los nuevos datos son exclusivamente accesibles a través del servidor autenticado.
ALTER TABLE proveedores ENABLE ROW LEVEL SECURITY;
ALTER TABLE campanas ENABLE ROW LEVEL SECURITY;
ALTER TABLE compras ENABLE ROW LEVEL SECURITY;
ALTER TABLE expedientes_empleado ENABLE ROW LEVEL SECURITY;
ALTER TABLE nomina_administrativa ENABLE ROW LEVEL SECURITY;
ALTER TABLE vacantes ENABLE ROW LEVEL SECURITY;
COMMIT;
