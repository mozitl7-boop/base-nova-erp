-- BASE NOVA 4.1. Escenarios simulados aislados de los registros operativos.
BEGIN;
CREATE TABLE IF NOT EXISTS simulaciones_proyecto (
 id serial PRIMARY KEY,
 proyecto_id integer REFERENCES proyectos(id) ON DELETE CASCADE,
 tipo text NOT NULL CHECK (tipo IN ('antojos_operativa')),
 datos jsonb NOT NULL,
 creado_por integer REFERENCES usuarios(id),
 creado_en timestamptz NOT NULL DEFAULT now(),
 UNIQUE (proyecto_id, tipo)
);
ALTER TABLE simulaciones_proyecto ALTER COLUMN proyecto_id DROP NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_simulaciones_proyecto_global ON simulaciones_proyecto(tipo) WHERE proyecto_id IS NULL;
ALTER TABLE simulaciones_proyecto ENABLE ROW LEVEL SECURITY;
COMMIT;