const express = require('express');
const { query } = require('../db');
const router = express.Router();
const {texto}=require('../gestion');

router.get('/', async (req, res) => {
  try {
    const { estado } = req.query;
    let sql = `SELECT p.*, u.nombre as responsable_nombre
               FROM prospectos p LEFT JOIN usuarios u ON u.id = p.responsable_id`;
    const params = [];
    if (estado) { sql += ' WHERE p.estado = $1'; params.push(estado); }
    sql += ' ORDER BY p.creado_en DESC';
    const { rows } = await query(sql, params);
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.get('/:id', async (req, res) => {
  try {
    const { rows } = await query('SELECT * FROM prospectos WHERE id = $1', [req.params.id]);
    const prospecto = rows[0];
    if (!prospecto) return res.status(404).json({ error: 'Prospecto no encontrado' });
    const cot = await query('SELECT * FROM cotizaciones WHERE prospecto_id = $1 ORDER BY fecha DESC', [req.params.id]);
    res.json({ ...prospecto, cotizaciones: cot.rows });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/', async (req, res) => {
  try {
    const b = req.body;
    if(b.estado==='cliente')return res.status(400).json({error:'Convierte el prospecto mediante una cotización aceptada'});
    if(typeof b.nombre_negocio!=='string'||!b.nombre_negocio.trim())return res.status(400).json({error:'Nombre de negocio obligatorio'});
    const { rows } = await query(`INSERT INTO prospectos
      (nombre_negocio, nombre_contacto, telefono, correo, tipo_negocio, necesidad_detectada,
       servicio_interes_id, estado, fecha_ultimo_contacto, proximo_seguimiento, notas, responsable_id)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
      [b.nombre_negocio, b.nombre_contacto || null, b.telefono || null, b.correo || null, b.tipo_negocio || null,
       b.necesidad_detectada || null, b.servicio_interes_id || null, b.estado || 'nuevo',
       b.fecha_ultimo_contacto || null, b.proximo_seguimiento || null, b.notas || null,
       b.responsable_id || req.usuario.id]);
    res.status(201).json(rows[0]);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.put('/:id', async (req, res) => {
  try {
    const { rows: existRows } = await query('SELECT * FROM prospectos WHERE id = $1', [req.params.id]);
    const existente = existRows[0];
    if (!existente) return res.status(404).json({ error: 'Prospecto no encontrado' });
    if (existente.estado === 'cliente') {
      return res.status(400).json({ error: 'Este prospecto ya se convirtió en cliente y no debe editarse aquí' });
    }
    const m = { ...existente, ...req.body };
    if(m.estado==='cliente')return res.status(400).json({error:'Convierte el prospecto mediante una cotización aceptada'});
    for(const campo of ['servicio_interes_id','fecha_ultimo_contacto','proximo_seguimiento','responsable_id']) if(m[campo]==='')m[campo]=null;
    const { rows } = await query(`UPDATE prospectos SET
      nombre_negocio=$1, nombre_contacto=$2, telefono=$3, correo=$4, tipo_negocio=$5,
      necesidad_detectada=$6, servicio_interes_id=$7, estado=$8, fecha_ultimo_contacto=$9,
      proximo_seguimiento=$10, notas=$11, responsable_id=$12
      WHERE id=$13 RETURNING *`,
      [m.nombre_negocio, m.nombre_contacto, m.telefono, m.correo, m.tipo_negocio, m.necesidad_detectada,
       m.servicio_interes_id, m.estado, m.fecha_ultimo_contacto, m.proximo_seguimiento, m.notas,
       m.responsable_id, req.params.id]);
    res.json(rows[0]);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.delete('/:id', async (req, res) => {
  try {
    await query('DELETE FROM prospectos WHERE id = $1', [req.params.id]);
    res.status(204).end();
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;
