# BASE NOVA 5.0 | Proyectos primero

Software interno de una empresa de servicios TI para PyMEs. Vercel + Supabase (PostgreSQL), sin compilación.

## Qué incluye

| Área empresarial | Dónde está | Alcance |
|---|---|---|
| Ventas | Proyectos, Clientes | Alta en un paso; el cliente se crea solo |
| Servicios | Servicios | Plantillas con precio, duración y tareas |
| Finanzas | Finanzas y ficha del proyecto | Cobros (anticipo y saldo), gastos y resultado |
| Empleados | Equipo | Cuentas, puestos y responsables |

Proveedores y marketing quedan fuera de esta versión.

## Automatizaciones

- Alta de proyecto: crea cliente, tareas fechadas, responsable, entrega estimada y enlaces.
- Estado y avance: se deducen de las tareas (por iniciar, en progreso, entregado).
- Cobros: botón con el anticipo (50 %) o el saldo ya calculado.
- Cambiar la fecha de inicio recorre las tareas pendientes.

## Agregar un tipo de proyecto

Añade un objeto en `server/plantillas.js` (id, nombre, giro, descripción, precio, días, enlaces y tareas con su día). No hay que tocar la interfaz ni la base.

## Proyecto barbería

1. Ejecuta `supabase/barberia.sql` en el SQL Editor (después de la migración). Carga cliente, proyecto, 9 tareas completadas del 22 al 28 de noviembre de 2026, planeación en notas y enlace al sitio. No registra cobros.
2. El sitio está en `/barberia/`. Edita únicamente `public/barberia/config.js`. Servicios, precios y horarios son ejemplos.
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
- [ ] Alta de barbería: 9 tareas en 7 días; repetirla para el mismo negocio se rechaza.
- [ ] Marcar tareas cambia avance y estado; desmarcar una reabre el proyecto.
- [ ] No se puede cobrar más que el saldo.
- [ ] Solo Admin quita movimientos, cancela proyectos o administra cuentas.
