const express = require('express');
const { query } = require('../db');
const { texto, opcional, id, ruta, noEncontrado } = require('../gestion');
const router = express.Router();

router.get('/', ruta(async (req, res) => {
  const { rows } = await query(`SELECT c.*, (SELECT COUNT(*)::int FROM proyectos WHERE cliente_id=c.id) AS proyectos
    FROM clientes c ORDER BY c.nombre_negocio`);
  res.json(rows);
}));

router.put('/:id', ruta(async (req, res) => {
  const k = id(req.params.id, true);
  const actual = (await query('SELECT * FROM clientes WHERE id=$1', [k])).rows[0];
  if (!actual) throw noEncontrado('Cliente no encontrado');
  const m = { ...actual, ...req.body };
  await query('UPDATE clientes SET nombre_negocio=$1,nombre_responsable=$2,telefono=$3,correo=$4,direccion=$5 WHERE id=$6',
    [texto(m.nombre_negocio, 'Negocio', 200), opcional(m.nombre_responsable, 'Contacto', 200), opcional(m.telefono, 'Teléfono', 40),
      opcional(m.correo, 'Correo', 200), opcional(m.direccion, 'Dirección', 500), k]);
  res.json({ ok: true });
}));

module.exports = router;
