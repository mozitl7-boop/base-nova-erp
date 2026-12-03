const express = require('express');
const { query } = require('../db');
const router = express.Router();
const {numero,texto}=require('../gestion');

router.get('/', async (req, res) => {
  try {
    const { rows } = await query('SELECT * FROM servicios ORDER BY nombre');
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/', async (req, res) => {
  try {
    const b = req.body;
    const { rows } = await query(`INSERT INTO servicios (nombre, descripcion, precio_base, duracion_estimada, estado)
      VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [texto(b.nombre,'Nombre',200), b.descripcion || null, numero(b.precio_base??0,'Precio base'), b.duracion_estimada || null, b.estado || 'activo']);
    res.status(201).json(rows[0]);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.put('/:id', async (req, res) => {
  try {
    const { rows: existRows } = await query('SELECT * FROM servicios WHERE id = $1', [req.params.id]);
    const existente = existRows[0];
    if (!existente) return res.status(404).json({ error: 'Servicio no encontrado' });
    const m = { ...existente, ...req.body };
    const { rows } = await query(`UPDATE servicios SET nombre=$1, descripcion=$2, precio_base=$3,
      duracion_estimada=$4, estado=$5 WHERE id=$6 RETURNING *`,
      [texto(m.nombre,'Nombre',200), m.descripcion, numero(m.precio_base??0,'Precio base'), m.duracion_estimada, m.estado, req.params.id]);
    res.json(rows[0]);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.delete('/:id', async (req, res) => {
  try {
    await query('DELETE FROM servicios WHERE id = $1', [req.params.id]);
    res.status(204).end();
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;
