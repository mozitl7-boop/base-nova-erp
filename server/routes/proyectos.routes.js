const express = require('express');
const { query, withTransaction } = require('../db');
const { dinero, numero, texto, opcional, fechaValida, sumarDias, diasEntre, id, enlace, avance, ruta, noEncontrado } = require('../gestion');
const { crearProyecto, bloquear, sincronizarEstado, totalPagado } = require('../proyectos');
const router = express.Router();

const SELECT = `SELECT p.*, c.nombre_negocio AS cliente_nombre, c.nombre_responsable AS contacto, c.telefono, u.nombre AS responsable_nombre,
  (SELECT COALESCE(SUM(monto),0) FROM pagos WHERE proyecto_id=p.id) AS pagado
  FROM proyectos p JOIN clientes c ON c.id=p.cliente_id LEFT JOIN usuarios u ON u.id=p.responsable_id`;

const completar = (p, tareas) => ({
  ...p,
  nombre: p.nombre || p.cliente_nombre,
  precio: Number(p.precio),
  pagado: Number(p.pagado),
  saldo: p.estado === 'cancelado' ? 0 : Math.max(0, dinero(Number(p.precio) - Number(p.pagado))),
  avance: avance(tareas),
  tareas,
});

router.get('/', ruta(async (req, res) => {
  const [proyectos, tareas] = await Promise.all([
    query(`${SELECT} ORDER BY p.fecha_inicio DESC NULLS LAST, p.id DESC`),
    query('SELECT * FROM tareas WHERE proyecto_id IS NOT NULL ORDER BY fecha_limite NULLS LAST, id'),
  ]);
  res.json(proyectos.rows.map(p => completar(p, tareas.rows.filter(t => t.proyecto_id === p.id))));
}));

router.get('/:id', ruta(async (req, res) => {
  const k = id(req.params.id, true);
  const p = (await query(`${SELECT} WHERE p.id=$1`, [k])).rows[0];
  if (!p) throw noEncontrado('Proyecto no encontrado');
  const [tareas, pagos, enlaces] = await Promise.all([
    query('SELECT * FROM tareas WHERE proyecto_id=$1 ORDER BY fecha_limite NULLS LAST, id', [k]),
    query('SELECT * FROM pagos WHERE proyecto_id=$1 ORDER BY fecha_pago DESC, id DESC', [k]),
    query('SELECT * FROM archivos_proyecto WHERE proyecto_id=$1 ORDER BY id', [k]),
  ]);
  res.json({ ...completar(p, tareas.rows), pagos: pagos.rows, enlaces: enlaces.rows });
}));

router.post('/', ruta(async (req, res) => {
  res.status(201).json(await withTransaction(c => crearProyecto(c, req.body || {}, req.usuario.id)));
}));

// Cambiar la fecha de inicio recorre la entrega y las tareas no terminadas.
router.put('/:id', ruta(async (req, res) => {
  const k = id(req.params.id, true);
  const b = req.body || {};
  if (b.cancelado !== undefined && req.usuario.rol !== 'Admin') return res.status(403).json({ error: 'Solo Admin puede cancelar o reactivar' });
  await withTransaction(async c => {
    const p = await bloquear(c, k);
    const m = { ...p, ...b };
    const inicio = fechaValida(m.fecha_inicio);
    const precio = numero(m.precio, 'Precio', 0);
    if (b.precio !== undefined && precio !== Number(p.precio) && precio < await totalPagado(c, k)) throw new Error('El precio no puede ser menor que lo ya cobrado');
    let entrega = fechaValida(m.fecha_entrega_estimada);
    if (p.fecha_inicio && inicio && inicio !== p.fecha_inicio) {
      const dias = diasEntre(p.fecha_inicio, inicio);
      await c.query("UPDATE tareas SET fecha_limite=fecha_limite+$1::int WHERE proyecto_id=$2 AND estado<>'completada'", [dias, k]);
      if (entrega && entrega === p.fecha_entrega_estimada) entrega = sumarDias(entrega, dias);
    }
    if (inicio && entrega && entrega < inicio) throw new Error('La entrega no puede ser anterior al inicio');
    let estado = p.estado;
    if (b.cancelado === true) estado = 'cancelado';
    if (b.cancelado === false && p.estado === 'cancelado') estado = 'planeacion';
    await c.query('UPDATE proyectos SET nombre=$1,precio=$2,fecha_inicio=$3,fecha_entrega_estimada=$4,responsable_id=$5,notas=$6,estado=$7 WHERE id=$8',
      [opcional(m.nombre, 'Nombre', 200), precio, inicio, entrega, id(m.responsable_id), opcional(m.notas, 'Notas'), estado, k]);
    if (b.cancelado !== undefined) await sincronizarEstado(c, { ...p, estado });
  });
  res.json({ ok: true });
}));

router.post('/:id/enlaces', ruta(async (req, res) => {
  const k = id(req.params.id, true);
  const r = await withTransaction(async c => {
    await bloquear(c, k);
    return (await c.query('INSERT INTO archivos_proyecto(proyecto_id,nombre_archivo,url_o_ruta,subido_por) VALUES ($1,$2,$3,$4) RETURNING *',
      [k, texto(req.body.nombre, 'Nombre', 200), enlace(req.body.url), req.usuario.id])).rows[0];
  });
  res.status(201).json(r);
}));

router.delete('/:id/enlaces/:enlaceId', ruta(async (req, res) => {
  await query('DELETE FROM archivos_proyecto WHERE id=$1 AND proyecto_id=$2', [id(req.params.enlaceId, true), id(req.params.id, true)]);
  res.status(204).end();
}));

module.exports = router;
