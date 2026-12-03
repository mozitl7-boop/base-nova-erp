-- =====================================================================
-- ESQUEMA PARA SUPABASE (PostgreSQL)
-- Ejecutar completo en: Supabase → SQL Editor → New query → Run
-- =====================================================================

-- ---------------------------------------------------------------------
-- ROLES Y USUARIOS
-- ---------------------------------------------------------------------
create table if not exists roles (
  id serial primary key,
  nombre text unique not null,
  descripcion text
);

create table if not exists usuarios (
  id serial primary key,
  nombre text not null,
  correo text unique not null,
  password_hash text not null,
  puesto text,
  rol_id integer not null references roles(id),
  activo boolean not null default true,
  fecha_ingreso date,
  creado_en timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- SERVICIOS (catálogo interno) — se crea antes de prospectos por la FK
-- ---------------------------------------------------------------------
create table if not exists servicios (
  id serial primary key,
  nombre text not null,
  descripcion text,
  precio_base numeric(12,2) not null default 0,
  duracion_estimada text,
  estado text not null default 'activo' check (estado in ('activo','inactivo'))
);

-- ---------------------------------------------------------------------
-- PROSPECTOS Y CLIENTES
-- ---------------------------------------------------------------------
create table if not exists prospectos (
  id serial primary key,
  nombre_negocio text not null,
  nombre_contacto text,
  telefono text,
  correo text,
  tipo_negocio text,
  necesidad_detectada text,
  servicio_interes_id integer references servicios(id),
  estado text not null default 'nuevo'
    check (estado in ('nuevo','contactado','propuesta_enviada','negociacion','cliente','descartado')),
  fecha_ultimo_contacto date,
  proximo_seguimiento date,
  notas text,
  responsable_id integer references usuarios(id),
  creado_en timestamptz not null default now()
);

create table if not exists clientes (
  id serial primary key,
  prospecto_origen_id integer references prospectos(id),
  nombre_negocio text not null,
  nombre_responsable text,
  telefono text,
  correo text,
  direccion text,
  tipo_negocio text,
  fecha_registro date not null default current_date,
  estado text not null default 'activo' check (estado in ('activo','inactivo')),
  creado_en timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- COTIZACIONES
-- ---------------------------------------------------------------------
create table if not exists cotizaciones (
  id serial primary key,
  prospecto_id integer references prospectos(id),
  cliente_id integer references clientes(id),
  fecha date not null default current_date,
  estado text not null default 'borrador' check (estado in ('borrador','enviada','aceptada','rechazada')),
  descuento numeric(12,2) not null default 0,
  observaciones text,
  total numeric(12,2) not null default 0,
  creado_por integer references usuarios(id),
  creado_en timestamptz not null default now(),
  constraint chk_origen_cotizacion check (prospecto_id is not null or cliente_id is not null)
);

create table if not exists cotizacion_detalle (
  id serial primary key,
  cotizacion_id integer not null references cotizaciones(id) on delete cascade,
  servicio_id integer not null references servicios(id),
  cantidad integer not null default 1,
  precio_unitario numeric(12,2) not null,
  subtotal numeric(12,2) not null
);

-- ---------------------------------------------------------------------
-- PROYECTOS
-- ---------------------------------------------------------------------
create table if not exists proyectos (
  id serial primary key,
  cliente_id integer not null references clientes(id),
  cotizacion_id integer references cotizaciones(id),
  fecha_inicio date,
  fecha_entrega_estimada date,
  estado text not null default 'planeacion'
    check (estado in ('planeacion','en_progreso','en_revision','entregado','cancelado')),
  responsable_id integer references usuarios(id),
  notas text,
  creado_en timestamptz not null default now()
  -- porcentaje_avance NO se guarda aqui: se calcula siempre a partir de tareas
);

create table if not exists proyecto_servicios (
  id serial primary key,
  proyecto_id integer not null references proyectos(id) on delete cascade,
  servicio_id integer not null references servicios(id),
  cantidad integer not null default 1,
  precio numeric(12,2) not null,
  estado text not null default 'pendiente' check (estado in ('pendiente','en_progreso','completado')),
  observaciones text
);

create table if not exists archivos_proyecto (
  id serial primary key,
  proyecto_id integer not null references proyectos(id) on delete cascade,
  nombre_archivo text not null,
  url_o_ruta text not null,
  subido_por integer references usuarios(id),
  fecha timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- TAREAS (fuente unica del porcentaje_avance del proyecto)
-- ---------------------------------------------------------------------
create table if not exists tareas (
  id serial primary key,
  nombre text not null,
  descripcion text,
  proyecto_id integer references proyectos(id) on delete cascade,
  responsable_id integer references usuarios(id),
  prioridad text not null default 'media' check (prioridad in ('baja','media','alta')),
  fecha_limite date,
  estado text not null default 'pendiente' check (estado in ('pendiente','en_proceso','completada')),
  peso numeric(6,2) not null default 1,
  creado_en timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- PAGOS
-- ---------------------------------------------------------------------
create table if not exists pagos (
  id serial primary key,
  proyecto_id integer not null references proyectos(id),
  monto numeric(12,2) not null,
  metodo_pago text,
  fecha_pago date not null default current_date,
  comprobante_url text,
  notas text,
  registrado_por integer references usuarios(id)
);

-- ---------------------------------------------------------------------
-- SOPORTE
-- ---------------------------------------------------------------------
create table if not exists solicitudes_soporte (
  id serial primary key,
  cliente_id integer not null references clientes(id),
  proyecto_id integer references proyectos(id),
  problema_solicitud text not null,
  fecha date not null default current_date,
  prioridad text not null default 'media' check (prioridad in ('baja','media','alta','urgente')),
  responsable_id integer references usuarios(id),
  estado text not null default 'abierta' check (estado in ('abierta','en_proceso','resuelta','cerrada')),
  solucion_aplicada text,
  tiempo_atencion_minutos integer,
  creado_en timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- RECURSOS DIGITALES
-- ---------------------------------------------------------------------
create table if not exists recursos_digitales (
  id serial primary key,
  proyecto_id integer references proyectos(id),
  cliente_id integer references clientes(id),
  tipo text not null check (tipo in ('dominio','hosting','licencia','suscripcion','servicio_externo')),
  nombre text not null,
  proveedor text,
  fecha_renovacion date,
  costo numeric(12,2) not null default 0,
  periodicidad text not null default 'anual' check (periodicidad in ('mensual','anual','unica_vez')),
  notas text
);

-- ---------------------------------------------------------------------
-- Índices útiles para las consultas más frecuentes
-- ---------------------------------------------------------------------
create index if not exists idx_cotizaciones_prospecto on cotizaciones(prospecto_id);
create index if not exists idx_cotizaciones_cliente on cotizaciones(cliente_id);
create index if not exists idx_proyectos_cliente on proyectos(cliente_id);
create index if not exists idx_tareas_proyecto on tareas(proyecto_id);
create index if not exists idx_pagos_proyecto on pagos(proyecto_id);
create index if not exists idx_soporte_cliente on solicitudes_soporte(cliente_id);

-- ---------------------------------------------------------------------
-- SEGURIDAD: este backend accede a Supabase con la Service Role Key
-- desde las funciones serverless (nunca desde el navegador), por lo que
-- RLS permanece desactivado y el control de acceso vive en la API
-- (JWT propio + roles). Si en el futuro se llegara a consultar Supabase
-- directamente desde el navegador con la clave "anon", habria que activar
-- Row Level Security con "alter table ... enable row level security;"
-- y crear políticas por tabla antes de exponer las claves anon/public.
-- =====================================================================
