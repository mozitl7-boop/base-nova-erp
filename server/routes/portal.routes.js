const express = require('express');
const { query } = require('../db');

const router = express.Router();

router.get('/', async (req, res, next) => {
  try {
    const [proyectos, servicios] = await Promise.all([
      query(`SELECT c.nombre_negocio AS cliente, COALESCE(p.nombre, c.nombre_negocio) AS proyecto, p.precio
        FROM proyectos p JOIN clientes c ON c.id=p.cliente_id
        WHERE p.estado = 'entregado'
        ORDER BY p.id DESC`),
      query(`SELECT nombre AS servicio, precio_base AS precio
        FROM servicios WHERE estado='activo' ORDER BY lower(nombre)`),
    ]);
    res.set('Cache-Control', 'no-store');
    res.json({
      proyectos: proyectos.rows.map(p => ({ ...p, precio: Number(p.precio) })),
      servicios: servicios.rows.map(s => ({ ...s, precio: Number(s.precio) })),
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;