// QR del sitio de la barbería. No usa base de datos ni sesión: funciona en un despliegue solo de sitio.
module.exports = async (req, res) => {
  try {
    const host = String(req.headers['x-forwarded-host'] || req.headers.host || '');
    if (!/^[a-z0-9.-]+(:\d+)?$/i.test(host)) return res.status(400).json({ error: 'Dominio no válido' });
    const protocolo = /^(localhost|127\.)/.test(host) ? 'http' : 'https';
    const svg = await require('qrcode').toString(`${protocolo}://${host}/`, { type: 'svg', margin: 2 });
    res.setHeader('Content-Type', 'image/svg+xml');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.end(svg);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'No se pudo generar el código QR' });
  }
};
