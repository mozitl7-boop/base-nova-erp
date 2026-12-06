const crypto = require('node:crypto');
const express = require('express');
const { query } = require('../db');

const router = express.Router();
const PORTAL_TOKEN = process.env.PORTAL_TOKEN || '';

function requiereTokenPortal(req, res, next) {
  if (Buffer.byteLength(PORTAL_TOKEN) < 32) {
    return res.status(503).json({ error: 'La consulta externa no está configurada.' });
  }

  const authorization = req.get('authorization') || '';
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
  const recibido = Buffer.from(token);
  const esperado = Buffer.from(PORTAL_TOKEN);
  if (recibido.length !== esperado.length || !crypto.timingSafeEqual(recibido, esperado)) {
    return res.status(401).json({ error: 'Token de consulta inválido.' });
  }
  next();
}

router.get('/', requiereTokenPortal, async (req, res, next) => {
  try {
    const [proyectos, servicios] = await Promise.all([
      query(`SELECT c.nombre_negocio AS cliente, p.nombre AS proyecto, p.estado, p.precio
        FROM proyectos p JOIN clientes c ON c.id=p.cliente_id
        WHERE p.estado <> 'cancelado'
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