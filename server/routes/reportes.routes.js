const express = require('express');
const { query } = require('../db');
const router = express.Router();

router.get('/servicios-mas-contratados', async (req, res) => {
  try {
    const { rows } = await query(`
      SELECT s.nombre, COUNT(ps.id) as veces_contratado, SUM(ps.precio * ps.cantidad) as ingresos
      FROM proyecto_servicios ps JOIN servicios s ON s.id = ps.servicio_id
      GROUP BY s.id, s.nombre ORDER BY veces_contratado DESC
    `);
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.get('/ingresos-por-mes', async (req, res) => {
  try {
    const { rows } = await query(`
      SELECT to_char(fecha_pago, 'YYYY-MM') as mes, SUM(monto) as total
      FROM pagos GROUP BY mes ORDER BY mes DESC LIMIT 12
    `);
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.get('/cotizaciones-por-estado', async (req, res) => {
  try {
    const { rows } = await query(`SELECT estado, COUNT(*) as cantidad, SUM(total) as monto FROM cotizaciones GROUP BY estado`);
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.get('/pagos-pendientes-por-cliente', async (req, res) => {
  try {
    const { rows } = await query(`
      SELECT cl.nombre_negocio, pr.id as proyecto_id, cot.total as monto_total,
             COALESCE((SELECT SUM(monto) FROM pagos WHERE proyecto_id = pr.id), 0) as pagado,
             cot.total - COALESCE((SELECT SUM(monto) FROM pagos WHERE proyecto_id = pr.id), 0) as saldo
      FROM proyectos pr
      JOIN clientes cl ON cl.id = pr.cliente_id
      JOIN cotizaciones cot ON cot.id = pr.cotizacion_id
      WHERE pr.estado <> 'cancelado' AND cot.total - COALESCE((SELECT SUM(monto) FROM pagos WHERE proyecto_id = pr.id), 0) > 0
      ORDER BY saldo DESC
    `);
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.get('/soporte-resumen', async (req, res) => {
  try {
    const { rows } = await query(`SELECT estado, COUNT(*) as cantidad, AVG(tiempo_atencion_minutos) as tiempo_promedio_min
      FROM solicitudes_soporte GROUP BY estado`);
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;
