// Finanzas sencillas: cobros de proyectos y gastos.
const express = require('express');
const { withTransaction, query } = require('../db');
const { requiereRol } = require('../auth');
const { dinero, numero, texto, opcional, opcion, fechaValida, hoy, id, ruta, noEncontrado } = require('../gestion');
const { bloquear, totalPagado } = require('../proyectos');
const router = express.Router();
const CATEGORIAS = ['hosting', 'licencias', 'servicios_externos', 'transporte', 'nomina', 'otros'];

const fechaReal = v => {
  const f = fechaValida(v) || hoy();
  if (f > hoy()) throw new Error('Registra únicamente movimientos ya realizados');
  return f;
};

router.get('/', ruta(async (req, res) => {
  const [pagos, gastos] = await Promise.all([
    query(`SELECT pg.*, COALESCE(p.nombre,c.nombre_negocio) AS proyecto FROM pagos pg JOIN proyectos p ON p.id=pg.proyecto_id
      JOIN clientes c ON c.id=p.cliente_id ORDER BY pg.fecha_pago DESC, pg.id DESC`),
    query(`SELECT g.*, COALESCE(p.nombre,c.nombre_negocio) AS proyecto FROM gastos_proyecto g LEFT JOIN proyectos p ON p.id=g.proyecto_id
      LEFT JOIN clientes c ON c.id=p.cliente_id ORDER BY g.fecha DESC, g.id DESC`),
  ]);
  res.json({ pagos: pagos.rows, gastos: gastos.rows });
}));

router.post('/pagos', ruta(async (req, res) => {
  const b = req.body || {};
  const k = id(b.proyecto_id, true);
  const monto = numero(b.monto, 'Monto', 0.01);
  const fecha = fechaReal(b.fecha_pago);
  const r = await withTransaction(async c => {
    const p = await bloquear(c, k);
    if (p.estado === 'cancelado') throw new Error('Proyecto cancelado');
    if (dinero(await totalPagado(c, k) + monto) > Number(p.precio)) throw new Error('El pago excede el saldo pendiente');
    return (await c.query('INSERT INTO pagos(proyecto_id,monto,metodo_pago,fecha_pago,registrado_por) VALUES ($1,$2,$3,$4,$5) RETURNING *',
      [k, monto, opcional(b.metodo_pago, 'Método', 50), fecha, req.usuario.id])).rows[0];
  });
  res.status(201).json(r);
}));

router.post('/gastos', ruta(async (req, res) => {
  const b = req.body || {};
  const r = await query('INSERT INTO gastos_proyecto(proyecto_id,fecha,concepto,categoria,monto,creado_por) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *',
    [id(b.proyecto_id), fechaReal(b.fecha), texto(b.concepto, 'Concepto', 200), opcion(b.categoria || 'otros', CATEGORIAS, 'Categoría'), numero(b.monto, 'Monto', 0.01), req.usuario.id]);
  res.status(201).json(r.rows[0]);
}));

for (const [nombre, tabla] of [['pagos', 'pagos'], ['gastos', 'gastos_proyecto']]) {
  router.delete(`/${nombre}/:id`, requiereRol('Admin'), ruta(async (req, res) => {
    try {
      const r = await query(`DELETE FROM ${tabla} WHERE id=$1 RETURNING id`, [id(req.params.id, true)]);
      if (!r.rows.length) throw noEncontrado('Movimiento no encontrado');
    } catch (e) {
      if (e.code === '23503') throw new Error('Este gasto proviene de una compra o nómina anterior y se conserva como historial');
      throw e;
    }
    res.status(204).end();
  }));
}

module.exports = router;
