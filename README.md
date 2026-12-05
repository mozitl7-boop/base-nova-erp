# BASE NOVA ERP 4.0 | Administración empresarial

Software interno para una empresa de servicios TI para PyMEs. Edición para Vercel y Supabase con ejecución local conectada a PostgreSQL. No usa SQLite ni datos ficticios en los módulos operativos; los escenarios de práctica se guardan aparte y se identifican como simulados.

## Cobertura de la materia

- Empleados: Equipo y cuentas, expedientes laborales, nómina administrativa, vacantes y perfiles de puesto.
- Finanzas: rentabilidad por proyecto, cobros parciales, gastos, compras por pagar, nómina pendiente y flujo de efectivo.
- Servicios: catálogo, precios, cotizaciones, proyectos, tareas, entregables y soporte.
- Proveedores: directorio, condiciones, compras, vencimientos, registro y reversión de pago.
- Marketing: campañas, objetivos, canales, presupuestos, prospectos atribuidos, conversiones, gasto y ventas aceptadas.
- Ventas: prospectos, diagnóstico, seguimiento, cotizaciones, clientes, proyectos y reportes.

## Actualizar una instalación existente

1. Respalda Supabase (estructura y datos). Prueba en una instancia de ensayo antes de producción. La API crea automáticamente la tabla de simulación al usar la acción del proyecto si el usuario de PostgreSQL tiene permiso DDL. Para preaprovisionarla, ejecuta `supabase/migracion_v5.sql` después de v4 en SQL Editor. Si vienes de una versión anterior, primero revisa `migracion_roles_simplificados.sql` y aplica las migraciones faltantes en orden. No ejecutes `schema.sql` sobre una base existente.
2. Descomprime y reemplaza los archivos de tu repositorio por el contenido del ZIP. Conserva tus variables de entorno privadas. No subas `.env` a Git. No borres las tablas de Supabase.
3. En Vercel importa el repositorio o actualiza el proyecto existente. Usa Node.js 22.x, Framework Preset Other, sin comando de compilación y Output Directory `public` (configuración incluida en `vercel.json`).
4. Configura `DATABASE_URL` (cadena PostgreSQL del pooler de Supabase; para serverless se recomienda Transaction pooler puerto 6543) y `JWT_SECRET` (secreto aleatorio de al menos 24 caracteres). No publiques estos valores. Reutiliza tu secreto seguro si deseas conservar sesiones.
5. Despliega. Verifica `/api/salud`, login, los nuevos módulos y el flujo completo. Las cuentas existentes se conservan. No vuelvas a ejecutar seed si ya existen usuarios y catálogo.

## Instalación nueva

En una base vacía ejecuta, en este orden:

1. `supabase/schema.sql`
2. `supabase/migracion_v3.sql`
3. `supabase/migracion_v4.sql`
4. `supabase/migracion_v5.sql`

Después copia `.env.example` a `.env` (privado), define las variables de conexión y `ADMIN_EMAIL`, `ADMIN_NAME`, `ADMIN_PASSWORD` (mínimo 12 caracteres), ejecuta `npm ci` y `npm run seed`. El seed crea roles Admin/Equipo, un administrador si no hay usuarios y un catálogo inicial editable si no hay servicios. No crea clientes ni datos de demostración. No restablece contraseñas existentes.

## Pruebas locales

Con Node.js 22.x y `.env` configurado:

```bash
npm ci
npm run dev
```

Abre http://localhost:3000. `npm start` ejecuta sin recarga. Usa una base de ensayo: cualquier operación sobre la misma instancia de Supabase afecta producción. El archivo `server/local.js` no cambia el punto de entrada de Vercel (`api/index.js`).

## Reglas y límites

- Roles Admin/Equipo conservados. Admin administra cuentas, expedientes, nómina, vacantes, compras, flujo y edición de proveedores/campañas. Equipo conserva los permisos operativos anteriores y consulta proveedores/campañas. Los gastos de nómina no se listan individualmente a Equipo en Finanzas; los indicadores agregados pueden incluirlos.
- Una compra puede asignarse a proyecto o campaña (o ser general). Sólo al confirmar un pago completo se crea el egreso correspondiente en `gastos_proyecto`, dentro de la misma transacción. Si se revierte el registro, se retira el egreso y se conserva bitácora. No registrar el mismo gasto a mano. No hay pago parcial de compras/nómina; para compromisos separados registra partidas distintas. Los cobros de clientes sí permiten parcialidades.
- Nómina administrativa: base + bonos − deducciones capturados; no calcula impuestos, cuotas, prestaciones ni CFDI. El salario mensual del expediente es referencia, no egreso automático. Los costos de horas por proyecto son imputaciones; no se suman al flujo de efectivo.
- Marketing registra atribución manual de un prospecto a una campaña; ventas = cotizaciones aceptadas relacionadas, no utilidad ni cobros. No publica anuncios ni se conecta a redes sociales.
- En la ficha de un proyecto, **Simular actividades del menú** agrega 20 tareas identificadas como simulación: alta y validación del cliente, cotización y aprobación, presupuesto, hitos y registro de pagos reales, catálogo, conteo físico de insumos, existencias y mínimos, platillos agotados, promociones, publicación, QR y entrega. Se pueden agregar a un proyecto existente incluso si ya tiene otras tareas, pero no duplicar la simulación; cuentan para su avance ponderado. Son actividades pendientes, no crean registros comerciales ni financieros ni inventan existencias. El inventario se captura en el panel administrativo del menú, no en BASE NOVA.
- **Automatizar proyecto del menú** crea de una vez 20 tareas y el escenario aislado en la pestaña Escenario simulado. Incluye ficha de cliente, cotización, pagos hipotéticos e inventario de ejemplo. Después aparecen paneles marcados como simulación en Clientes, Cotizaciones y Pagos, y la vista **Inventario de menú** bajo Abastecimiento. Es idempotente: repetirlo no duplica el escenario ni las tareas. Los datos se guardan únicamente en `simulaciones_proyecto`, no alteran los módulos reales ni afectan reportes. Los pagos se marcan no recibidos; las existencias son ficticias y deben reemplazarse con conteo físico. Si existe una cotización ligada al proyecto, se usa solo como referencia; de otro modo se muestra un importe ilustrativo de MXN 15,000. La tabla se crea al primer uso cuando la conexión tiene permisos DDL; `migracion_v5.sql` permite preaprovisionarla.
- Los servicios son intangibles: no se añadió un almacén de productos físicos. Los recursos digitales conservan su control de renovación. Los proveedores de recursos existentes siguen como texto libre; la compra se vincula al directorio.
- Se mantienen las restricciones del ERP anterior: sin facturación fiscal SAT, sin pasarelas bancarias, documentos por enlace y sin envío de correo automático.

## Documentación y verificación

Consulta los manuales de usuario y técnico entregados por separado. Se verificó sintaxis de JavaScript y se recorrieron las siete nuevas vistas y el formulario de pago en Chromium con respuestas de API simuladas fuera del software entregado. La instalación de dependencias no pudo realizarse sin acceso a npm; no se ejecutó la migración en PostgreSQL real ni se verificó la API contra Supabase/Vercel. Antes de producción realiza las pruebas de aceptación del manual técnico. No se incluyen credenciales privadas.
