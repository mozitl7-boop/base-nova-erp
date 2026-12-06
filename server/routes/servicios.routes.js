// Catálogo de servicios y paquetes: cada elemento trae su precio, duración y plan de tareas.
const express = require('express');
const { query, withTransaction } = require('../db');
const { requiereRol } = require('../auth');
const { numero, texto, opcional, opcion, id, parseTareas, ruta, noEncontrado } = require('../gestion');
const { sembrarCatalogo } = require('../catalogo');
const router = express.Router();

let sembrado = null; // una vez por proceso; si falla, se reintenta en la siguiente petición
const asegurarCatalogo = () => (sembrado ||= withTransaction(sembrarCatalogo).catch(e => { sembrado = null; console.error('Catálogo base:', e.message); }));

const campos = (b, actual = {}) => {
  const m = { ...actual, ...b };
  const dias = numero(m.dias ?? 7, 'Días de trabajo', 1, 365);
  if (!Number.isInteger(dias)) throw new Error('Días de trabajo: usa un número entero');
  const tareas = typeof m.tareas === 'string' ? parseTareas(m.tareas, dias) : (Array.isArray(m.tareas) ? m.tareas : []);
  return [texto(m.nombre, 'Nombre', 200), opcional(m.descripcion, 'Descripción', 1000), numero(m.precio_base ?? 0, 'Precio'),
    dias === 1 ? '1 día' : `${dias} días`, dias, JSON.stringify(tareas), opcion(m.estado || 'activo', ['activo', 'inactivo'], 'Estado')];
};

router.get('/', ruta(async (req, res) => {
  await asegurarCatalogo();
  const { rows } = await query(`SELECT s.*, (SELECT COUNT(*)::int FROM proyecto_servicios WHERE servicio_id=s.id) AS contrataciones
    FROM servicios s ORDER BY (s.estado='activo') DESC, s.nombre`);
  res.json(rows.map(s => ({ ...s, precio_base: Number(s.precio_base), dias: s.dias || 7, tareas: s.tareas || [] })));
}));

router.post('/', ruta(async (req, res) => {
  const r = await query(`INSERT INTO servicios(nombre,descripcion,precio_base,duracion_estimada,dias,tareas,estado)
    VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7) RETURNING *`, campos(req.body || {}));
  res.status(201).json(r.rows[0]);
}));

router.put('/:id', ruta(async (req, res) => {
  const k = id(req.params.id, true);
  const actual = (await query('SELECT * FROM servicios WHERE id=$1', [k])).rows[0];
  if (!actual) throw noEncontrado('Servicio no encontrado');
  const r = await query(`UPDATE servicios SET nombre=$1,descripcion=$2,precio_base=$3,duracion_estimada=$4,dias=$5,tareas=$6::jsonb,estado=$7
    WHERE id=$8 RETURNING *`, [...campos(req.body || {}, actual), k]);
  res.json(r.rows[0]);
}));

router.delete('/:id', requiereRol('Admin'), ruta(async (req, res) => {
  try {
    const r = await query('DELETE FROM servicios WHERE id=$1 RETURNING id', [id(req.params.id, true)]);
    if (!r.rows.length) throw noEncontrado('Servicio no encontrado');
  } catch (e) {
    if (e.code === '23503') throw new Error('Este servicio ya se contrató en algún proyecto. Márcalo como inactivo para ocultarlo.');
    throw e;
  }
  res.status(204).end();
}));

module.exports = router;
