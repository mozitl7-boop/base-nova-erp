const express = require('express');
const { query } = require('../db');
const router = express.Router();
const {hoy,numero}=require('../gestion');

function conEstadoRenovacion(r) {
  if (!r.fecha_renovacion) return { ...r, estado_renovacion: 'sin_fecha' };
  const dias = Math.round((new Date(String(r.fecha_renovacion).slice(0,10)+'T12:00:00Z') - new Date(hoy()+'T12:00:00Z')) / 86400000);
  let estado_renovacion = 'activo';
  if (dias < 0) estado_renovacion = 'vencido';
  else if (dias <= 30) estado_renovacion = 'por_vencer';
  return { ...r, dias_para_renovar: dias, estado_renovacion };
}

router.get('/', async (req, res) => {
  try {
    const { rows } = await query(`SELECT r.*, c.nombre_negocio as cliente_nombre FROM recursos_digitales r
      LEFT JOIN clientes c ON c.id = r.cliente_id ORDER BY r.fecha_renovacion`);
    res.json(rows.map(conEstadoRenovacion));
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/', async (req, res) => {
  try {
    const b = req.body;
    const { rows } = await query(`INSERT INTO recursos_digitales
      (proyecto_id, cliente_id, tipo, nombre, proveedor, fecha_renovacion, costo, periodicidad, notas)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      [b.proyecto_id || null, b.cliente_id || null, b.tipo, b.nombre, b.proveedor || null,
       b.fecha_renovacion || null, numero(b.costo??0,'Costo'), b.periodicidad || 'anual', b.notas || null]);
    res.status(201).json(rows[0]);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.put('/:id', async (req, res) => {
  try {
    const { rows: existRows } = await query('SELECT * FROM recursos_digitales WHERE id = $1', [req.params.id]);
    const existente = existRows[0];
    if (!existente) return res.status(404).json({ error: 'Recurso no encontrado' });
    const m = { ...existente, ...req.body };
    const { rows } = await query(`UPDATE recursos_digitales SET proyecto_id=$1, cliente_id=$2, tipo=$3,
      nombre=$4, proveedor=$5, fecha_renovacion=$6, costo=$7, periodicidad=$8, notas=$9 WHERE id=$10 RETURNING *`,
      [m.proyecto_id || null, m.cliente_id || null, m.tipo, m.nombre, m.proveedor, m.fecha_renovacion||null, numero(m.costo??0,'Costo'), m.periodicidad, m.notas, req.params.id]);
    res.json(rows[0]);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.delete('/:id', async (req, res) => {
  try {
    await query('DELETE FROM recursos_digitales WHERE id = $1', [req.params.id]);
    res.status(204).end();
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;
