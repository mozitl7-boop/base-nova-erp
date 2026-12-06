# BASE NOVA 5.0 | Proyectos primero

Software interno de una empresa de servicios TI para PyMEs. Vercel + Supabase (PostgreSQL), sin compilación.

## Manuales de usuario

- BASE NOVA: `docs/manual-base-nova.md`
- Sitio de la barbería: `sitios/barberia/MANUAL.md`

## Qué incluye

| Área empresarial | Dónde está | Alcance |
|---|---|---|
| Ventas | Proyectos, Clientes, Servicios y paquetes | Alta en un paso; el cliente se crea solo |
| Servicios | Servicios y paquetes | Catálogo propio: cada servicio o paquete tiene precio, duración y plan de tareas |
| Finanzas | Finanzas y ficha del proyecto | Cobros (anticipo y saldo), gastos y resultado |
| Empleados | Equipo | Cuentas, puestos y responsables |

Proveedores y marketing quedan fuera de esta versión.

## Automatizaciones

- Alta de proyecto: eliges uno o varios servicios o paquetes y se crean cliente, tareas fechadas, precio sugerido, responsable y entrega estimada.
- Estado y avance: se deducen de las tareas (por iniciar, en progreso, entregado).
- Cobros: botón con el anticipo (50 %) o el saldo ya calculado.
- Cambiar la fecha de inicio recorre las tareas pendientes.
- Agregar o quitar un servicio de un proyecto suma o retira sus tareas y su precio.

## Servicios y paquetes

Se administran en la pantalla **Servicios y paquetes**: crear, editar, duplicar, activar o desactivar. En el plan de tareas se escribe una línea por tarea con el formato `día | tarea | detalle` (el día 0 es el inicio del proyecto). Un paquete es un servicio cuyo plan incluye todo lo que ofrece. Los servicios ya contratados no se pueden eliminar; se desactivan.

El catálogo inicial (9 servicios, incluido el de barbería) se carga solo la primera vez que abres la pantalla, o con `npm run seed`. No sobrescribe los que ya existan.

## Consulta externa

La vista externa vive en el mismo dominio: `/?consulta=1`. Muestra nombre del negocio, proyecto, estado y precio total, además de los servicios activos y sus precios. No devuelve teléfonos, correos, direcciones, notas, tareas ni cobros.

Genera un secreto de 256 bits con `node -p "require('node:crypto').randomBytes(32).toString('base64url')"`. Guarda el resultado como `PORTAL_TOKEN` en `.env` para desarrollo y en las variables de entorno de Vercel para producción. No lo agregues a Git. Comparte el enlace y el token por separado; el visitante lo ingresa en la pantalla de consulta. Para revocar el acceso, cambia o elimina `PORTAL_TOKEN` y vuelve a desplegar.

## Proyecto barbería

1. Ejecuta `supabase/barberia.sql` en el SQL Editor (después de la migración o del esquema). Carga cliente, proyecto, 9 tareas completadas del 22 al 28 de noviembre de 2026, planeación en notas y enlace al sitio. No registra cobros. Requiere al menos un usuario activo.
2. El sitio vive en `sitios/barberia/` y se publica como un proyecto de Vercel aparte (ver abajo). Edita únicamente `sitios/barberia/public/config.js`. Servicios, precios y horarios son ejemplos; falta el WhatsApp.
3. Al entregar, cambia `borrador` a `false` y configura `whatsapp`.

La solicitud de cita abre WhatsApp; no reserva ni bloquea horarios automáticamente.

## Actualizar una instalación existente

1. Respalda Supabase.
2. Ejecuta `supabase/migracion_v6.sql` en el SQL Editor (requiere el esquema anterior; no borra datos).
3. Publica el código nuevo. Se conservan `DATABASE_URL`, `JWT_SECRET` y las cuentas.

Las tablas de módulos retirados (horas, nómina, vacantes, compras, proveedores, campañas, diagnósticos, soporte, recursos, entregables, simulaciones) siguen en la base, pero ya no tienen pantalla. El precio de cada proyecto se copia de su cotización.

## Instalación nueva

Ejecuta `supabase/schema.sql`, copia `.env.example` a `.env`, define las variables y corre `npm ci && npm run seed && npm run dev` (Node 22). Abre http://localhost:3000.

## Pruebas de aceptación (en una base de ensayo)

- [ ] La migración conserva proyectos, precios y cobros.
- [ ] Alta con varios servicios: suma tareas y precio; repetir la misma combinación para el mismo negocio se rechaza.
- [ ] Crear, duplicar y desactivar un paquete desde Servicios y paquetes.
- [ ] Marcar tareas cambia avance y estado; desmarcar una reabre el proyecto.
- [ ] No se puede cobrar más que el saldo.
- [ ] Solo Admin quita movimientos, cancela proyectos o administra cuentas.

## Publicar en Vercel: dos proyectos independientes

**1. ERP (BASE NOVA).** Importa el repositorio con Root Directory vacío. Variables: `DATABASE_URL`, `JWT_SECRET` (24+ caracteres) y las de `.env.example`.

**2. Sitio de la barbería.** Vuelve a importar el mismo repositorio como un proyecto nuevo:
- Root Directory: `sitios/barberia`
- Framework Preset: Other
- Sin variables de entorno y sin base de datos.

Cada proyecto tiene su propio dominio y se despliega por separado: cambiar uno no publica el otro. El QR (`/qr.html`) se genera con el dominio del sitio de la barbería, así que pruébalo escaneándolo con un celular después de publicar. Más detalle en `sitios/barberia/README.md`.
