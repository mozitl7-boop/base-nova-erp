const express = require('express');
const { withTransaction } = require('../db');
const { texto, opcional, opcion, fechaValida, id, ruta, noEncontrado } = require('../gestion');
const { bloquear, sincronizarEstado } = require('../proyectos');
const router = express.Router();
const ESTADOS = ['pendiente', 'en_proceso', 'completada'];

const campos = t => [texto(t.nombre, 'Tarea', 200), opcional(t.descripcion, 'Detalle'), fechaValida(t.fecha_limite), opcion(t.estado || 'pendiente', ESTADOS, 'Estado')];

router.post('/', ruta(async (req, res) => {
  const r = await withTransaction(async c => {
    const p = await bloquear(c, id(req.body.proyecto_id, true));
    if (p.estado === 'cancelado') throw new Error('Proyecto cancelado');
    const v = campos(req.body);
    const t = (await c.query(`INSERT INTO tareas(nombre,descripcion,fecha_limite,estado,proyecto_id,responsable_id,completado_en)
      VALUES ($1,$2,$3,$4,$5,$6,CASE WHEN $4::text='completada' THEN now() END) RETURNING *`, [...v, p.id, p.responsable_id])).rows[0];
    return { ...t, estado_proyecto: await sincronizarEstado(c, p) };
  });
  res.status(201).json(r);
}));

// Bloquea el proyecto de la tarea, aplica el cambio y recalcula el estado del proyecto.
function conTarea(tareaId, accion) {
  return withTransaction(async c => {
    const previa = (await c.query('SELECT proyecto_id FROM tareas WHERE id=$1', [tareaId])).rows[0];
    if (!previa) throw noEncontrado('Tarea no encontrada');
    const p = previa.proyecto_id ? await bloquear(c, previa.proyecto_id) : null;
    if (p?.estado === 'cancelado') throw new Error('Proyecto cancelado');
    const actual = (await c.query('SELECT * FROM tareas WHERE id=$1 FOR UPDATE', [tareaId])).rows[0];
    if (!actual) throw noEncontrado('Tarea no encontrada');
    const r = await accion(c, actual);
    return { ...r, estado_proyecto: p ? await sincronizarEstado(c, p) : null };
  });
}

router.put('/:id', ruta(async (req, res) => {
  const k = id(req.params.id, true);
  res.json(await conTarea(k, async (c, t) => (await c.query(`UPDATE tareas SET nombre=$1,descripcion=$2,fecha_limite=$3,estado=$4,
    completado_en=CASE WHEN $4::text='completada' THEN COALESCE(completado_en,now()) END WHERE id=$5 RETURNING *`,
    [...campos({ ...t, ...req.body }), k])).rows[0]));
}));

router.delete('/:id', ruta(async (req, res) => {
  const k = id(req.params.id, true);
  await conTarea(k, async c => { await c.query('DELETE FROM tareas WHERE id=$1', [k]); return {}; });
  res.status(204).end();
}));

module.exports = router;
