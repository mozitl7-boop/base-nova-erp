/* BASE NOVA | proyectos al centro. JavaScript sin compilación. */
'use strict';
const $ = id => document.getElementById(id);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MXN = n => Number(n || 0).toLocaleString('es-MX', { style: 'currency', currency: 'MXN', minimumFractionDigits: 0, maximumFractionDigits: 2 });
const HOY = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mexico_City', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const sumarDias = (f, n) => { const d = new Date(f + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const fecha = (f, o = { day: 'numeric', month: 'short', year: 'numeric' }) => f ? new Date(String(f).slice(0, 10) + 'T12:00:00Z').toLocaleDateString('es-MX', { ...o, timeZone: 'UTC' }) : 'Sin fecha';
const dif = f => Math.round((Date.parse(String(f).slice(0, 10)) - Date.parse(HOY())) / 86400000);
const ESTADOS = { planeacion: 'Por iniciar', en_progreso: 'En progreso', en_revision: 'En revisión', entregado: 'Entregado', cancelado: 'Cancelado' };
const CATEGORIAS = [['hosting', 'Hosting'], ['licencias', 'Licencias'], ['servicios_externos', 'Servicios externos'], ['transporte', 'Transporte'], ['nomina', 'Pago a equipo'], ['otros', 'Otros']];
const COLORES = ['#2a7de1', '#1b8f66', '#e89e0c', '#8e4fd1', '#d4473a', '#0f9bb3'];
const colorDe = id => COLORES[Number(id) % COLORES.length];

const ICO = {
  proyectos: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
  semana: '<rect x="3" y="4.5" width="18" height="16" rx="2"/><path d="M3 9.5h18M8 3v3M16 3v3"/>',
  clientes: '<path d="M3 20.5V9l9-5.5L21 9v11.5"/><path d="M9 20.5v-6h6v6"/>',
  servicios: '<path d="M12 3 3 7.5v9L12 21l9-4.5v-9L12 3z"/><path d="M3 7.5 12 12l9-4.5M12 12v9"/>',
  finanzas: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M16 15h2"/>',
  equipo: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5"/><circle cx="17" cy="9" r="2.4"/><path d="M17 14.5c2.4 0 4 1.7 4 4.5"/>',
  salir: '<path d="M9 4H5v16h4M15 8l4 4-4 4M19 12H9"/>',
  lupa: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
};
const ico = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICO[n]}</svg>`;

let token = null, usuario = null, atrasadas = 0;
try { token = localStorage.getItem('erp_token'); usuario = JSON.parse(localStorage.getItem('erp_usuario')); } catch { token = null; }

async function api(metodo, ruta, cuerpo) {
  const r = await fetch('/api' + ruta, { method: metodo, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo) });
  if (r.status === 204) return null;
  const datos = await r.json().catch(() => ({}));
  if (r.status === 401 && token) cerrarSesion();
  if (!r.ok) throw new Error(datos.error || 'Error de solicitud');
  return datos;
}
function avisar(mensaje, mal = false) {
  const a = $('aviso'); a.textContent = mensaje; a.className = 'aviso' + (mal ? ' mal' : '');
  clearTimeout(avisar.t); avisar.t = setTimeout(() => a.classList.add('oculto'), 3800);
}
const intentar = async fn => { try { await fn(); } catch (e) { avisar(e.message, true); } };

/* ---------- piezas de interfaz ---------- */
const campo = (etiqueta, html, ancho) => `<label class="${ancho ? 'ancho' : ''}">${esc(etiqueta)}${html}</label>`;
const entrada = (nombre, valor = '', attrs = '') => `<input name="${nombre}" value="${esc(valor)}" ${attrs}>`;
const lista = (nombre, opciones, valor, attrs = '') => `<select name="${nombre}" ${attrs}>${opciones.map(([v, t]) => `<option value="${esc(v)}" ${String(v) === String(valor ?? '') ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
const vacio = t => `<div class="vacio">${t}</div>`;
const tabla = (cabezas, filas, t) => filas.length ? `<div class="tabla"><table><thead><tr>${cabezas.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${filas.join('')}</tbody></table></div>` : vacio(esc(t));
const atrasada = t => t.estado !== 'completada' && t.fecha_limite && t.fecha_limite < HOY();
const chipEstado = p => p.tareas.some(atrasada) && !['cancelado', 'entregado'].includes(p.estado)
  ? '<span class="estado atrasado">Atrasado</span>' : `<span class="estado ${esc(p.estado)}">${esc(ESTADOS[p.estado] || p.estado)}</span>`;
function anillo(n, color) {
  const r = 26, c = 2 * Math.PI * r;
  return `<span class="anillo" style="--color:${color}" role="img" aria-label="Avance ${Number(n)} por ciento"><svg viewBox="0 0 62 62"><circle class="base" cx="31" cy="31" r="${r}"/><circle class="valor" cx="31" cy="31" r="${r}" stroke-dasharray="${(c * n / 100).toFixed(1)} ${c.toFixed(1)}"/></svg><span>${Number(n)}</span></span>`;
}
function cuando(f) {
  if (!f) return ['Sin fecha', ''];
  const d = dif(f);
  if (d < 0) return [`Atrasada ${-d} ${-d === 1 ? 'día' : 'días'}`, 'tarde'];
  if (d === 0) return ['Hoy', 'hoy'];
  if (d === 1) return ['Mañana', ''];
  return [fecha(f, { weekday: 'short', day: 'numeric', month: 'short' }), ''];
}
function plazo(p) {
  if (p.estado === 'entregado') return 'Entregado';
  if (!p.fecha_entrega_estimada) return 'Sin fecha de entrega';
  const d = dif(p.fecha_entrega_estimada);
  return d < 0 ? `Venció hace ${-d} ${-d === 1 ? 'día' : 'días'}` : d === 0 ? 'Entrega hoy' : `Faltan ${d} ${d === 1 ? 'día' : 'días'}`;
}
const tareasDe = ps => ps.filter(p => p.estado !== 'cancelado').flatMap(p => p.tareas.map(t => ({ ...t, proyecto: p.nombre, color: colorDe(p.id) })));

// Casilla + nombre + proyecto. Al marcar, la tarea se completa y el proyecto recalcula su avance.
function filaTarea(t, { proyecto = true, editar = false, bloqueada = false } = {}) {
  const [txt, cl] = t.estado === 'completada' ? ['Hecha', ''] : cuando(t.fecha_limite);
  return `<div class="tarea ${t.estado === 'completada' ? 'hecha' : ''}"><input type="checkbox" aria-label="Completada: ${esc(t.nombre)}" data-marcar="${t.id}" ${t.estado === 'completada' ? 'checked' : ''} ${bloqueada ? 'disabled' : ''}>
    <div class="cuerpo"><b>${esc(t.nombre)}</b><small>${proyecto ? `<span class="puntito" style="background:${t.color}"></span><a href="#" data-abrir="${Number(t.proyecto_id)}">${esc(t.proyecto)}</a>` : esc(t.descripcion || '')}</small></div>
    <span class="cuando ${cl}">${esc(txt)}</span>${editar && !bloqueada ? `<button class="btn mini" data-tarea="${t.id}">Editar</button>` : ''}</div>`;
}
function semana(inicio, tareas, mini = false) {
  return `<div class="semana ${mini ? 'mini-semana' : ''}">${Array.from({ length: 7 }, (_, i) => {
    const dia = sumarDias(inicio, i);
    if (mini) {
      const dd = tareas.filter(t => t.fecha_limite === dia), pend = dd.filter(t => t.estado !== 'completada').length;
      return `<div class="dia ${dia === HOY() ? 'hoy' : ''}" title="${esc(dd.map(t => t.nombre).join('\n'))}"><b>${esc(fecha(dia, { weekday: 'short' }))}</b><span class="num">${Number(dia.slice(8))}</span>${dd.length ? `<i class="cuenta ${dd.some(atrasada) ? 'tarde' : pend ? '' : 'hecha'}">${pend || '✓'}</i>` : '<i class="cuenta vacia"></i>'}</div>`;
    }
    return `<div class="dia ${dia === HOY() ? 'hoy' : ''}"><b>${esc(fecha(dia, { weekday: 'short', day: 'numeric', month: 'short' }))}</b>${tareas.filter(t => t.fecha_limite === dia).map(t =>
      `<button class="chip ${t.estado === 'completada' ? 'hecha' : atrasada(t) ? 'tarde' : ''}" style="border-left-color:${t.color || '#2a7de1'}" data-abrir="${Number(t.proyecto_id)}">${esc(t.nombre)}${t.proyecto ? `<small>${esc(t.proyecto)}</small>` : ''}</button>`).join('')}</div>`;
  }).join('')}</div>`;
}
function cabecera({ titulo, sub = '', acciones = '', metricas = [] }) {
  $('titulo').textContent = titulo; $('subtitulo').textContent = sub; $('acciones').innerHTML = acciones;
  $('metricas').innerHTML = metricas.map(([t, v, c = '', nota = '']) => `<div class="metrica"><small>${esc(t)}</small><b class="${c}">${esc(v)}</b>${nota ? `<span>${esc(nota)}</span>` : ''}</div>`).join('');
  document.title = `${titulo} | BASE NOVA`;
}
function clic(selector, fn) {
  document.querySelectorAll(selector).forEach(el => {
    el.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); intentar(() => fn(el)); });
    if (el.tagName === 'ARTICLE') el.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); intentar(() => fn(el)); } });
  });
}
function enlazarComunes() {
  clic('[data-abrir]', b => ir('ficha', Number(b.dataset.abrir)));
  document.querySelectorAll('[data-marcar]').forEach(c => c.onchange = async () => {
    c.disabled = true;
    await intentar(() => api('PUT', '/tareas/' + c.dataset.marcar, { estado: c.checked ? 'completada' : 'pendiente' }));
    recargar();
  });
}
function formulario(titulo, cuerpo, guardar, boton = 'Guardar') {
  $('modal-titulo').textContent = titulo;
  $('modal-cuerpo').innerHTML = `<form class="formulario">${cuerpo}<div class="ancho fila entre"><span></span><button class="btn primario">${esc(boton)}</button></div></form>`;
  if (!$('modal').open) $('modal').showModal();
  const f = $('modal-cuerpo').querySelector('form');
  f.addEventListener('submit', async e => {
    e.preventDefault();
    const b = f.querySelector('button.primario'); b.disabled = true;
    try { await guardar(Object.fromEntries(new FormData(f)), f); $('modal').close(); } catch (err) { avisar(err.message, true); b.disabled = false; }
  });
  return f;
}
$('modal-cerrar').onclick = () => $('modal').close();

/* ---------- sesión y navegación ---------- */
const MENU = [
  ['Operación'], ['proyectos', 'Proyectos'], ['semana', 'Agenda'],
  ['Ventas'], ['clientes', 'Clientes'], ['servicios', 'Servicios y paquetes'],
  ['Administración'], ['finanzas', 'Finanzas'], ['equipo', 'Equipo'],
];
let actual = ['proyectos'], turno = 0;

function pintarMenu() {
  $('menu').innerHTML = MENU.map(([v, t]) => t === undefined ? `<div class="grupo">${v}</div>`
    : `<button data-v="${v}" class="${(actual[0] === 'ficha' ? 'proyectos' : actual[0]) === v ? 'activo' : ''}">${ico(v)}<span>${t}</span>${v === 'proyectos' && atrasadas ? `<span class="insignia" title="Tareas atrasadas">${atrasadas}</span>` : ''}</button>`).join('');
  document.querySelectorAll('#menu button').forEach(b => b.onclick = () => ir(b.dataset.v));
}
async function ir(vista, arg) {
  actual = [vista, arg];
  const mio = ++turno;
  pintarMenu();
  try {
    const pintar = await VISTAS[vista](arg);
    if (mio !== turno) return;
    pintar();
    pintarMenu();
    window.scrollTo(0, 0);
  } catch (e) {
    if (mio === turno) { cabecera({ titulo: (MENU.find(m => m[0] === vista) || [])[1] || 'Proyecto' }); $('vista').innerHTML = vacio(esc(e.message)); }
  }
}
const recargar = () => ir(...actual);

function mostrarOpcionesAcceso() {
  history.replaceState(null, '', location.pathname);
  $('app').classList.add('oculto');
  $('portal').classList.add('oculto');
  $('login').classList.remove('oculto');
  $('opciones-acceso').classList.remove('oculto');
  $('form-login').classList.add('oculto');
}

function mostrarLoginInterno() {
  $('opciones-acceso').classList.add('oculto');
  $('form-login').classList.remove('oculto');
  document.querySelector('#form-login input')?.focus();
}

function entrar() {
  $('login').classList.add('oculto'); $('app').classList.remove('oculto');
  $('usuario').textContent = usuario.nombre; $('rol').textContent = usuario.rol || '';
  $('avatar').textContent = (usuario.nombre || '?').trim()[0].toUpperCase();
  $('salir').innerHTML = ico('salir'); $('lupa').innerHTML = ico('lupa');
  ir('proyectos');
}
function cerrarSesion() {
  token = null; usuario = null;
  try { localStorage.removeItem('erp_token'); localStorage.removeItem('erp_usuario'); } catch { /* almacenamiento bloqueado */ }
  if ($('modal').open) $('modal').close();
  mostrarOpcionesAcceso();
}
$('mostrar-login').onclick = mostrarLoginInterno;
$('volver-accesos').onclick = mostrarOpcionesAcceso;
$('salir').onclick = cerrarSesion;
$('form-login').addEventListener('submit', async e => {
  e.preventDefault(); $('login-error').textContent = '';
  try {
    const r = await api('POST', '/auth/login', Object.fromEntries(new FormData(e.target)));
    token = r.token; usuario = r.usuario;
    try { localStorage.setItem('erp_token', token); localStorage.setItem('erp_usuario', JSON.stringify(usuario)); } catch { /* sesión solo en memoria */ }
    e.target.reset(); entrar();
  } catch (err) { $('login-error').textContent = err.message; }
});

async function cargarPortal() {
  $('portal-error').textContent = '';
  const respuesta = await fetch('/api/portal');
  const datos = await respuesta.json().catch(() => ({}));
  if (!respuesta.ok) throw new Error(datos.error || 'No se pudo abrir la consulta');
  $('portal-resumen').innerHTML = `<div><small>Proyectos entregados</small><b>${datos.proyectos.length}</b></div><div><small>Servicios disponibles</small><b>${datos.servicios.length}</b></div>`;
  $('portal-proyectos').innerHTML = datos.proyectos.length ? `<div class="portal-proyectos-grid">${datos.proyectos.map(p => {
    const servicios = Array.isArray(p.servicios) ? p.servicios : [];
    const enlaces = Array.isArray(p.enlaces) ? p.enlaces : [];
    return `<article class="portal-proyecto"><div class="portal-meta"><span>Proyecto entregado</span><time>${esc(fecha(p.fecha_entrega_estimada))}</time></div>
      <h3>${esc(p.proyecto)}</h3><p class="portal-cliente">${esc(p.cliente)}</p>
      ${servicios.length ? `<div class="portal-tags">${servicios.map(s => `<span>${esc(s)}</span>`).join('')}</div>` : ''}
      ${enlaces.length ? `<div class="portal-enlaces">${enlaces.map(e => `<a class="btn mini" href="${esc(e.url)}" target="_blank" rel="noopener noreferrer">${esc(String(e.nombre || 'Ver sitio').replace(/^PORTAFOLIO:\s*/i, '') || 'Ver sitio')}</a>`).join('')}</div>` : ''}
      <div class="portal-precio"><span>Precio del proyecto</span><b>${MXN(p.precio)}</b></div></article>`;
  }).join('')}</div>` : vacio('Aún no hay proyectos entregados para mostrar.');
  $('portal-servicios').innerHTML = datos.servicios.length ? `<div class="portal-servicios-grid">${datos.servicios.map(s => `<article class="portal-servicio"><h3>${esc(s.servicio)}</h3>
    <p>${esc(s.descripcion || 'Servicio digital para negocios.')}</p><b>${MXN(s.precio)}</b></article>`).join('')}</div>` : vacio('Sin servicios disponibles.');
}

function abrirPortal() {
  $('login').classList.add('oculto');
  $('app').classList.add('oculto');
  $('portal').classList.remove('oculto');
  history.replaceState(null, '', `${location.pathname}?consulta=1`);
  cargarPortal().catch(err => { $('portal-error').textContent = err.message; });
}

$('abrir-consulta').onclick = abrirPortal;
const volverDelPortal = () => {
  if (token && usuario) {
    history.replaceState(null, '', location.pathname);
    $('portal').classList.add('oculto');
    entrar();
  } else mostrarOpcionesAcceso();
};
$('portal-volver').onclick = volverDelPortal;

/* ---------- búsqueda rápida (Ctrl K) ---------- */
async function buscarRapido() {
  if (!token) return;
  const [ps, cs, ss] = await Promise.all([api('GET', '/proyectos'), api('GET', '/clientes'), api('GET', '/servicios')]);
  const items = [
    ...ps.map(p => ({ t: p.nombre, s: `Proyecto · ${ESTADOS[p.estado]}`, ir: ['ficha', p.id], k: `${p.nombre} ${p.servicios_nombres || ''}` })),
    ...cs.map(c => ({ t: c.nombre_negocio, s: 'Cliente', ir: ['clientes'], k: `${c.nombre_negocio} ${c.nombre_responsable || ''} ${c.telefono || ''}` })),
    ...ss.map(s => ({ t: s.nombre, s: 'Servicio', ir: ['servicios'], k: `${s.nombre} ${s.descripcion || ''}` })),
  ];
  $('modal-titulo').textContent = 'Buscar';
  $('modal-cuerpo').innerHTML = '<div class="busqueda"><input id="q" type="search" placeholder="Proyecto, cliente o servicio" autocomplete="off" aria-label="Buscar"><div id="resultados" class="resultados"></div></div>';
  if (!$('modal').open) $('modal').showModal();
  const pintar = () => {
    const q = $('q').value.trim().toLowerCase();
    const hallados = items.filter(i => !q || i.k.toLowerCase().includes(q)).slice(0, 12);
    $('resultados').innerHTML = hallados.map((i, n) => `<button data-n="${n}"><span>${esc(i.t)}</span><small>${esc(i.s)}</small></button>`).join('') || vacio('Sin coincidencias.');
    $('resultados').querySelectorAll('button').forEach(b => b.onclick = () => { $('modal').close(); ir(...hallados[b.dataset.n].ir); });
    return hallados;
  };
  let hallados = pintar();
  $('q').addEventListener('input', () => { hallados = pintar(); });
  $('q').addEventListener('keydown', e => { if (e.key === 'Enter' && hallados[0]) { $('modal').close(); ir(...hallados[0].ir); } });
  $('q').focus();
}
$('buscar').onclick = () => intentar(buscarRapido);
document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); intentar(buscarRapido); } });

/* ---------- alta rápida de proyecto ---------- */
async function altaProyecto(preseleccion = [], negocio = '') {
  const [servicios, usuarios] = await Promise.all([api('GET', '/servicios'), api('GET', '/usuarios')]);
  const activos = servicios.filter(s => s.estado === 'activo');
  if (!activos.length) throw new Error('Primero crea un servicio en Servicios y paquetes');
  let manual = false;
  const f = formulario('Nuevo proyecto', [
    campo('Nombre del negocio', entrada('negocio', negocio, 'required maxlength="200"'), true),
    campo('Contacto (opcional)', entrada('contacto')), campo('Teléfono (opcional)', entrada('telefono', '', 'type="tel"')),
    campo('Inicio', entrada('fecha_inicio', sumarDias(HOY(), 1), 'type="date" required')),
    campo('Responsable', lista('responsable_id', usuarios.filter(u => u.activo).map(u => [u.id, u.nombre]), usuario.id)),
    `<label class="ancho">Servicios o paquetes (puedes combinar varios)<div class="elegir">${activos.map(s => `<label><input type="checkbox" name="servicio" value="${s.id}" ${preseleccion.includes(s.id) ? 'checked' : ''}><span>${esc(s.nombre)}</span><small>${MXN(s.precio_base)} · ${s.dias} d</small></label>`).join('')}</div></label>`,
    campo('Precio acordado (MXN)', entrada('precio', '', 'type="number" min="0" step="0.01" required'), true),
    '<p class="ancho ayuda" id="resumen-alta"></p>',
  ].join(''), async (d, form) => {
    const ids = [...form.querySelectorAll('[name=servicio]:checked')].map(c => Number(c.value));
    if (!ids.length) throw new Error('Elige al menos un servicio');
    const p = await api('POST', '/proyectos', { ...d, servicios: ids });
    avisar('Proyecto creado con sus servicios, tareas y fechas'); ir('ficha', p.id);
  }, 'Crear proyecto');
  const resumir = () => {
    const sel = activos.filter(s => f.querySelector(`[name=servicio][value="${s.id}"]`).checked);
    const suma = sel.reduce((a, s) => a + s.precio_base, 0);
    if (!manual) f.precio.value = suma;
    const i = f.fecha_inicio.value, dias = Math.max(1, ...sel.map(s => s.dias)), precio = Number(f.precio.value || 0);
    $('resumen-alta').textContent = !sel.length ? 'Elige al menos un servicio para generar el plan.'
      : `Se crearán ${sel.reduce((a, s) => a + (s.tareas.length || 1), 0)} tareas${i ? ` del ${fecha(i)} al ${fecha(sumarDias(i, dias - 1))}` : ''}. Cobro sugerido: ${MXN(precio / 2)} de anticipo y ${MXN(precio / 2)} a la entrega.`;
  };
  f.precio.addEventListener('input', () => { manual = true; });
  f.addEventListener('input', resumir); f.addEventListener('change', resumir); resumir();
}

function cobrar(p, titulo, monto) {
  return formulario(titulo, campo('Monto (MXN)', entrada('monto', monto, 'type="number" min="0.01" step="0.01" required')) + campo('Fecha', entrada('fecha_pago', HOY(), `type="date" max="${HOY()}" required`)) + campo('Método', lista('metodo_pago', [['Efectivo', 'Efectivo'], ['Transferencia', 'Transferencia'], ['Tarjeta', 'Tarjeta']]), true),
    async d => { await api('POST', '/finanzas/pagos', { ...d, proyecto_id: p.id }); avisar('Cobro registrado'); recargar(); }, 'Registrar cobro');
}
const siguienteCobro = p => {
  const anticipo = Math.round(p.precio * 50) / 100;
  return p.saldo ? (p.pagado < anticipo ? ['Cobrar anticipo', Math.round((anticipo - p.pagado) * 100) / 100] : ['Cobrar saldo', p.saldo]) : null;
};

/* ---------- vistas: cada una carga datos y devuelve la función que pinta ---------- */
let filtro = 'activos', desfase = 0;
const VISTAS = {
  async proyectos() {
    const ps = await api('GET', '/proyectos');
    return function pintar() {
      const tareas = tareasDe(ps), pend = tareas.filter(t => t.estado !== 'completada');
      atrasadas = pend.filter(atrasada).length;
      const activos = ps.filter(p => !['entregado', 'cancelado'].includes(p.estado));
      const hoy = pend.filter(t => t.fecha_limite === HOY()).length;
      const porCobrar = ps.reduce((a, p) => a + p.saldo, 0), cobrado = ps.reduce((a, p) => a + p.pagado, 0);
      cabecera({
        titulo: 'Proyectos', sub: fecha(HOY(), { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^./, c => c.toUpperCase()),
        acciones: '<button class="btn primario" id="nuevo">+ Nuevo proyecto</button>',
        metricas: [['Activos', activos.length], ['Para hoy', hoy, hoy ? 'ambar' : ''], ['Atrasadas', atrasadas, atrasadas ? 'malo' : ''], ['Por cobrar', MXN(porCobrar)], ['Cobrado', MXN(cobrado), 'bueno']],
      });
      const urgentes = pend.filter(t => t.fecha_limite && t.fecha_limite <= sumarDias(HOY(), 1)).sort((a, b) => a.fecha_limite.localeCompare(b.fecha_limite)).slice(0, 10);
      const visibles = filtro === 'activos' ? activos : filtro === 'entregados' ? ps.filter(p => p.estado === 'entregado') : ps;
      $('vista').innerHTML = `
        <div class="cuadricula">
          <section class="panel"><div class="panel-cabeza"><h2>Para hoy y mañana</h2><span class="suave">Marca para completar</span></div>
            <div class="hoy-lista">${urgentes.map(t => filaTarea(t)).join('') || vacio('Nada urgente. Revisa la agenda para lo que sigue.')}</div></section>
          <section class="panel"><div class="panel-cabeza"><h2>Próximos 7 días</h2></div>${semana(HOY(), tareas, true)}</section>
        </div>
        <div class="titulo-seccion"><h2>Todos los proyectos</h2><div class="segmentos">${[['activos', 'Activos'], ['entregados', 'Entregados'], ['todos', 'Todos']].map(([k, t]) => `<button class="${filtro === k ? 'activo' : ''}" data-filtro="${k}">${t}</button>`).join('')}</div></div>
        <div class="proyectos">${visibles.map(p => {
          const sig = p.tareas.find(t => t.estado !== 'completada'), cobro = siguienteCobro(p), pct = p.precio ? Math.min(100, Math.round(p.pagado / p.precio * 100)) : 0;
          const [txt, cl] = sig ? cuando(sig.fecha_limite) : ['', ''];
          return `<article class="proyecto" style="--color:${colorDe(p.id)}" tabindex="0" role="link" aria-label="Abrir ${esc(p.nombre)}" data-abrir="${p.id}">
            ${anillo(p.avance, colorDe(p.id))}
            <div class="col"><h3>${esc(p.nombre)}</h3><span class="sub">${esc(p.servicios_nombres || 'Proyecto a la medida')}</span><div>${chipEstado(p)}</div></div>
            <div class="col"><small>Sigue</small><b>${sig ? esc(sig.nombre) : 'Sin tareas pendientes'}</b>${sig ? `<small class="${cl === 'tarde' ? 'malo' : ''}">${esc(txt)}</small>` : ''}</div>
            <div class="col"><small>Entrega ${esc(fecha(p.fecha_entrega_estimada, { day: 'numeric', month: 'short' }))}</small><b>${esc(plazo(p))}</b></div>
            <div class="col pago"><small>${MXN(p.pagado)} de ${MXN(p.precio)}</small><div class="pago-barra"><i style="width:${pct}%"></i></div><small class="${p.saldo ? 'malo' : 'bueno'}">${p.saldo ? 'Saldo ' + MXN(p.saldo) : 'Pagado'}</small></div>
            ${cobro ? `<button class="btn mini" data-cobrar="${p.id}">${cobro[0]}</button>` : '<span></span>'}</article>`;
        }).join('')}</div>${visibles.length ? '' : vacio(ps.length ? 'No hay proyectos en este filtro.' : 'Aún no hay proyectos. Crea el primero con <b>+ Nuevo proyecto</b>.')}`;
      clic('#nuevo', () => altaProyecto());
      clic('[data-filtro]', b => { filtro = b.dataset.filtro; pintar(); });
      clic('[data-cobrar]', b => { const p = ps.find(x => x.id == b.dataset.cobrar), c = siguienteCobro(p); cobrar(p, c[0], c[1]); });
      enlazarComunes();
    };
  },

  async ficha(k) {
    const [p, usuarios] = await Promise.all([api('GET', '/proyectos/' + k), api('GET', '/usuarios')]);
    return () => ficha(p, usuarios);
  },

  async semana() {
    const ps = await api('GET', '/proyectos');
    return function pintar() {
      const inicio = sumarDias(HOY(), desfase * 7), tareas = tareasDe(ps), viejas = tareas.filter(atrasada);
      atrasadas = viejas.length;
      cabecera({ titulo: 'Agenda', sub: `${fecha(inicio, { day: 'numeric', month: 'long' })} al ${fecha(sumarDias(inicio, 6), { day: 'numeric', month: 'long', year: 'numeric' })}`,
        acciones: '<button class="btn claro" data-mover="-1">← Anterior</button><button class="btn claro" data-mover="0">Hoy</button><button class="btn claro" data-mover="1">Siguiente →</button>' });
      $('vista').innerHTML = `${semana(inicio, tareas)}<div class="titulo-seccion" style="margin-top:26px"><h2>Atrasadas</h2></div><section class="panel">${viejas.map(t => filaTarea(t)).join('') || '<p class="suave">Nada atrasado.</p>'}</section>`;
      clic('[data-mover]', b => { const n = Number(b.dataset.mover); desfase = n ? desfase + n : 0; pintar(); });
      enlazarComunes();
    };
  },

  async clientes() {
    const cs = await api('GET', '/clientes');
    return () => {
      cabecera({ titulo: 'Clientes', sub: 'Se crean solos al dar de alta un proyecto.', metricas: [['Clientes', cs.length], ['Con proyectos', cs.filter(c => c.proyectos).length]] });
      $('vista').innerHTML = tabla(['Negocio', 'Contacto', 'Teléfono', 'Proyectos', ''], cs.map(c => `<tr><td><b>${esc(c.nombre_negocio)}</b><div class="suave">${esc(c.direccion || '')}</div></td><td>${esc(c.nombre_responsable || '—')}</td><td>${esc(c.telefono || '—')}</td><td>${Number(c.proyectos)}</td><td class="fila"><button class="btn mini" data-editar="${c.id}">Editar</button><button class="btn mini" data-nuevo="${c.id}">+ Proyecto</button></td></tr>`), 'Aún no hay clientes.');
      clic('[data-nuevo]', b => altaProyecto([], cs.find(c => c.id == b.dataset.nuevo).nombre_negocio));
      clic('[data-editar]', b => {
        const c = cs.find(x => x.id == b.dataset.editar);
        formulario('Editar cliente', campo('Negocio', entrada('nombre_negocio', c.nombre_negocio, 'required'), true) + campo('Contacto', entrada('nombre_responsable', c.nombre_responsable)) + campo('Teléfono', entrada('telefono', c.telefono)) + campo('Correo', entrada('correo', c.correo, 'type="email"'), true) + campo('Dirección', entrada('direccion', c.direccion), true),
          async d => { await api('PUT', '/clientes/' + c.id, d); recargar(); });
      });
    };
  },

  async servicios() {
    const ss = await api('GET', '/servicios');
    return () => {
      const activos = ss.filter(s => s.estado === 'activo');
      const archivados = ss.filter(s => s.estado !== 'activo');
      const tarjeta = s => `<article class="servicio ${s.estado}"><div class="fila entre"><h3>${esc(s.nombre)}</h3>${s.estado === 'activo' ? '' : '<span class="estado">Inactivo</span>'}</div>
        <div class="precio">${MXN(s.precio_base)}</div><p>${esc(s.descripcion || 'Sin descripción')}</p>
        <div class="datos"><span>${s.dias} ${s.dias === 1 ? 'día' : 'días'}</span><span>${s.tareas.length} tareas</span><span>${s.contrataciones} contratos</span></div>
        <div class="fila">${s.estado === 'activo' ? `<button class="btn mini primario" data-usar="${s.id}">Usar en proyecto</button>` : `<button class="btn mini" data-activar="${s.id}">Activar</button>`}<button class="btn mini" data-editar="${s.id}">Editar</button><button class="btn mini" data-copiar="${s.id}">Duplicar</button></div></article>`;
      cabecera({ titulo: 'Servicios y paquetes', sub: 'Cada uno trae su precio, duración y plan de tareas. Al contratarlo, el proyecto se arma solo.',
        acciones: '<button class="btn primario" id="nuevo-servicio">+ Nuevo servicio o paquete</button>',
        metricas: [['Activos', activos.length], ['Contratados', ss.reduce((a, s) => a + s.contrataciones, 0)], ['Precio promedio', MXN(activos.length ? activos.reduce((a, s) => a + s.precio_base, 0) / activos.length : 0)]] });
      $('vista').innerHTML = `${activos.length ? `<div class="servicios">${activos.map(tarjeta).join('')}</div>` : vacio('Aún no hay servicios activos.')}${archivados.length ? `<details class="servicios-archivados"><summary>Archivados (${archivados.length})</summary><div class="servicios">${archivados.map(tarjeta).join('')}</div></details>` : ''}`;
      clic('[data-usar]', b => altaProyecto([Number(b.dataset.usar)]));
      clic('[data-activar]', async b => { await api('PUT', '/servicios/' + b.dataset.activar, { estado: 'activo' }); recargar(); });
      clic('[data-editar]', b => editorServicio(ss.find(s => s.id == b.dataset.editar)));
      clic('[data-copiar]', b => editorServicio({ ...ss.find(s => s.id == b.dataset.copiar), id: null, nombre: ss.find(s => s.id == b.dataset.copiar).nombre + ' (copia)' }, true));
      clic('#nuevo-servicio', () => editorServicio(null));
    };
  },

  async finanzas() {
    const [m, ps] = await Promise.all([api('GET', '/finanzas'), api('GET', '/proyectos')]);
    return () => {
      const suma = l => l.reduce((a, x) => a + Number(x.monto), 0), cobrado = suma(m.pagos), gastado = suma(m.gastos), admin = usuario.rol === 'Admin';
      cabecera({ titulo: 'Finanzas', sub: 'Los cobros se registran desde cada proyecto.', acciones: '<button class="btn primario" id="gasto">+ Registrar gasto</button>',
        metricas: [['Cobrado', MXN(cobrado), 'bueno'], ['Gastos', MXN(gastado)], ['Resultado', MXN(cobrado - gastado), cobrado < gastado ? 'malo' : ''], ['Por cobrar', MXN(ps.reduce((a, p) => a + p.saldo, 0))]] });
      const borrar = (tipo, x) => admin ? `<button class="btn mini" data-borrar="${tipo}/${x.id}">Quitar</button>` : '';
      $('vista').innerHTML = `<div class="titulo-seccion"><h2>Cobros</h2></div>${tabla(['Fecha', 'Proyecto', 'Método', 'Monto', ''], m.pagos.map(x => `<tr><td>${esc(fecha(x.fecha_pago))}</td><td>${esc(x.proyecto)}</td><td>${esc(x.metodo_pago || '—')}</td><td class="num">${MXN(x.monto)}</td><td>${borrar('pagos', x)}</td></tr>`), 'Aún no hay cobros.')}
        <div class="titulo-seccion" style="margin-top:26px"><h2>Gastos</h2></div>${tabla(['Fecha', 'Concepto', 'Proyecto', 'Monto', ''], m.gastos.map(x => `<tr><td>${esc(fecha(x.fecha))}</td><td>${esc(x.concepto)}</td><td>${esc(x.proyecto || 'General')}</td><td class="num">${MXN(x.monto)}</td><td>${borrar('gastos', x)}</td></tr>`), 'Sin gastos registrados.')}`;
      clic('#gasto', () => formulario('Registrar gasto', campo('Concepto', entrada('concepto', '', 'required'), true) + campo('Monto (MXN)', entrada('monto', '', 'type="number" min="0.01" step="0.01" required')) + campo('Fecha', entrada('fecha', HOY(), `type="date" max="${HOY()}" required`)) + campo('Categoría', lista('categoria', CATEGORIAS, 'otros')) + campo('Proyecto', lista('proyecto_id', [['', 'General'], ...ps.map(p => [p.id, p.nombre])])),
        async d => { await api('POST', '/finanzas/gastos', d); recargar(); }));
      clic('[data-borrar]', async b => { if (confirm('¿Quitar este movimiento?')) { await api('DELETE', '/finanzas/' + b.dataset.borrar); recargar(); } });
    };
  },

  async equipo() {
    const admin = usuario.rol === 'Admin';
    const [us, roles] = await Promise.all([api('GET', '/usuarios'), api('GET', '/usuarios/roles')]);
    return () => {
      cabecera({ titulo: 'Equipo', sub: 'Cuentas, puestos y responsables de proyecto.', acciones: admin ? '<button class="btn primario" id="persona">+ Agregar persona</button>' : '',
        metricas: [['Personas', us.length], ['Activas', us.filter(u => u.activo).length]] });
      $('vista').innerHTML = tabla(['Nombre', 'Correo', 'Puesto', 'Rol', 'Estado', ''], us.map(u => `<tr><td><b>${esc(u.nombre)}</b></td><td>${esc(u.correo)}</td><td>${esc(u.puesto || '—')}</td><td>${esc(u.rol)}</td><td><span class="estado ${u.activo ? 'activo' : ''}">${u.activo ? 'Activo' : 'Inactivo'}</span></td><td>${admin ? `<button class="btn mini" data-persona="${u.id}">Editar</button>` : ''}</td></tr>`), 'Sin personas.');
      const editar = u => formulario(u ? 'Editar persona' : 'Agregar persona', campo('Nombre', entrada('nombre', u?.nombre, 'required'), true) + campo('Correo', entrada('correo', u?.correo, 'type="email" required'), true) + campo('Puesto', entrada('puesto', u?.puesto)) + campo('Rol', lista('rol_id', roles.map(r => [r.id, r.nombre]), u?.rol_id)) + (u ? campo('Estado', lista('activo', [['true', 'Activo'], ['false', 'Inactivo']], u.activo)) : '') + campo(u ? 'Nueva contraseña (opcional)' : 'Contraseña (mínimo 12)', entrada('password', '', `type="password" minlength="12" autocomplete="new-password" ${u ? '' : 'required'}`), true),
        async d => { await api(u ? 'PUT' : 'POST', '/usuarios' + (u ? '/' + u.id : ''), d); recargar(); });
      clic('#persona', () => editar(null));
      clic('[data-persona]', b => editar(us.find(u => u.id == b.dataset.persona)));
    };
  },
};

/* ---------- editor de servicios y paquetes ---------- */
function editorServicio(s, copia = false) {
  const plan = (s?.tareas || []).map(t => `${t[0]} | ${t[1]}${t[2] ? ' | ' + t[2] : ''}`).join('\n');
  const f = formulario(s && !copia ? 'Editar servicio' : 'Nuevo servicio o paquete',
    campo('Nombre', entrada('nombre', s?.nombre, 'required maxlength="200"'), true) + campo('Descripción', entrada('descripcion', s?.descripcion, 'maxlength="1000"'), true) +
    campo('Precio base (MXN)', entrada('precio_base', s?.precio_base ?? '', 'type="number" min="0" step="0.01" required')) + campo('Días de trabajo', entrada('dias', s?.dias ?? 7, 'type="number" min="1" max="365" step="1" required')) +
    campo('Plan de tareas (una por línea: día | tarea | detalle)', `<textarea name="tareas" rows="8" placeholder="0 | Reunión inicial | Acordar alcance y anticipo&#10;3 | Primer avance&#10;6 | Entrega y saldo">${esc(plan)}</textarea>`, true) +
    '<p class="ancho ayuda">El día 0 es la fecha de inicio del proyecto. Para un paquete, escribe aquí todas las tareas de lo que incluye. Si lo dejas vacío, el proyecto recibe una sola tarea de entrega.</p>' +
    campo('Estado', lista('estado', [['activo', 'Activo (se puede contratar)'], ['inactivo', 'Inactivo (oculto)']], s?.estado || 'activo'), true) +
    (s && !copia && usuario.rol === 'Admin' ? '<div class="ancho"><button type="button" class="btn mini peligro" id="borrar-servicio">Eliminar servicio</button></div>' : ''),
    async d => { await api(s && !copia ? 'PUT' : 'POST', '/servicios' + (s && !copia ? '/' + s.id : ''), d); avisar('Servicio guardado'); recargar(); });
  const borrar = f.querySelector('#borrar-servicio');
  if (borrar) borrar.onclick = () => intentar(async () => { if (confirm('¿Eliminar este servicio del catálogo?')) { await api('DELETE', '/servicios/' + s.id); $('modal').close(); avisar('Servicio eliminado'); recargar(); } });
}

/* ---------- ficha de proyecto ---------- */
let pestana = 'plan';
function ficha(p, usuarios) {
  const cancelado = p.estado === 'cancelado', admin = usuario.rol === 'Admin', cobro = siguienteCobro(p), anticipo = Math.round(p.precio * 50) / 100;
  const color = colorDe(p.id);
  cabecera({
    titulo: p.nombre, sub: `${p.servicios.map(s => s.servicio_nombre).join(' + ') || 'Proyecto a la medida'}${p.contacto ? ' · ' + p.contacto : ''}`,
    acciones: `<button class="btn claro" id="volver">← Proyectos</button>${cobro ? `<button class="btn primario" id="cobrar">${cobro[0]} ${esc(MXN(cobro[1]))}</button>` : ''}`,
    metricas: [['Avance', p.avance + ' %'], ['Entrega', fecha(p.fecha_entrega_estimada, { day: 'numeric', month: 'short' }), '', plazo(p)], ['Precio', MXN(p.precio)], ['Cobrado', MXN(p.pagado), 'bueno'], ['Saldo', MXN(p.saldo), p.saldo ? 'malo' : 'bueno']],
  });
  const tareas = p.tareas.map(t => ({ ...t, proyecto: p.nombre, color }));
  const dias = [...new Set(p.tareas.map(t => t.fecha_limite || ''))];
  const paneles = {
    plan: () => `${p.fecha_inicio ? semana(p.fecha_inicio, tareas, true) : ''}<div class="titulo-seccion" style="margin-top:22px"><h2>Tareas</h2>${cancelado ? '' : '<button class="btn" id="tarea">+ Tarea</button>'}</div>
      <section class="panel">${dias.map(d => `<div class="dia-titulo">${esc(d ? fecha(d, { weekday: 'long', day: 'numeric', month: 'long' }) : 'Sin fecha')}</div>${tareas.filter(t => (t.fecha_limite || '') === d).map(t => filaTarea(t, { proyecto: false, editar: true, bloqueada: cancelado })).join('')}`).join('') || '<p class="suave">Sin tareas.</p>'}</section>`,
    servicios: () => `<div class="titulo-seccion"><h2>Servicios contratados</h2>${cancelado ? '' : '<button class="btn primario" id="agregar-servicio">+ Agregar servicio</button>'}</div>
      ${p.servicios.map(l => `<div class="linea"><div class="cuerpo"><b>${esc(l.servicio_nombre)}</b><div class="suave">${l.cantidad} × ${MXN(l.precio)} = ${MXN(l.cantidad * l.precio)}${l.observaciones ? ' · ' + esc(l.observaciones) : ''}</div></div>
        <select data-linea="${l.id}" aria-label="Estado de ${esc(l.servicio_nombre)}" ${cancelado ? 'disabled' : ''}>${[['pendiente', 'Pendiente'], ['en_progreso', 'En progreso'], ['completado', 'Completado']].map(([v, t]) => `<option value="${v}" ${l.estado === v ? 'selected' : ''}>${t}</option>`).join('')}</select>
        ${cancelado ? '' : `<button class="btn mini" data-editar-linea="${l.id}">Editar</button><button class="btn mini peligro" data-quitar-linea="${l.id}">Quitar</button>`}</div>`).join('') || vacio('Este proyecto no tiene servicios. Agrega uno para sumar sus tareas y su precio.')}
      <p class="suave">El estado de cada servicio es independiente del avance de las tareas. Al agregar un servicio se suman sus tareas, su precio y, si hace falta, se amplía la entrega.</p>`,
    cobros: () => `<div class="titulo-seccion"><h2>Cobros</h2>${p.saldo ? '<button class="btn" id="otro">Registrar otro monto</button>' : ''}</div>
      <p>Anticipo sugerido (50 %): <b>${MXN(anticipo)}</b> · ${p.pagado >= anticipo ? '<span class="bueno">cubierto</span>' : `faltan ${MXN(anticipo - p.pagado)}`}</p>
      ${tabla(['Fecha', 'Método', 'Monto'], p.pagos.map(x => `<tr><td>${esc(fecha(x.fecha_pago))}</td><td>${esc(x.metodo_pago || '—')}</td><td class="num">${MXN(x.monto)}</td></tr>`), 'Sin cobros registrados.')}`,
    enlaces: () => `<div class="titulo-seccion"><h2>Enlaces</h2><button class="btn" id="enlace">+ Enlace</button></div>${p.enlaces.map(e => `<div class="linea"><div class="cuerpo"><b>${esc(e.nombre_archivo)}</b><div>${/^(https?:\/\/|\/(?![/\\]))/i.test(e.url_o_ruta) ? `<a href="${esc(e.url_o_ruta)}" target="_blank" rel="noopener noreferrer">${esc(e.url_o_ruta)}</a>` : esc(e.url_o_ruta)}</div></div><button class="btn mini" data-quitar="${e.id}">Quitar</button></div>`).join('') || vacio('Sin enlaces. Agrega el sitio publicado, la carpeta de archivos o lo que necesites tener a mano.')}`,
    datos: () => `<section class="panel"><p><b>Contacto:</b> ${esc(p.contacto || 'Por confirmar')} · ${esc(p.telefono || 'sin teléfono')}</p><p><b>Responsable:</b> ${esc(p.responsable_nombre || 'Sin asignar')}</p><p><b>Inicio:</b> ${esc(fecha(p.fecha_inicio))}</p><p><b>Notas:</b></p><p style="white-space:pre-line">${esc(p.notas || '—')}</p><div class="fila" style="margin-top:14px"><button class="btn primario" id="editar">Editar proyecto</button>${admin ? `<button class="btn" id="cancelar">${cancelado ? 'Reactivar' : 'Cancelar proyecto'}</button>` : ''}</div></section>`,
  };
  const pintar = () => {
    $('vista').innerHTML = `<div class="pestanas" role="tablist">${[['plan', 'Plan'], ['servicios', `Servicios (${p.servicios.length})`], ['cobros', 'Cobros'], ['enlaces', 'Enlaces'], ['datos', 'Datos']].map(([k, t]) => `<button role="tab" data-p="${k}" class="${pestana === k ? 'activo' : ''}">${t}</button>`).join('')}</div>${paneles[pestana]()}`;
    clic('[data-p]', b => { pestana = b.dataset.p; pintar(); });
    enlazarComunes();
    const editarTarea = t => { const f = formulario(t ? 'Editar tarea' : 'Nueva tarea', campo('Tarea', entrada('nombre', t?.nombre, 'required maxlength="200"'), true) + campo('Detalle', entrada('descripcion', t?.descripcion), true) + campo('Fecha', entrada('fecha_limite', t ? t.fecha_limite : HOY(), 'type="date"')) + campo('Estado', lista('estado', [['pendiente', 'Pendiente'], ['en_proceso', 'En proceso'], ['completada', 'Completada']], t?.estado)) + (t ? '<div class="ancho"><button type="button" class="btn mini peligro" id="borrar-tarea">Eliminar tarea</button></div>' : ''),
      async d => { await api(t ? 'PUT' : 'POST', '/tareas' + (t ? '/' + t.id : ''), { ...d, proyecto_id: p.id }); recargar(); });
      const b = f.querySelector('#borrar-tarea');
      if (b) b.onclick = () => intentar(async () => { if (confirm('¿Eliminar la tarea?')) { await api('DELETE', '/tareas/' + t.id); $('modal').close(); recargar(); } });
    };
    clic('#tarea', () => editarTarea(null));
    clic('[data-tarea]', b => editarTarea(p.tareas.find(x => x.id == b.dataset.tarea)));
    clic('#otro', () => cobrar(p, 'Registrar cobro', p.saldo));
    document.querySelectorAll('[data-linea]').forEach(sel => sel.onchange = () => intentar(async () => { await api('PUT', `/proyectos/${p.id}/servicios/${sel.dataset.linea}`, { estado: sel.value }); avisar('Servicio actualizado'); }));
    clic('#agregar-servicio', async () => {
      const activos = (await api('GET', '/servicios')).filter(s => s.estado === 'activo');
      if (!activos.length) throw new Error('No hay servicios activos en el catálogo');
      const f = formulario('Agregar servicio', campo('Servicio o paquete', lista('servicio_id', activos.map(s => [s.id, `${s.nombre} (${MXN(s.precio_base)})`]), activos[0].id), true) + campo('Precio (MXN)', entrada('precio', activos[0].precio_base, 'type="number" min="0" step="0.01" required')) + campo('Cantidad', entrada('cantidad', 1, 'type="number" min="1" max="99" step="1" required')) + '<p class="ancho ayuda" id="resumen-linea"></p>',
        async d => { await api('POST', `/proyectos/${p.id}/servicios`, d); avisar('Servicio agregado con sus tareas'); recargar(); }, 'Agregar');
      const resumir = () => { const s = activos.find(x => x.id == f.servicio_id.value); $('resumen-linea').textContent = `Se agregarán ${s.tareas.length || 1} tareas desde el ${fecha(p.fecha_inicio || HOY())} y ${MXN(f.precio.value * f.cantidad.value)} al total del proyecto.`; };
      f.servicio_id.onchange = () => { f.precio.value = activos.find(x => x.id == f.servicio_id.value).precio_base; resumir(); };
      f.addEventListener('input', resumir); resumir();
    });
    clic('[data-editar-linea]', b => {
      const l = p.servicios.find(x => x.id == b.dataset.editarLinea);
      formulario('Editar ' + l.servicio_nombre, campo('Precio (MXN)', entrada('precio', l.precio, 'type="number" min="0" step="0.01" required')) + campo('Cantidad', entrada('cantidad', l.cantidad, 'type="number" min="1" max="99" step="1" required')) + campo('Observaciones', entrada('observaciones', l.observaciones), true),
        async d => { await api('PUT', `/proyectos/${p.id}/servicios/${l.id}`, d); recargar(); });
    });
    clic('[data-quitar-linea]', async b => { if (confirm('¿Quitar el servicio? Se resta su precio del total. Sus tareas se conservan.')) { await api('DELETE', `/proyectos/${p.id}/servicios/${b.dataset.quitarLinea}`); recargar(); } });
    clic('#enlace', () => formulario('Agregar enlace', campo('Nombre', entrada('nombre', '', 'required'), true) + campo('Dirección (https://… o /ruta)', entrada('url', '', 'required'), true) + '<p class="ancho ayuda">Para incluir un sitio en el portafolio público, usa un nombre que empiece con PORTAFOLIO: y una URL HTTPS.</p>', async d => { await api('POST', `/proyectos/${p.id}/enlaces`, d); recargar(); }));
    clic('[data-quitar]', async b => { if (confirm('¿Quitar el enlace?')) { await api('DELETE', `/proyectos/${p.id}/enlaces/${b.dataset.quitar}`); recargar(); } });
    clic('#editar', () => formulario('Editar proyecto', campo('Nombre', entrada('nombre', p.nombre, 'required'), true) + campo('Inicio', entrada('fecha_inicio', p.fecha_inicio, 'type="date"')) + campo('Entrega', entrada('fecha_entrega_estimada', p.fecha_entrega_estimada, 'type="date"')) + campo('Precio acordado (MXN)', entrada('precio', p.precio, 'type="number" min="0" step="0.01" required')) + campo('Responsable', lista('responsable_id', [['', 'Sin asignar'], ...usuarios.filter(u => u.activo || u.id === p.responsable_id).map(u => [u.id, u.nombre])], p.responsable_id)) + campo('Notas', `<textarea name="notas" rows="4">${esc(p.notas)}</textarea>`, true) + '<p class="ancho ayuda">Si cambias el inicio, las tareas pendientes y la entrega se recorren solas.</p>',
      async d => { if (d.fecha_inicio !== (p.fecha_inicio || '') && d.fecha_entrega_estimada === (p.fecha_entrega_estimada || '')) delete d.fecha_entrega_estimada; await api('PUT', '/proyectos/' + p.id, d); recargar(); }));
    clic('#cancelar', async () => { if (confirm(cancelado ? '¿Reactivar el proyecto?' : '¿Cancelar el proyecto?')) { await api('PUT', '/proyectos/' + p.id, { cancelado: !cancelado }); recargar(); } });
  };
  pintar();
  clic('#volver', () => { pestana = 'plan'; ir('proyectos'); });
  if (cobro) clic('#cobrar', () => cobrar(p, cobro[0], cobro[1]));
}

if (new URLSearchParams(location.search).get('consulta') === '1') abrirPortal();
else if (token && usuario) entrar(); else mostrarOpcionesAcceso();
