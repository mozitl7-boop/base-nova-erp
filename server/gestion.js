// Reglas de negocio compartidas, sin dependencias de interfaz.
const dinero = n => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
const numero = (v, nombre, min = 0, max = 99999999) => {
  if (v === '' || v == null || !Number.isFinite(Number(v)) || Number(v) < min || Number(v) > max) throw new Error(`${nombre}: valor inválido`);
  return dinero(v);
};
const texto = (v, nombre, max = 5000) => {
  if (typeof v !== 'string' || !v.trim() || v.trim().length > max) throw new Error(`${nombre}: campo obligatorio (máximo ${max} caracteres)`);
  return v.trim();
};
const opcional = (v, nombre, max = 5000) => (v == null || String(v).trim() === '' ? null : texto(v, nombre, max));
const opcion = (v, opciones, nombre) => { if (!opciones.includes(v)) throw new Error(`${nombre}: opción inválida`); return v; };
const hoy = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mexico_City', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const fechaValida = (v, requerida = false) => {
  if (!v && !requerida) return null;
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v) || isNaN(Date.parse(v)) || new Date(v).toISOString().slice(0, 10) !== v) throw new Error('Fecha inválida');
  return v;
};
const sumarDias = (fecha, dias) => {
  const d = new Date(fecha + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
};
const diasEntre = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
const id = (v, requerido = false) => {
  if (!v && !requerido) return null;
  const n = Number(v);
  if (!Number.isSafeInteger(n) || n <= 0) throw new Error('Referencia inválida');
  return n;
};
// Acepta enlaces http/https o rutas internas del propio sitio (por ejemplo /barberia/).
const enlace = v => {
  const s = texto(v, 'Enlace', 1000);
  if (/^\/(?![/\\])[\w\-./#?=&%]*$/.test(s)) return s;
  let u;
  try { u = new URL(s); } catch { throw new Error('Enlace inválido'); }
  if (!['http:', 'https:'].includes(u.protocol)) throw new Error('Utiliza un enlace http/https');
  return u.href;
};
// Plan de tareas escrito en líneas: "día | tarea | detalle opcional" (día 0 = inicio).
function parseTareas(textoPlan, dias) {
  const salida = [];
  for (const linea of String(textoPlan || '').split('\n').map(l => l.trim()).filter(Boolean)) {
    const [d, nombre, ...resto] = linea.split('|').map(x => x.trim());
    if (!/^\d{1,3}$/.test(d) || !nombre) throw new Error(`Tarea mal escrita: "${linea.slice(0, 60)}". Usa: día | tarea | detalle`);
    if (Number(d) > dias - 1) throw new Error(`La tarea "${nombre.slice(0, 40)}" cae en el día ${d}, pero el servicio dura ${dias} días (usa del día 0 al ${dias - 1})`);
    if (nombre.length > 200) throw new Error('El nombre de una tarea es demasiado largo');
    salida.push([Number(d), nombre, resto.join(' | ')]);
  }
  if (salida.length > 60) throw new Error('Máximo 60 tareas por servicio');
  return salida;
}
// Avance ponderado: pendiente 0 %, en proceso 50 %, completada 100 %.
function avance(tareas) {
  const total = tareas.reduce((a, t) => a + Number(t.peso), 0);
  if (!total) return 0;
  const hecho = tareas.reduce((a, t) => a + Number(t.peso) * (t.estado === 'completada' ? 1 : t.estado === 'en_proceso' ? 0.5 : 0), 0);
  return Math.round((hecho / total) * 100);
}
// El estado del proyecto se deduce de sus tareas. "cancelado" solo se cambia a mano.
function estadoSegunTareas(tareas, actual) {
  if (actual === 'cancelado') return actual;
  if (tareas.length && tareas.every(t => t.estado === 'completada')) return 'entregado';
  return tareas.some(t => t.estado !== 'pendiente') ? 'en_progreso' : 'planeacion';
}
// Envuelve una ruta: errores de validación -> 400; errores de base de datos -> mensaje genérico.
const ruta = fn => async (req, res) => {
  try { await fn(req, res); } catch (e) {
    if (e.code) console.error(e);
    res.status(e.status || (e.code ? 500 : 400)).json({ error: e.code ? 'No se pudo completar la operación. Revisa la base de datos.' : e.message });
  }
};
const noEncontrado = mensaje => Object.assign(new Error(mensaje), { status: 404 });

module.exports = { dinero, numero, texto, opcional, opcion, hoy, fechaValida, sumarDias, diasEntre, parseTareas, id, enlace, avance, estadoSegunTareas, ruta, noEncontrado };
