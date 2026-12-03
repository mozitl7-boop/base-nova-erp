const express = require('express');
const { query } = require('../db');
const router = express.Router();

router.get('/', async (req, res) => {
  try {
    const { estado } = req.query;
    let sql = 'SELECT * FROM clientes';
    const params = [];
    if (estado) { sql += ' WHERE estado = $1'; params.push(estado); }
    sql += ' ORDER BY creado_en DESC';
    const { rows } = await query(sql, params);
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.get('/:id', async (req, res) => {
  try {
    const { rows } = await query('SELECT * FROM clientes WHERE id = $1', [req.params.id]);
    const cliente = rows[0];
    if (!cliente) return res.status(404).json({ error: 'Cliente no encontrado' });

    const [cotizaciones, proyectos, soporte, recursos] = await Promise.all([
      query('SELECT * FROM cotizaciones WHERE cliente_id = $1 ORDER BY fecha DESC', [req.params.id]),
      query('SELECT * FROM proyectos WHERE cliente_id = $1 ORDER BY creado_en DESC', [req.params.id]),
      query('SELECT * FROM solicitudes_soporte WHERE cliente_id = $1 ORDER BY fecha DESC', [req.params.id]),
      query('SELECT * FROM recursos_digitales WHERE cliente_id = $1', [req.params.id]),
    ]);

    res.json({ ...cliente, cotizaciones: cotizaciones.rows, proyectos: proyectos.rows, soporte: soporte.rows, recursos: recursos.rows });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/', async (req, res) => {
  try {
    const b = req.body;
    const { rows } = await query(`INSERT INTO clientes
      (nombre_negocio, nombre_responsable, telefono, correo, direccion, tipo_negocio, estado)
      VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [b.nombre_negocio, b.nombre_responsable || null, b.telefono || null, b.correo || null,
       b.direccion || null, b.tipo_negocio || null, b.estado || 'activo']);
    res.status(201).json(rows[0]);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.put('/:id', async (req, res) => {
  try {
    const { rows: existRows } = await query('SELECT * FROM clientes WHERE id = $1', [req.params.id]);
    const existente = existRows[0];
    if (!existente) return res.status(404).json({ error: 'Cliente no encontrado' });
    const m = { ...existente, ...req.body };
    const { rows } = await query(`UPDATE clientes SET
      nombre_negocio=$1, nombre_responsable=$2, telefono=$3, correo=$4, direccion=$5, tipo_negocio=$6, estado=$7
      WHERE id=$8 RETURNING *`,
      [m.nombre_negocio, m.nombre_responsable, m.telefono, m.correo, m.direccion, m.tipo_negocio, m.estado, req.params.id]);
    res.json(rows[0]);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.delete('/:id', async (req, res) => {
  try {
    await query('DELETE FROM clientes WHERE id = $1', [req.params.id]);
    res.status(204).end();
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;
