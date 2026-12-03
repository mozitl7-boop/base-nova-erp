const express = require('express');
const { query } = require('../db');
const router = express.Router();

router.get('/', async (req, res) => {
  try {
    const { estado } = req.query;
    let sql = `SELECT s.*, c.nombre_negocio as cliente_nombre, u.nombre as responsable_nombre
               FROM solicitudes_soporte s
               JOIN clientes c ON c.id = s.cliente_id
               LEFT JOIN usuarios u ON u.id = s.responsable_id`;
    const params = [];
    if (estado) { sql += ' WHERE s.estado = $1'; params.push(estado); }
    sql += ' ORDER BY s.fecha DESC';
    const { rows } = await query(sql, params);
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/', async (req, res) => {
  try {
    const b = req.body;
    if (!b.cliente_id || !b.problema_solicitud) {
      return res.status(400).json({ error: 'cliente_id y problema_solicitud son obligatorios' });
    }
    if(b.proyecto_id && !(await query('SELECT id FROM proyectos WHERE id=$1 AND cliente_id=$2',[b.proyecto_id,b.cliente_id])).rows.length) return res.status(400).json({error:'El proyecto no corresponde al cliente'});
    const { rows } = await query(`INSERT INTO solicitudes_soporte
      (cliente_id, proyecto_id, problema_solicitud, fecha, prioridad, responsable_id, estado)
      VALUES ($1,$2,$3,$4,$5,$6,'abierta') RETURNING *`,
      [b.cliente_id, b.proyecto_id || null, b.problema_solicitud,
       b.fecha || new Date().toISOString().slice(0, 10), b.prioridad || 'media', b.responsable_id || null]);
    res.status(201).json(rows[0]);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.put('/:id', async (req, res) => {
  try {
    const { rows: existRows } = await query('SELECT * FROM solicitudes_soporte WHERE id = $1', [req.params.id]);
    const existente = existRows[0];
    if (!existente) return res.status(404).json({ error: 'Solicitud no encontrada' });
    const m = { ...existente, ...req.body };
    if(['resuelta','cerrada'].includes(m.estado) && !m.solucion_aplicada?.trim()) return res.status(400).json({error:'Registra la solución aplicada antes de cerrar'});
    if(m.tiempo_atencion_minutos!=null && (!Number.isInteger(Number(m.tiempo_atencion_minutos)) || Number(m.tiempo_atencion_minutos)<0))return res.status(400).json({error:'Tiempo de atención inválido'});
    const { rows } = await query(`UPDATE solicitudes_soporte SET problema_solicitud=$1, prioridad=$2,
      responsable_id=$3, estado=$4, solucion_aplicada=$5, tiempo_atencion_minutos=$6 WHERE id=$7 RETURNING *`,
      [m.problema_solicitud, m.prioridad, m.responsable_id || null, m.estado, m.solucion_aplicada, m.tiempo_atencion_minutos || null, req.params.id]);
    res.json(rows[0]);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;
