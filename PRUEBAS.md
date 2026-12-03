# Pruebas de aceptación (realizar en una base de ensayo)

- [ ] Migración v4 aplicada después de v3, sin pérdida de usuarios o proyectos.
- [ ] Admin inicia sesión localmente y en Vercel. Equipo no puede acceder a expedientes, nómina, compras, vacantes ni flujo, tampoco mediante API directa.
- [ ] Crear proveedor, campaña y prospecto; vincular el prospecto en Marketing. Convertirlo mediante una cotización aceptada; verificar conversiones y ventas atribuidas.
- [ ] Crear compra de $500 ligada a proyecto o campaña. Verificar saldo pendiente; al pagar, verificar un único gasto de $500. Reintentar pago: debe rechazarse. Revertir registro: debe retirarse el gasto y regresar a pendiente.
- [ ] Crear expediente laboral. Registrar nómina de $3,000 + $200 - $100; neto $3,100. Intentar periodo solapado: debe rechazarse. Pagar: flujo refleja $3,100 de salida; Equipo no ve detalle en listado de gastos. Revertir registro.
- [ ] Crear vacante con motivo, análisis, descripción y perfil. Cambiar estado y verificar indicadores.
- [ ] Comparar flujo con cobros y egresos registrados; exportar CSV. Verificar que horas imputadas no se sumen como efectivo.
- [ ] Revisar tareas, entregables, avance, pagos parciales, recursos y soporte de la versión anterior.

Comprobaciones realizadas durante la preparación: `node --check` de todo el JavaScript; recorrido de siete vistas nuevas y envío del formulario de pago con API simulada en Chromium. No se pudo instalar dependencias por falta de acceso a npm ni probar PostgreSQL/Vercel reales.
