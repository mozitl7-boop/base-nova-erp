const express = require('express');
const { query } = require('../db');
const router = express.Router();
const {hoy}=require('../gestion');
const diaMas=n=>{const d=new Date(hoy()+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};

router.get('/', async (req, res) => {
  try {
    const [clientes, prospectos, cotizacionesPendientes, proyectosActivos, tareasPendientes, solicitudesSoporte,
           totalCotizado, totalPagado, ingresosDelPeriodo, renovaciones, actividad] = await Promise.all([
      query(`SELECT COUNT(*) c FROM clientes WHERE estado = 'activo'`),
      query(`SELECT COUNT(*) c FROM prospectos WHERE estado NOT IN ('cliente','descartado')`),
      query(`SELECT COUNT(*) c FROM cotizaciones WHERE estado IN ('borrador','enviada')`),
      query(`SELECT COUNT(*) c FROM proyectos WHERE estado NOT IN ('entregado','cancelado')`),
      query(`SELECT COUNT(*) c FROM tareas WHERE estado != 'completada'`),
      query(`SELECT COUNT(*) c FROM solicitudes_soporte WHERE estado IN ('abierta','en_proceso')`),
      query(`SELECT COALESCE(SUM(CASE WHEN cot.total>COALESCE(pg.pagado,0) THEN cot.total-COALESCE(pg.pagado,0) ELSE 0 END),0) t FROM proyectos p JOIN cotizaciones cot ON cot.id=p.cotizacion_id LEFT JOIN (SELECT proyecto_id,SUM(monto) AS pagado FROM pagos GROUP BY proyecto_id) pg ON pg.proyecto_id=p.id WHERE p.estado<>'cancelado'`),
      query(`SELECT COALESCE(SUM(monto),0) t FROM pagos`),
      query('SELECT COALESCE(SUM(monto),0) t FROM pagos WHERE fecha_pago >= $1 AND fecha_pago <= $2',[hoy().slice(0,7)+'-01',hoy()]),
      query(`SELECT * FROM recursos_digitales
        WHERE fecha_renovacion IS NOT NULL AND fecha_renovacion <= $1
        ORDER BY fecha_renovacion LIMIT 10`,[diaMas(30)]),
      query(`
        SELECT 'prospecto' as tipo, nombre_negocio as titulo, creado_en as fecha FROM prospectos
        UNION ALL
        SELECT 'cliente', nombre_negocio, creado_en FROM clientes
        UNION ALL
        SELECT 'cotizacion', 'Cotización #' || id, creado_en FROM cotizaciones
        UNION ALL
        SELECT 'proyecto', 'Proyecto #' || id, creado_en FROM proyectos
        UNION ALL
        SELECT 'soporte', 'Soporte: ' || substr(problema_solicitud,1,40), creado_en FROM solicitudes_soporte
        ORDER BY fecha DESC LIMIT 12
      `),
    ]);

    const pagosPendientes = Number(totalCotizado.rows[0].t);

    res.json({
      clientes: Number(clientes.rows[0].c),
      prospectos: Number(prospectos.rows[0].c),
      cotizaciones_pendientes: Number(cotizacionesPendientes.rows[0].c),
      proyectos_activos: Number(proyectosActivos.rows[0].c),
      tareas_pendientes: Number(tareasPendientes.rows[0].c),
      solicitudes_soporte: Number(solicitudesSoporte.rows[0].c),
      pagos_pendientes: pagosPendientes,
      ingresos_del_periodo: Number(ingresosDelPeriodo.rows[0].t),
      proximas_renovaciones: renovaciones.rows,
      actividad_reciente: actividad.rows
    });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;
