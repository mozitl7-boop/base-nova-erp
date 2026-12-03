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
const opcion = (v, opciones, nombre) => { if (!opciones.includes(v)) throw new Error(`${nombre}: opción inválida`); return v; };
const hoy = () => new Intl.DateTimeFormat('en-CA',{timeZone:'America/Mexico_City',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const fechaValida = (v, requerida = false) => {
  if (!v && !requerida) return null;
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v) || isNaN(Date.parse(v)) || new Date(v).toISOString().slice(0,10) !== v) throw new Error('Fecha inválida');
  return v;
};
const id = (v, requerido = false) => {
  if (!v && !requerido) return null;
  const n = Number(v); if (!Number.isSafeInteger(n) || n <= 0) throw new Error('Referencia inválida'); return n;
};
const url = v => { if (!v) return null; let u; try { u = new URL(v); } catch { throw new Error('Enlace inválido'); } if (!['http:','https:'].includes(u.protocol)) throw new Error('Utiliza un enlace http/https'); return u.href; };
const eje = v => { const n = numero(v, 'Nivel digital', 0, 4); if (!Number.isInteger(n)) throw new Error('Nivel digital debe ser entero'); return n; };
function avance(tareas) {
  const pesos = tareas.reduce((a,t)=>a + Number(t.peso),0);
  return pesos > 0 ? Math.max(0,Math.min(100,Math.round(tareas.reduce((a,t)=>a+Number(t.peso)*(t.estado==='completada'?1:t.estado==='en_proceso'?.5:0),0)/pesos*100))) : 0;
}
function recomendar(d) {
  const items = [['presencia','Sitio web, catálogo y canales de contacto'],['gestion','Sistema administrativo sencillo y digitalización de procesos'],['datos','Base de datos de clientes, productos o citas'],['seguridad','Respaldos, accesos y protección básica de información'],['capacitacion','Capacitación y acompañamiento al personal']];
  return items.sort((a,b)=>d[a[0]]-d[b[0]]).filter(([k])=>d[k]<3).map(([,t])=>t).join('; ') || 'Mantenimiento, integración y mejoras puntuales según diagnóstico.';
}
function distribuirCobros(hitos,pagado) {
  let restante = dinero(pagado);
  return [...hitos].sort((a,b)=>String(a.fecha_limite).localeCompare(String(b.fecha_limite))||a.id-b.id).map(h=>{
    const aplicado = dinero(Math.max(0, Math.min(restante,Number(h.monto)))); restante=dinero(restante-aplicado);
    const saldo = dinero(Number(h.monto)-aplicado);
    return {...h,aplicado,saldo,estado:saldo===0?'cubierto':String(h.fecha_limite).slice(0,10)<hoy()?'vencido':aplicado>0?'parcial':'pendiente'};
  });
}
async function registrar(client, usuario, modulo, accion, referencia, descripcion) {
  await client.query('INSERT INTO bitacora(usuario_id,modulo,accion,referencia_id,descripcion) VALUES ($1,$2,$3,$4,$5)',[usuario,modulo,accion,referencia,descripcion]);
}
module.exports = { dinero,numero,texto,opcion,hoy,fechaValida,id,url,eje,avance,recomendar,distribuirCobros,registrar };
