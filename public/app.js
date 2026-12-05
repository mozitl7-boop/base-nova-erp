/* =========================================================================
   PANEL INTERNO — lógica de la aplicación (vanilla JS, sin build step)
   ========================================================================= */

const API = '/api';
let ESTADO = { usuario: null, token: null, vistaActual: 'dashboard', cache: {} };

/* ---------------------------------------------------------------------- */
/* Utilidades: fetch autenticado, toast, formato                          */
/* ---------------------------------------------------------------------- */
async function api(metodo, ruta, cuerpo) {
  const res = await fetch(API + ruta, {
    method: metodo,
    headers: {
      'Content-Type': 'application/json',
      ...(ESTADO.token ? { Authorization: 'Bearer ' + ESTADO.token } : {})
    },
    body: cuerpo !== undefined ? JSON.stringify(cuerpo) : undefined
  });
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && ESTADO.token) { localStorage.removeItem('erp_token'); localStorage.removeItem('erp_usuario'); ESTADO.token=null; ESTADO.usuario=null; document.getElementById('vista-app').classList.add('oculto'); document.getElementById('vista-login').classList.remove('oculto'); }
  if (!res.ok) throw new Error(data.error || 'Error de solicitud');
  return data;
}

function mostrarToast(mensaje, esError = false) {
  const t = document.getElementById('toast');
  t.textContent = mensaje;
  t.classList.toggle('error', esError);
  t.classList.remove('oculto');
  clearTimeout(mostrarToast._t);
  mostrarToast._t = setTimeout(() => t.classList.add('oculto'), 3200);
}

const MXN = (n) => Number(n || 0).toLocaleString('es-MX', { style: 'currency', currency: 'MXN', minimumFractionDigits: 0, maximumFractionDigits: 2 });
const fecha = (s) => s ? new Date(String(s).slice(0,10)+'T12:00:00').toLocaleDateString('es-MX', {day:'2-digit',month:'short',year:'numeric'}) : '—';
const fechaHora = (s) => { if(!s)return '—'; let v=String(s).replace(' ','T'); if(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(v))v+='Z';return new Date(v).toLocaleString('es-MX',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit',timeZone:'America/Mexico_City'}); };
const esc = (s) => (s ?? '').toString().replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* Mapas de etiquetas de estado -> texto legible + clase visual */
const ETQ = {
  prospecto: { nuevo:['Nuevo','info'], contactado:['Contactado','info'], propuesta_enviada:['Propuesta enviada','warn'], negociacion:['En negociación','warn'], cliente:['Convertido a cliente','ok'], descartado:['Descartado','danger'] },
  cliente: { activo:['Activo','ok'], inactivo:['Inactivo','neutra'] },
  cotizacion: { borrador:['Borrador','neutra'], enviada:['Enviada','info'], aceptada:['Aceptada','ok'], rechazada:['Rechazada','danger'] },
  proyecto: { planeacion:['Planeación','neutra'], en_progreso:['En progreso','info'], en_revision:['En revisión','warn'], entregado:['Entregado','ok'], cancelado:['Cancelado','danger'] },
  tarea: { pendiente:['Pendiente','neutra'], en_proceso:['En proceso','info'], completada:['Completada','ok'] },
  soporte: { abierta:['Abierta','danger'], en_proceso:['En proceso','warn'], resuelta:['Resuelta','ok'], cerrada:['Cerrada','neutra'] },
  prioridad: { baja:['Baja','neutra'], media:['Media','info'], alta:['Alta','warn'], urgente:['Urgente','danger'] },
  psrv: { pendiente:['Pendiente','neutra'], en_progreso:['En progreso','info'], completado:['Completado','ok'] },
  renovacion: { activo:['Vigente','ok'], por_vencer:['Por vencer','warn'], vencido:['Vencido','danger'], sin_fecha:['Sin fecha','neutra'] }
};
function etiqueta(grupo, valor) {
  const [txt, clase] = (ETQ[grupo] && ETQ[grupo][valor]) || [valor, 'neutra'];
  return `<span class="etiqueta etiqueta-${clase}">${esc(txt)}</span>`;
}
function selectEstado(grupo, valor, extraAttrs = '') {
  const opciones = Object.entries(ETQ[grupo]).map(([k, [txt]]) =>
    `<option value="${k}" ${k === valor ? 'selected' : ''}>${esc(txt)}</option>`).join('');
  return `<select ${extraAttrs}>${opciones}</select>`;
}

/* ---------------------------------------------------------------------- */
/* Autenticación                                                          */
/* ---------------------------------------------------------------------- */
function iniciarSesionGuardada() {
  const token = localStorage.getItem('erp_token');
  const usuario = localStorage.getItem('erp_usuario');
  if (token && usuario) {
    ESTADO.token = token;
    ESTADO.usuario = JSON.parse(usuario);
    mostrarApp();
  }
}

document.getElementById('form-login').addEventListener('submit', async (e) => {
  e.preventDefault();
  const correo = document.getElementById('login-correo').value.trim();
  const password = document.getElementById('login-password').value;
  const errBox = document.getElementById('login-error');
  errBox.classList.add('oculto');
  try {
    const data = await api('POST', '/auth/login', { correo, password });
    ESTADO.token = data.token;
    ESTADO.usuario = data.usuario;
    localStorage.setItem('erp_token', data.token);
    localStorage.setItem('erp_usuario', JSON.stringify(data.usuario));
    mostrarApp();
  } catch (err) {
    errBox.textContent = err.message;
    errBox.classList.remove('oculto');
  }
});

document.getElementById('btn-logout').addEventListener('click', () => {
  localStorage.removeItem('erp_token');
  localStorage.removeItem('erp_usuario');
  ESTADO = { usuario: null, token: null, vistaActual: 'dashboard', cache: {} };
  document.getElementById('vista-app').classList.add('oculto');
  document.getElementById('vista-login').classList.remove('oculto');
});

function mostrarApp() {
  document.getElementById('vista-login').classList.add('oculto');
  document.getElementById('vista-app').classList.remove('oculto');
  document.getElementById('usuario-nombre').textContent = ESTADO.usuario.nombre;
  document.getElementById('usuario-rol').textContent = ESTADO.usuario.rol;
  document.getElementById('usuario-avatar').textContent = ESTADO.usuario.nombre.split(' ').map(p => p[0]).slice(0, 2).join('').toUpperCase();
  construirMenu();
  navegar('dashboard');
}

/* ---------------------------------------------------------------------- */
/* Menú / Router                                                          */
/* ---------------------------------------------------------------------- */
const MENU = [
  { grupo: 'General', items: [
    { id: 'dashboard', label: 'Resumen', ico: '◧' },
    { id: 'agenda', label: 'Agenda y alertas', ico: '▦' }
  ]},
  { grupo: 'CRM', items: [
    { id: 'prospectos', label: 'Prospectos', ico: '◔' },
    { id: 'clientes', label: 'Clientes', ico: '◍' },
    { id: 'diagnosticos', label: 'Diagnóstico digital', ico: '◇' },
    { id: 'seguimientos', label: 'Seguimientos', ico: '↗' }
  ]},
  { grupo: 'Ventas', items: [
    { id: 'cotizaciones', label: 'Cotizaciones', ico: '▤' },
    { id: 'servicios', label: 'Catálogo de servicios', ico: '▥' }
  ]},
  { grupo: 'Operación', items: [
    { id: 'proyectos', label: 'Proyectos', ico: '▣' },
    { id: 'tareas', label: 'Tareas', ico: '▧' },
    { id: 'soporte', label: 'Soporte', ico: '◈' },
    { id: 'recursos', label: 'Recursos digitales', ico: '◫' }
  ]},
  { grupo: 'Administración', items: [
    { id: 'finanzas', label: 'Rentabilidad y cobros', ico: '◐' },
    { id: 'pagos', label: 'Pagos recibidos', ico: '◐' },
    { id: 'equipo', label: 'Equipo', ico: '◎' },
    { id: 'reportes', label: 'Reportes', ico: '◒' },
    { id: 'bitacora', label: 'Bitácora', ico: '≡' }
  ]}
];

function construirMenu() {
  const nav = document.getElementById('menu-nav');
  nav.innerHTML = '';
  MENU.forEach(grupo => {
    const t = document.createElement('div');
    t.className = 'menu-grupo-titulo';
    t.textContent = grupo.grupo;
    nav.appendChild(t);
    grupo.items.forEach(item => {
      const btn = document.createElement('button');
      btn.className = 'menu-item';
      btn.dataset.vista = item.id;
      btn.innerHTML = `<span class="ico">${item.ico}</span><span>${item.label}</span>`;
      btn.addEventListener('click', () => navegar(item.id));
      nav.appendChild(btn);
    });
  });
}

const VISTAS = {
  dashboard: { titulo: 'Dashboard', render: renderDashboard },
  prospectos: { titulo: 'Prospectos', render: renderProspectos },
  clientes: { titulo: 'Clientes', render: renderClientes },
  cotizaciones: { titulo: 'Cotizaciones', render: renderCotizaciones },
  servicios: { titulo: 'Catálogo de servicios', render: renderServicios },
  proyectos: { titulo: 'Proyectos', render: renderProyectos },
  tareas: { titulo: 'Tareas', render: renderTareas },
  soporte: { titulo: 'Soporte y mantenimiento', render: renderSoporte },
  recursos: { titulo: 'Recursos digitales', render: renderRecursos },
  pagos: { titulo: 'Pagos', render: renderPagos },
  equipo: { titulo: 'Equipo', render: renderEquipo },
  reportes: { titulo: 'Reportes', render: renderReportes },
};

async function navegar(vistaId, params = {}) {
  ESTADO.vistaActual = vistaId;
  document.querySelectorAll('.menu-item').forEach(b => b.classList.toggle('activo', b.dataset.vista === vistaId));
  const vista = VISTAS[vistaId];
  document.getElementById('titulo-vista').textContent = vista.titulo;
  document.getElementById('ruta-vista').textContent = 'ESPACIO DE TRABAJO / ' + (MENU.find(g=>g.items.some(i=>i.id===vistaId))?.grupo||'GENERAL').toUpperCase();
  document.getElementById('acciones-encabezado').innerHTML = '';
  const cuerpo = document.getElementById('cuerpo-vista');
  cuerpo.innerHTML = '<p class="mini-nota">Cargando…</p>';
  try {
    await vista.render(cuerpo, params);
  } catch (err) {
    cuerpo.innerHTML = `<div class="panel"><p class="mensaje-error">${esc(err.message)}</p></div>`;
  }
}

/* ---------------------------------------------------------------------- */
/* Modal genérico                                                         */
/* ---------------------------------------------------------------------- */
function abrirModal(titulo, htmlCuerpo) {
  document.getElementById('modal-titulo').textContent = titulo;
  document.getElementById('modal-cuerpo').innerHTML = htmlCuerpo;
  document.getElementById('modal-fondo').classList.remove('oculto');
}
function cerrarModal() {
  document.getElementById('modal-fondo').classList.add('oculto');
  document.getElementById('modal-cuerpo').innerHTML = '';
}
document.getElementById('modal-cerrar').addEventListener('click', cerrarModal);
document.getElementById('modal-fondo').addEventListener('click', (e) => { if (e.target.id === 'modal-fondo') cerrarModal(); });

/* ---------------------------------------------------------------------- */
/* Helpers de datos compartidos (usuarios, servicios) con caché simple    */
/* ---------------------------------------------------------------------- */
async function obtenerUsuarios() {
  if (!ESTADO.cache.usuarios) ESTADO.cache.usuarios = await api('GET', '/usuarios');
  return ESTADO.cache.usuarios;
}
async function obtenerServicios() {
  if (!ESTADO.cache.servicios) ESTADO.cache.servicios = await api('GET', '/servicios');
  return ESTADO.cache.servicios;
}
function invalidarCache(...claves) { claves.forEach(c => delete ESTADO.cache[c]); }
function opcionesUsuarios(usuarios, seleccion) {
  return '<option value="">— Sin asignar —</option>' + usuarios.map(u =>
    `<option value="${u.id}" ${String(u.id) === String(seleccion) ? 'selected' : ''}>${esc(u.nombre)} · ${esc(u.rol)}</option>`).join('');
}

/* =========================================================================
   DASHBOARD
   ========================================================================= */
async function renderDashboard(cuerpo) {
  const d = await api('GET', '/dashboard');
  cuerpo.innerHTML = `
    <div class="grid-kpi">
      ${kpi(d.clientes, 'Clientes activos')}
      ${kpi(d.prospectos, 'Prospectos en curso')}
      ${kpi(d.cotizaciones_pendientes, 'Cotizaciones pendientes')}
      ${kpi(d.proyectos_activos, 'Proyectos activos')}
      ${kpi(d.tareas_pendientes, 'Tareas pendientes')}
      ${kpi(d.solicitudes_soporte, 'Solicitudes de soporte abiertas')}
      ${kpi(MXN(d.pagos_pendientes), 'Saldo pendiente de cobro')}
      ${kpi(MXN(d.ingresos_del_periodo), 'Ingresos del mes')}
    </div>
    <div class="dos-columnas">
      <div class="panel">
        <h3>Actividad reciente</h3>
        ${d.actividad_reciente.length ? d.actividad_reciente.map(a => `
          <div class="linea-actividad">
            <span><span class="tipo">${esc(a.tipo)}</span> · ${esc(a.titulo)}</span>
            <span class="mini-nota">${fechaHora(a.fecha)}</span>
          </div>`).join('') : '<p class="mini-nota">Sin actividad todavía.</p>'}
      </div>
      <div class="panel">
        <h3>Próximas renovaciones (30 días)</h3>
        ${d.proximas_renovaciones.length ? d.proximas_renovaciones.map(r => `
          <div class="linea-actividad">
            <span>${esc(r.nombre)} <span class="mini-nota">(${esc(r.tipo)})</span></span>
            <span class="mini-nota">${fecha(r.fecha_renovacion)}</span>
          </div>`).join('') : '<p class="mini-nota">No hay renovaciones próximas.</p>'}
      </div>
    </div>`;
}
function kpi(valor, etiquetaTexto) {
  return `<div class="kpi"><div class="kpi-valor">${valor}</div><div class="kpi-etiqueta">${esc(etiquetaTexto)}</div></div>`;
}

/* =========================================================================
   PROSPECTOS
   ========================================================================= */
async function renderProspectos(cuerpo) {
  document.getElementById('acciones-encabezado').innerHTML =
    `<button class="btn btn-primario" id="btn-nuevo-prospecto">+ Nuevo prospecto</button>`;
  document.getElementById('btn-nuevo-prospecto').addEventListener('click', () => abrirFormProspecto());

  const prospectos = await api('GET', '/prospectos');
  cuerpo.innerHTML = `
    <div class="barra-filtros">
      <select id="filtro-estado-prospecto">
        <option value="">Todos los estados</option>
        ${Object.entries(ETQ.prospecto).map(([k, [t]]) => `<option value="${k}">${t}</option>`).join('')}
      </select>
    </div>
    <div class="tabla-envoltura">${tablaProspectos(prospectos)}</div>`;

  document.getElementById('filtro-estado-prospecto').addEventListener('change', async (e) => {
    const lista = await api('GET', '/prospectos' + (e.target.value ? `?estado=${e.target.value}` : ''));
    cuerpo.querySelector('.tabla-envoltura').innerHTML = tablaProspectos(lista);
    adjuntarEventosProspectos();
  });
  adjuntarEventosProspectos();
}

function tablaProspectos(lista) {
  if (!lista.length) return '<div class="tabla-vacia">No hay prospectos registrados todavía.</div>';
  return `<table>
    <thead><tr><th>Negocio</th><th>Contacto</th><th>Estado</th><th>Próx. seguimiento</th><th>Responsable</th><th></th></tr></thead>
    <tbody>
      ${lista.map(p => `<tr data-id="${p.id}">
        <td><strong>${esc(p.nombre_negocio)}</strong><div class="mini-nota">${esc(p.tipo_negocio || '')}</div></td>
        <td>${esc(p.nombre_contacto || '—')}<div class="mini-nota">${esc(p.telefono || p.correo || '')}</div></td>
        <td>${etiqueta('prospecto', p.estado)}</td>
        <td>${fecha(p.proximo_seguimiento)}</td>
        <td>${esc(p.responsable_nombre || '—')}</td>
        <td style="text-align:right">
          ${p.estado !== 'cliente' && p.estado !== 'descartado' ? `<button class="btn btn-sm btn-editar-prospecto" data-id="${p.id}">Editar</button>
          <button class="btn btn-sm btn-dorado btn-cotizar-prospecto" data-id="${p.id}">Cotizar</button>` : '<span class="mini-nota">—</span>'}
        </td>
      </tr>`).join('')}
    </tbody></table>`;
}

function adjuntarEventosProspectos() {
  document.querySelectorAll('.btn-editar-prospecto').forEach(b => b.addEventListener('click', async (e) => {
    e.stopPropagation();
    const p = await api('GET', '/prospectos/' + b.dataset.id);
    abrirFormProspecto(p);
  }));
  document.querySelectorAll('.btn-cotizar-prospecto').forEach(b => b.addEventListener('click', (e) => {
    e.stopPropagation();
    navegar('cotizaciones', {}).then(() => abrirFormCotizacion({ prospecto_id: b.dataset.id }));
  }));
}

async function abrirFormProspecto(p) {
  const usuarios = await obtenerUsuarios();
  const servicios = await obtenerServicios();
  abrirModal(p ? 'Editar prospecto' : 'Nuevo prospecto', `
    <form id="form-prospecto" class="form-grid">
      <div class="campo full"><label>Nombre del negocio</label><input name="nombre_negocio" required value="${esc(p?.nombre_negocio)}"></div>
      <div class="campo"><label>Nombre del contacto</label><input name="nombre_contacto" value="${esc(p?.nombre_contacto)}"></div>
      <div class="campo"><label>Tipo de negocio</label><input name="tipo_negocio" value="${esc(p?.tipo_negocio)}"></div>
      <div class="campo"><label>Teléfono</label><input name="telefono" value="${esc(p?.telefono)}"></div>
      <div class="campo"><label>Correo</label><input type="email" name="correo" value="${esc(p?.correo)}"></div>
      <div class="campo full"><label>Necesidad detectada</label><textarea name="necesidad_detectada">${esc(p?.necesidad_detectada)}</textarea></div>
      <div class="campo"><label>Servicio de interés</label>
        <select name="servicio_interes_id"><option value="">—</option>
          ${servicios.map(s => `<option value="${s.id}" ${s.id === p?.servicio_interes_id ? 'selected' : ''}>${esc(s.nombre)}</option>`).join('')}
        </select></div>
      <div class="campo"><label>Estado</label><select name="estado">${Object.entries(ETQ.prospecto).filter(([k])=>k!=='cliente').map(([k,l])=>`<option value="${k}" ${k===(p?.estado||'nuevo')?'selected':''}>${esc(l[0])}</option>`).join('')}</select></div>
      <div class="campo"><label>Último contacto</label><input type="date" name="fecha_ultimo_contacto" value="${p?.fecha_ultimo_contacto || ''}"></div>
      <div class="campo"><label>Próximo seguimiento</label><input type="date" name="proximo_seguimiento" value="${p?.proximo_seguimiento || ''}"></div>
      <div class="campo"><label>Responsable</label><select name="responsable_id">${opcionesUsuarios(usuarios, p?.responsable_id || ESTADO.usuario.id)}</select></div>
      <div class="campo full"><label>Notas</label><textarea name="notas">${esc(p?.notas)}</textarea></div>
      <div class="form-acciones full">
        <button type="button" class="btn" id="cancelar-modal">Cancelar</button>
        <button type="submit" class="btn btn-primario">${p ? 'Guardar cambios' : 'Registrar prospecto'}</button>
      </div>
    </form>`);
  document.getElementById('cancelar-modal').addEventListener('click', cerrarModal);
  document.getElementById('form-prospecto').addEventListener('submit', async (e) => {
    e.preventDefault();
    const datos = Object.fromEntries(new FormData(e.target));
    try {
      if (p) await api('PUT', '/prospectos/' + p.id, datos);
      else await api('POST', '/prospectos', datos);
      cerrarModal();
      mostrarToast(p ? 'Prospecto actualizado' : 'Prospecto registrado');
      navegar('prospectos');
    } catch (err) { mostrarToast(err.message, true); }
  });
}

/* =========================================================================
   CLIENTES
   ========================================================================= */
async function renderClientes(cuerpo, params) {
  if (params.detalleId) return renderFichaCliente(cuerpo, params.detalleId);

  document.getElementById('acciones-encabezado').innerHTML = `<button class="btn btn-primario" id="btn-nuevo-cliente">+ Nuevo cliente</button>`;
  document.getElementById('btn-nuevo-cliente').addEventListener('click', () => abrirFormCliente());

  const clientes = await api('GET', '/clientes');
  cuerpo.innerHTML = `<div class="tabla-envoltura">
    ${!clientes.length ? '<div class="tabla-vacia">Aún no hay clientes registrados.</div>' : `
    <table><thead><tr><th>Negocio</th><th>Responsable</th><th>Tipo</th><th>Registro</th><th>Estado</th></tr></thead>
    <tbody>${clientes.map(c => `<tr class="fila-clic" data-id="${c.id}">
      <td><strong>${esc(c.nombre_negocio)}</strong></td>
      <td>${esc(c.nombre_responsable || '—')}<div class="mini-nota">${esc(c.telefono || c.correo || '')}</div></td>
      <td>${esc(c.tipo_negocio || '—')}</td>
      <td>${fecha(c.fecha_registro)}</td>
      <td>${etiqueta('cliente', c.estado)}</td>
    </tr>`).join('')}</tbody></table>`}
  </div>`;
  cuerpo.querySelectorAll('.fila-clic').forEach(tr => tr.addEventListener('click', () => navegar('clientes', { detalleId: tr.dataset.id })));
}

async function renderFichaCliente(cuerpo, id) {
  const c = await api('GET', '/clientes/' + id);
  document.getElementById('acciones-encabezado').innerHTML = `
    <button class="btn" id="btn-volver-clientes">← Volver</button>
    <button class="btn" id="btn-editar-cliente">Editar</button>`;
  document.getElementById('btn-volver-clientes').addEventListener('click', () => navegar('clientes'));
  document.getElementById('btn-editar-cliente').addEventListener('click', () => abrirFormCliente(c));

  cuerpo.innerHTML = `
    <div class="ficha-encabezado">
      <div>
        <div class="ficha-titulo">${esc(c.nombre_negocio)}</div>
        <div class="ficha-meta">Cliente desde ${fecha(c.fecha_registro)} ${c.prospecto_origen_id ? '· originado de un prospecto' : ''}</div>
      </div>
      ${etiqueta('cliente', c.estado)}
    </div>
    <div class="datos-grid">
      <div class="dato-item"><div class="dato-label">Responsable</div><div class="dato-valor">${esc(c.nombre_responsable || '—')}</div></div>
      <div class="dato-item"><div class="dato-label">Teléfono</div><div class="dato-valor">${esc(c.telefono || '—')}</div></div>
      <div class="dato-item"><div class="dato-label">Correo</div><div class="dato-valor">${esc(c.correo || '—')}</div></div>
      <div class="dato-item"><div class="dato-label">Dirección</div><div class="dato-valor">${esc(c.direccion || '—')}</div></div>
      <div class="dato-item"><div class="dato-label">Tipo de negocio</div><div class="dato-valor">${esc(c.tipo_negocio || '—')}</div></div>
    </div>
    <div class="pestanas">
      <button class="pestana activa" data-tab="proyectos">Proyectos (${c.proyectos.length})</button>
      <button class="pestana" data-tab="cotizaciones">Cotizaciones (${c.cotizaciones.length})</button>
      <button class="pestana" data-tab="soporte">Soporte (${c.soporte.length})</button>
      <button class="pestana" data-tab="recursos">Recursos (${c.recursos.length})</button>
    </div>
    <div id="tab-cuerpo"></div>`;

  const tabs = {
    proyectos: () => c.proyectos.length ? c.proyectos.map(p => `
      <div class="linea-item fila-clic" data-goto="proyectos" data-id="${p.id}">
        <div class="izq"><strong>Proyecto #${p.id}</strong><span class="sub">Inicio: ${fecha(p.fecha_inicio)}</span></div>
        ${etiqueta('proyecto', p.estado)}
      </div>`).join('') : '<p class="mini-nota">Sin proyectos todavía.</p>',
    cotizaciones: () => c.cotizaciones.length ? c.cotizaciones.map(q => `
      <div class="linea-item"><div class="izq"><strong>Cotización #${q.id}</strong><span class="sub">${fecha(q.fecha)} · ${MXN(q.total)}</span></div>${etiqueta('cotizacion', q.estado)}</div>`).join('') : '<p class="mini-nota">Sin cotizaciones.</p>',
    soporte: () => c.soporte.length ? c.soporte.map(s => `
      <div class="linea-item"><div class="izq"><strong>${esc(s.problema_solicitud.slice(0, 60))}</strong><span class="sub">${fecha(s.fecha)}</span></div>${etiqueta('soporte', s.estado)}</div>`).join('') : '<p class="mini-nota">Sin solicitudes de soporte.</p>',
    recursos: () => c.recursos.length ? c.recursos.map(r => `
      <div class="linea-item"><div class="izq"><strong>${esc(r.nombre)}</strong><span class="sub">${esc(r.tipo)} · renueva ${fecha(r.fecha_renovacion)}</span></div><span class="num">${MXN(r.costo)}</span></div>`).join('') : '<p class="mini-nota">Sin recursos digitales asociados.</p>',
  };
  function pintarTab(t) {
    document.getElementById('tab-cuerpo').innerHTML = `<div class="lista-lineas">${tabs[t]()}</div>`;
    document.querySelectorAll('#tab-cuerpo [data-goto]').forEach(el => el.addEventListener('click', () => navegar(el.dataset.goto, { detalleId: el.dataset.id })));
  }
  cuerpo.querySelectorAll('.pestana').forEach(b => b.addEventListener('click', () => {
    cuerpo.querySelectorAll('.pestana').forEach(x => x.classList.remove('activa'));
    b.classList.add('activa'); pintarTab(b.dataset.tab);
  }));
  pintarTab('proyectos');
}

async function abrirFormCliente(c) {
  abrirModal(c ? 'Editar cliente' : 'Nuevo cliente', `
    <form id="form-cliente" class="form-grid">
      <div class="campo full"><label>Nombre del negocio</label><input name="nombre_negocio" required value="${esc(c?.nombre_negocio)}"></div>
      <div class="campo"><label>Nombre del responsable</label><input name="nombre_responsable" value="${esc(c?.nombre_responsable)}"></div>
      <div class="campo"><label>Tipo de negocio</label><input name="tipo_negocio" value="${esc(c?.tipo_negocio)}"></div>
      <div class="campo"><label>Teléfono</label><input name="telefono" value="${esc(c?.telefono)}"></div>
      <div class="campo"><label>Correo</label><input type="email" name="correo" value="${esc(c?.correo)}"></div>
      <div class="campo full"><label>Dirección</label><input name="direccion" value="${esc(c?.direccion)}"></div>
      <div class="campo"><label>Estado</label>${selectEstado('cliente', c?.estado || 'activo', 'name="estado"')}</div>
      <div class="form-acciones full">
        <button type="button" class="btn" id="cancelar-modal">Cancelar</button>
        <button type="submit" class="btn btn-primario">${c ? 'Guardar cambios' : 'Registrar cliente'}</button>
      </div>
    </form>`);
  document.getElementById('cancelar-modal').addEventListener('click', cerrarModal);
  document.getElementById('form-cliente').addEventListener('submit', async (e) => {
    e.preventDefault();
    const datos = Object.fromEntries(new FormData(e.target));
    try {
      if (c) await api('PUT', '/clientes/' + c.id, datos);
      else await api('POST', '/clientes', datos);
      cerrarModal(); mostrarToast(c ? 'Cliente actualizado' : 'Cliente registrado');
      navegar('clientes', c ? { detalleId: c.id } : {});
    } catch (err) { mostrarToast(err.message, true); }
  });
}

/* =========================================================================
   SERVICIOS (catálogo interno)
   ========================================================================= */
async function renderServicios(cuerpo) {
  document.getElementById('acciones-encabezado').innerHTML = `<button class="btn btn-primario" id="btn-nuevo-servicio">+ Nuevo servicio</button>`;
  document.getElementById('btn-nuevo-servicio').addEventListener('click', () => abrirFormServicio());
  invalidarCache('servicios');
  const servicios = await obtenerServicios();
  cuerpo.innerHTML = `<div class="tabla-envoltura">
    ${!servicios.length ? '<div class="tabla-vacia">No hay servicios en el catálogo.</div>' : `
    <table><thead><tr><th>Servicio</th><th>Precio base</th><th>Duración</th><th>Estado</th><th></th></tr></thead>
    <tbody>${servicios.map(s => `<tr>
      <td><strong>${esc(s.nombre)}</strong><div class="mini-nota">${esc(s.descripcion || '')}</div></td>
      <td class="num">${MXN(s.precio_base)}</td>
      <td>${esc(s.duracion_estimada || '—')}</td>
      <td>${s.estado === 'activo' ? etiqueta('cliente', 'activo') : etiqueta('cliente', 'inactivo')}</td>
      <td style="text-align:right"><button class="btn btn-sm btn-editar-servicio" data-id="${s.id}">Editar</button></td>
    </tr>`).join('')}</tbody></table>`}
  </div>`;
  cuerpo.querySelectorAll('.btn-editar-servicio').forEach(b => b.addEventListener('click', () => {
    abrirFormServicio(servicios.find(s => s.id == b.dataset.id));
  }));
}

async function abrirFormServicio(s) {
  abrirModal(s ? 'Editar servicio' : 'Nuevo servicio', `
    <form id="form-servicio" class="form-grid">
      <div class="campo full"><label>Nombre</label><input name="nombre" required value="${esc(s?.nombre)}"></div>
      <div class="campo full"><label>Descripción</label><textarea name="descripcion">${esc(s?.descripcion)}</textarea></div>
      <div class="campo"><label>Precio base (MXN)</label><input type="number" step="0.01" name="precio_base" required value="${s?.precio_base ?? ''}"></div>
      <div class="campo"><label>Duración estimada</label><input name="duracion_estimada" value="${esc(s?.duracion_estimada)}"></div>
      <div class="campo"><label>Estado</label><select name="estado"><option value="activo" ${s?.estado==='activo'?'selected':''}>Activo</option><option value="inactivo" ${s?.estado==='inactivo'?'selected':''}>Inactivo</option></select></div>
      <div class="form-acciones full">
        <button type="button" class="btn" id="cancelar-modal">Cancelar</button>
        <button type="submit" class="btn btn-primario">${s ? 'Guardar cambios' : 'Crear servicio'}</button>
      </div>
    </form>`);
  document.getElementById('cancelar-modal').addEventListener('click', cerrarModal);
  document.getElementById('form-servicio').addEventListener('submit', async (e) => {
    e.preventDefault();
    const datos = Object.fromEntries(new FormData(e.target));
    try {
      if (s) await api('PUT', '/servicios/' + s.id, datos); else await api('POST', '/servicios', datos);
      cerrarModal(); mostrarToast('Servicio guardado'); navegar('servicios');
    } catch (err) { mostrarToast(err.message, true); }
  });
}

/* =========================================================================
   COTIZACIONES
   ========================================================================= */
async function renderCotizaciones(cuerpo, params) {
  document.getElementById('acciones-encabezado').innerHTML = `<button class="btn btn-primario" id="btn-nueva-cotizacion">+ Nueva cotización</button>`;
  document.getElementById('btn-nueva-cotizacion').addEventListener('click', () => abrirFormCotizacion());

  const lista = await api('GET', '/cotizaciones');
  cuerpo.innerHTML = `<div class="tabla-envoltura">
    ${!lista.length ? '<div class="tabla-vacia">Aún no hay cotizaciones.</div>' : `
    <table><thead><tr><th>#</th><th>Origen</th><th>Fecha</th><th>Total</th><th>Estado</th><th></th></tr></thead>
    <tbody>${lista.map(c => `<tr data-id="${c.id}">
      <td class="num">#${c.id}</td>
      <td>${esc(c.cliente_nombre || c.prospecto_nombre)}${c.cliente_nombre && c.prospecto_nombre ? '' : (c.prospecto_nombre ? ' <span class="mini-nota">(prospecto)</span>' : '')}</td>
      <td>${fecha(c.fecha)}</td>
      <td class="num">${MXN(c.total)}</td>
      <td>${etiqueta('cotizacion', c.estado)}</td>
      <td style="text-align:right">
        <button class="btn btn-sm btn-ver-cotizacion" data-id="${c.id}">Ver</button>
        ${c.estado === 'borrador' || c.estado === 'enviada' ? `
          <button class="btn btn-sm btn-dorado btn-aceptar-cot" data-id="${c.id}">Aceptar</button>
          <button class="btn btn-sm btn-peligro btn-rechazar-cot" data-id="${c.id}">Rechazar</button>` : ''}
      </td>
    </tr>`).join('')}</tbody></table>`}
  </div>`;

  cuerpo.querySelectorAll('.btn-ver-cotizacion').forEach(b => b.addEventListener('click', () => verCotizacion(b.dataset.id)));
  cuerpo.querySelectorAll('.btn-aceptar-cot').forEach(b => b.addEventListener('click', async () => {
    if (!confirm('¿Aceptar esta cotización? Se generará el cliente (si aplica) y el proyecto.')) return;
    try {
      const r = await api('POST', `/cotizaciones/${b.dataset.id}/aceptar`, {});
      mostrarToast(r.mensaje);
      navegar('cotizaciones');
    } catch (err) { mostrarToast(err.message, true); }
  }));
  cuerpo.querySelectorAll('.btn-rechazar-cot').forEach(b => b.addEventListener('click', async () => {
    if (!confirm('¿Marcar esta cotización como rechazada?')) return;
    await api('POST', `/cotizaciones/${b.dataset.id}/rechazar`, {});
    mostrarToast('Cotización marcada como rechazada'); navegar('cotizaciones');
  }));

  if (params.abrirNueva) abrirFormCotizacion(params.prefill);
}

async function verCotizacion(id) {
  const c = await api('GET', '/cotizaciones/' + id);
  abrirModal(`Cotización #${c.id}`, `
    <div class="lista-lineas">
      ${c.detalle.map(d => `<div class="linea-item">
        <div class="izq"><strong>${esc(d.servicio_nombre)}</strong><span class="sub">${d.cantidad} × ${MXN(d.precio_unitario)}</span></div>
        <span class="num">${MXN(d.subtotal)}</span>
      </div>`).join('')}
    </div>
    <div class="total-box">
      <div class="item"><div class="label">Descuento</div><div class="valor">${MXN(c.descuento)}</div></div>
      <div class="item"><div class="label">Total</div><div class="valor">${MXN(c.total)}</div></div>
    </div>
    ${c.observaciones ? `<p class="mini-nota" style="margin-top:14px">${esc(c.observaciones)}</p>` : ''}
    <div class="form-acciones"><button class="btn" id="cancelar-modal">Cerrar</button></div>
  `);
  document.getElementById('cancelar-modal').addEventListener('click', cerrarModal);
}

async function abrirFormCotizacion(prefill = {}) {
  const servicios = (await obtenerServicios()).filter(s=>s.estado==='activo'||prefill.detalle?.some(d=>String(d.servicio_id)===String(s.id)));
  let prospectos = [], clientes = [];
  if (prefill.prospecto_id) {
    prospectos = [await api('GET', '/prospectos/' + prefill.prospecto_id)];
  } else {
    prospectos = await api('GET', '/prospectos');
    prospectos = prospectos.filter(p => p.estado !== 'cliente' && p.estado !== 'descartado');
  }
  clientes = await api('GET', '/clientes');

  let lineas = prefill.detalle ? prefill.detalle.map(d=>({servicio_id:d.servicio_id,cantidad:Number(d.cantidad),precio_unitario:Number(d.precio_unitario)})) : [{ servicio_id: '', cantidad: 1, precio_unitario: 0 }];

  abrirModal(prefill.id ? 'Editar cotización' : 'Nueva cotización', `
    <form id="form-cotizacion">
      <div class="chip-cotizacion-selector">
        <div class="campo" style="flex:1"><label>Origen</label>
          <select id="cot-tipo-origen" ${prefill.id?'disabled':''}>
            <option value="prospecto" ${prefill.prospecto_id ? 'selected' : ''}>Prospecto</option>
            <option value="cliente" ${prefill.cliente_id?'selected':''}>Cliente ya existente</option>
          </select>
        </div>
        <div class="campo" style="flex:2" id="cot-origen-select"></div>
      </div>

      <div id="cot-lineas" style="margin:16px 0"></div>
      <button type="button" class="btn btn-sm" id="cot-add-linea">+ Agregar servicio</button>

      <div class="form-grid" style="margin-top:18px">
        <div class="campo"><label>Descuento (MXN)</label><input type="number" step="0.01" min="0" id="cot-descuento" value="${Number(prefill.descuento||0)}"></div>
        <div class="campo"><label>Vigencia de la propuesta</label><input type="date" id="cot-vigencia" value="${esc(prefill.vigencia_hasta||'')}"></div><div class="campo"><label>Costo interno estimado (MXN)</label><input type="number" step="0.01" min="0" id="cot-costo" value="${Number(prefill.costo_estimado||0)}"><span class="mini-nota">No aparece en la propuesta al cliente.</span></div><div class="campo full"><label>Observaciones / alcance</label><textarea id="cot-observaciones">${esc(prefill.observaciones||'')}</textarea></div>
      </div>
      <div class="total-box"><div class="item"><div class="label">Total estimado</div><div class="valor" id="cot-total-preview">$0</div></div><div class="item"><div class="label">Margen estimado (interno)</div><div class="valor" id="cot-margen-preview">$0</div></div></div>
      <div class="form-acciones">
        <button type="button" class="btn" id="cancelar-modal">Cancelar</button>
        <button type="submit" class="btn btn-primario">Guardar cotización (borrador)</button>
      </div>
    </form>`);

  function pintarOrigenSelect() {
    const tipo = document.getElementById('cot-tipo-origen').value;
    const box = document.getElementById('cot-origen-select');
    if (tipo === 'prospecto') {
      box.innerHTML = `<label style="font-size:12px;font-weight:600;color:var(--ink-soft)">Prospecto</label>
        <select id="cot-origen-id" ${prefill.id?'disabled':''}>${prospectos.map(p => `<option value="${p.id}" ${String(p.id)===String(prefill.prospecto_id)?'selected':''}>${esc(p.nombre_negocio)}</option>`).join('') || '<option value="">— No hay prospectos activos —</option>'}</select>`;
    } else {
      box.innerHTML = `<label style="font-size:12px;font-weight:600;color:var(--ink-soft)">Cliente</label>
        <select id="cot-origen-id" ${prefill.id?'disabled':''}>${clientes.map(c => `<option value="${c.id}" ${String(c.id)===String(prefill.cliente_id)?'selected':''}>${esc(c.nombre_negocio)}</option>`).join('') || '<option value="">— No hay clientes —</option>'}</select>`;
    }
  }
  document.getElementById('cot-tipo-origen').addEventListener('change', pintarOrigenSelect);
  pintarOrigenSelect();

  function pintarLineas() {
    document.getElementById('cot-lineas').innerHTML = lineas.map((l, i) => `
      <div class="chip-cotizacion-selector" data-idx="${i}">
        <div class="campo" style="flex:2"><label>Servicio</label>
          <select class="linea-servicio">
            <option value="">— Selecciona —</option>
            ${servicios.map(s => `<option value="${s.id}" data-precio="${s.precio_base}" ${String(s.id)===String(l.servicio_id)?'selected':''}>${esc(s.nombre)}</option>`).join('')}
          </select></div>
        <div class="campo" style="flex:0.6"><label>Cant.</label><input type="number" min="1" class="linea-cantidad" value="${l.cantidad}"></div>
        <div class="campo" style="flex:1"><label>Precio unit.</label><input type="number" step="0.01" min="0" class="linea-precio" value="${l.precio_unitario}"></div>
        <button type="button" class="btn btn-sm btn-peligro linea-quitar" ${lineas.length === 1 ? 'disabled' : ''}>✕</button>
      </div>`).join('');

    document.querySelectorAll('.linea-servicio').forEach((sel, i) => sel.addEventListener('change', () => {
      lineas[i].servicio_id = sel.value;
      const precio = sel.selectedOptions[0]?.dataset.precio;
      if (precio) { lineas[i].precio_unitario = Number(precio); pintarLineas(); }
      actualizarTotal();
    }));
    document.querySelectorAll('.linea-cantidad').forEach((inp, i) => inp.addEventListener('input', () => { lineas[i].cantidad = Number(inp.value) || 1; actualizarTotal(); }));
    document.querySelectorAll('.linea-precio').forEach((inp, i) => inp.addEventListener('input', () => { lineas[i].precio_unitario = Number(inp.value) || 0; actualizarTotal(); }));
    document.querySelectorAll('.linea-quitar').forEach((btn, i) => btn.addEventListener('click', () => { lineas.splice(i, 1); pintarLineas(); actualizarTotal(); }));
  }
  function actualizarTotal() {
    const desc = Number(document.getElementById('cot-descuento').value) || 0;
    const subtotal = lineas.reduce((a, l) => a + (l.cantidad * l.precio_unitario), 0);
    document.getElementById('cot-total-preview').textContent = MXN(Math.max(subtotal - desc, 0));
    document.getElementById('cot-margen-preview').textContent = MXN(Math.max(subtotal-desc,0)-Number(document.getElementById('cot-costo').value||0));
  }
  pintarLineas(); actualizarTotal();
  document.getElementById('cot-add-linea').addEventListener('click', () => { lineas.push({ servicio_id: '', cantidad: 1, precio_unitario: 0 }); pintarLineas(); });
  document.getElementById('cot-descuento').addEventListener('input', actualizarTotal);
  document.getElementById('cot-costo').addEventListener('input', actualizarTotal);
  document.getElementById('cancelar-modal').addEventListener('click', cerrarModal);

  document.getElementById('form-cotizacion').addEventListener('submit', async (e) => {
    e.preventDefault();
    const tipo = document.getElementById('cot-tipo-origen').value;
    const origenId = document.getElementById('cot-origen-id').value;
    if (!origenId) return mostrarToast('Selecciona un prospecto o cliente de origen', true);
    const detalleValido = lineas.filter(l => l.servicio_id && l.cantidad > 0);
    if (!detalleValido.length) return mostrarToast('Agrega al menos un servicio válido', true);

    const payload = {
      [tipo === 'prospecto' ? 'prospecto_id' : 'cliente_id']: Number(origenId),
      descuento: Number(document.getElementById('cot-descuento').value) || 0,
      observaciones: document.getElementById('cot-observaciones').value,
      vigencia_hasta: document.getElementById('cot-vigencia').value || null,
      costo_estimado: Number(document.getElementById('cot-costo').value)||0,
      detalle: detalleValido.map(l => ({ servicio_id: Number(l.servicio_id), cantidad: Number(l.cantidad), precio_unitario: Number(l.precio_unitario) }))
    };
    try {
      await api(prefill.id?'PUT':'POST', '/cotizaciones'+(prefill.id?'/'+prefill.id:''), payload);
      cerrarModal(); mostrarToast('Cotización creada como borrador');
      navegar('cotizaciones');
    } catch (err) { mostrarToast(err.message, true); }
  });
}

/* =========================================================================
   PROYECTOS
   ========================================================================= */
async function renderProyectos(cuerpo, params) {
  if (params.detalleId) return renderFichaProyecto(cuerpo, params.detalleId);

  const lista = await api('GET', '/proyectos');
  cuerpo.innerHTML = `
    <div class="barra-filtros">
      <select id="filtro-estado-proyecto">
        <option value="">Todos los estados</option>
        ${Object.entries(ETQ.proyecto).map(([k, [t]]) => `<option value="${k}">${t}</option>`).join('')}
      </select>
    </div>
    <div class="tabla-envoltura">${tablaProyectos(lista)}</div>`;
  document.getElementById('filtro-estado-proyecto').addEventListener('change', async (e) => {
    const l = await api('GET', '/proyectos' + (e.target.value ? `?estado=${e.target.value}` : ''));
    cuerpo.querySelector('.tabla-envoltura').innerHTML = tablaProyectos(l);
    adjuntarClicProyectos(cuerpo);
  });
  adjuntarClicProyectos(cuerpo);
}
function tablaProyectos(lista) {
  if (!lista.length) return '<div class="tabla-vacia">No hay proyectos todavía.</div>';
  return `<table><thead><tr><th>Proyecto</th><th>Cliente</th><th>Responsable</th><th>Avance</th><th>Entrega est.</th><th>Estado</th></tr></thead>
  <tbody>${lista.map(p => `<tr class="fila-clic" data-id="${p.id}">
    <td class="num">#${p.id}</td>
    <td><strong>${esc(p.cliente_nombre)}</strong></td>
    <td>${esc(p.responsable_nombre || '—')}</td>
    <td><div class="barra-avance-envoltura"><div class="barra-avance"><div class="barra-avance-relleno" style="width:${p.porcentaje_avance}%"></div></div><span class="barra-avance-texto">${p.porcentaje_avance}%</span></div></td>
    <td>${fecha(p.fecha_entrega_estimada)}</td>
    <td>${etiqueta('proyecto', p.estado)}</td>
  </tr>`).join('')}</tbody></table>`;
}
function adjuntarClicProyectos(cuerpo) {
  cuerpo.querySelectorAll('.fila-clic').forEach(tr => tr.addEventListener('click', () => navegar('proyectos', { detalleId: tr.dataset.id })));
}

async function renderFichaProyecto(cuerpo, id) {
  const p = await api('GET', '/proyectos/' + id);
  const usuarios = await obtenerUsuarios();

  document.getElementById('acciones-encabezado').innerHTML = `<button class="btn" id="btn-volver-proyectos">← Volver</button>`;
  document.getElementById('btn-volver-proyectos').addEventListener('click', () => navegar('proyectos'));

  cuerpo.innerHTML = `
    <div class="ficha-encabezado">
      <div>
        <div class="ficha-titulo">Proyecto #${p.id} · ${esc(p.cliente_nombre)}</div>
        <div class="ficha-meta">Inicio: ${fecha(p.fecha_inicio)} · Entrega estimada: ${fecha(p.fecha_entrega_estimada)}</div>
      </div>
      <div style="display:flex;gap:10px;align-items:center">
        <div class="barra-avance-envoltura" style="min-width:140px"><div class="barra-avance"><div class="barra-avance-relleno" style="width:${p.porcentaje_avance}%"></div></div><span class="barra-avance-texto">${p.porcentaje_avance}%</span></div>
        ${selectEstado('proyecto', p.estado, 'id="sel-estado-proyecto"')}
      </div>
    </div>
    <p class="mini-nota" style="margin:-10px 0 18px">Avance ponderado por tareas: pendiente 0%, en proceso 50%, completada 100%. El estado es independiente.</p>

    <div class="datos-grid">
      <div class="dato-item"><div class="dato-label">Responsable</div><div class="dato-valor" id="dato-responsable">${esc(p.responsable_nombre || '— Sin asignar —')}</div></div>
      <div class="dato-item"><div class="dato-label">Monto total</div><div class="dato-valor">${MXN(p.resumen_pago.monto_total)}</div></div>
      <div class="dato-item"><div class="dato-label">Pagado</div><div class="dato-valor">${MXN(p.resumen_pago.monto_pagado)}</div></div>
      <div class="dato-item"><div class="dato-label">Saldo pendiente</div><div class="dato-valor" style="color:${p.resumen_pago.saldo_pendiente > 0 ? 'var(--danger)' : 'var(--ok)'}">${MXN(p.resumen_pago.saldo_pendiente)}</div></div>
    </div>

    <div class="pestanas">
      <button class="pestana activa" data-tab="servicios">Servicios contratados</button>
      <button class="pestana" data-tab="tareas">Tareas (${p.tareas.length})</button>
      <button class="pestana" data-tab="pagos">Pagos (${p.pagos.length})</button>
      <button class="pestana" data-tab="notas">Notas</button>
    </div>
    <div id="tab-cuerpo"></div>`;

  // Estado del proyecto (independiente del avance)
  document.getElementById('sel-estado-proyecto').addEventListener('change', async (e) => {
    const anterior=p.estado;
    try { await api('PUT', `/proyectos/${p.id}`, { estado: e.target.value }); p.estado=e.target.value; mostrarToast('Estado del proyecto actualizado'); } catch(err) { e.target.value=anterior; mostrarToast(err.message,true); }
  });

  function pintarServicios() {
    document.getElementById('tab-cuerpo').innerHTML = `
      <div class="lista-lineas">
        ${p.servicios.map(s => `<div class="linea-item">
          <div class="izq"><strong>${esc(s.servicio_nombre)}</strong><span class="sub">${s.cantidad} × ${MXN(s.precio)} = ${MXN(s.cantidad * s.precio)}</span></div>
          <div style="display:flex;gap:8px;align-items:center">
            ${selectEstado('psrv', s.estado, `data-ps-id="${s.id}" class="sel-estado-ps"`)}
          </div>
        </div>`).join('')}
      </div>`;
    document.querySelectorAll('.sel-estado-ps').forEach(sel => sel.addEventListener('change', async () => {
      await api('PUT', `/proyectos/${p.id}/servicios/${sel.dataset.psId}`, { estado: sel.value });
      mostrarToast('Servicio actualizado');
    }));
  }

  function pintarTareas() {
    document.getElementById('tab-cuerpo').innerHTML = `
      <button class="btn btn-sm" id="btn-nueva-tarea" style="margin-bottom:12px">+ Nueva tarea</button>
      <div class="lista-lineas">
        ${p.tareas.length ? p.tareas.map(t => `<div class="linea-item">
          <div class="izq"><strong>${esc(String(t.nombre).replace(/^SIMULACIÓN · /, ''))}</strong>${t.descripcion?`<span class="sub">${esc(t.descripcion)}</span>`:''}<span class="sub">${esc(t.responsable_nombre || 'Sin asignar')} · ${etiqueta('prioridad', t.prioridad)} ${t.fecha_limite ? '· vence ' + fecha(t.fecha_limite) : ''}</span></div>
          ${selectEstado('tarea', t.estado, `data-tarea-id="${t.id}" class="sel-estado-tarea"`)}
        </div>`).join('') : '<p class="mini-nota">Sin tareas registradas. El avance del proyecto se mantendrá en 0% hasta que agregues tareas.</p>'}
      </div>`;
    document.getElementById('btn-nueva-tarea').addEventListener('click', () => abrirFormTarea(null, p.id, () => navegar('proyectos', { detalleId: p.id })));
    document.querySelectorAll('.sel-estado-tarea').forEach(sel => sel.addEventListener('change', async () => {
      await api('PUT', `/tareas/${sel.dataset.tareaId}`, { estado: sel.value });
      mostrarToast('Tarea actualizada — recalculando avance');
      navegar('proyectos', { detalleId: p.id });
    }));
  }

  function pintarPagos() {
    document.getElementById('tab-cuerpo').innerHTML = `
      <button class="btn btn-sm btn-dorado" id="btn-nuevo-pago" style="margin-bottom:12px">+ Registrar pago</button>
      <div class="lista-lineas">
        ${p.pagos.length ? p.pagos.map(pg => `<div class="linea-item">
          <div class="izq"><strong>${MXN(pg.monto)}</strong><span class="sub">${esc(pg.metodo_pago || 'Método no especificado')} · ${fecha(pg.fecha_pago)}</span></div>
        </div>`).join('') : '<p class="mini-nota">Sin pagos registrados.</p>'}
      </div>`;
    document.getElementById('btn-nuevo-pago').addEventListener('click', () => abrirFormPago(p.id, () => navegar('proyectos', { detalleId: p.id })));
  }

  function pintarNotas() {
    document.getElementById('tab-cuerpo').innerHTML = `
      <div class="campo"><label>Notas del proyecto</label><textarea id="notas-proyecto" style="min-height:140px">${esc(p.notas)}</textarea></div>
      <div class="campo" style="margin-top:10px"><label>Responsable</label><select id="resp-proyecto">${opcionesUsuarios(usuarios, p.responsable_id)}</select></div>
      <div class="campo" style="margin-top:10px"><label>Fecha estimada de entrega</label><input type="date" id="entrega-proyecto" value="${p.fecha_entrega_estimada || ''}"></div>
      <button class="btn btn-primario btn-sm" id="btn-guardar-notas" style="margin-top:14px">Guardar</button>`;
    document.getElementById('btn-guardar-notas').addEventListener('click', async () => {
      try { await api('PUT', `/proyectos/${p.id}`, {
        notas: document.getElementById('notas-proyecto').value,
        responsable_id: document.getElementById('resp-proyecto').value || null,
        fecha_entrega_estimada: document.getElementById('entrega-proyecto').value || null,
        estado: p.estado
      });
      mostrarToast('Proyecto actualizado');
      navegar('proyectos', { detalleId: p.id }); } catch(err){mostrarToast(err.message,true);}
    });
  }

  const TABS = { servicios: pintarServicios, tareas: pintarTareas, pagos: pintarPagos, notas: pintarNotas };
  cuerpo.querySelectorAll('.pestana').forEach(b => b.addEventListener('click', () => {
    cuerpo.querySelectorAll('.pestana').forEach(x => x.classList.remove('activa'));
    b.classList.add('activa'); TABS[b.dataset.tab]();
  }));
  pintarServicios();
}

/* =========================================================================
   TAREAS (vista global)
   ========================================================================= */
async function renderTareas(cuerpo) {
  document.getElementById('acciones-encabezado').innerHTML = `<button class="btn btn-primario" id="btn-nueva-tarea-global">+ Nueva tarea</button>`;
  document.getElementById('btn-nueva-tarea-global').addEventListener('click', () => abrirFormTarea(null, null, () => navegar('tareas')));

  const tareas = await api('GET', '/tareas');
  cuerpo.innerHTML = `<div class="tabla-envoltura">
    ${!tareas.length ? '<div class="tabla-vacia">No hay tareas registradas.</div>' : `
    <table><thead><tr><th>Tarea</th><th>Proyecto</th><th>Responsable</th><th>Prioridad</th><th>Vence</th><th>Estado</th></tr></thead>
    <tbody>${tareas.map(t => `<tr data-id="${t.id}">
      <td><strong>${esc(t.nombre)}</strong></td>
      <td>${t.proyecto_id ? `<a class="ir-proyecto" data-id="${t.proyecto_id}" style="color:var(--info);cursor:pointer">Proyecto #${t.proyecto_id}</a>` : '<span class="mini-nota">General</span>'}</td>
      <td>${esc(t.responsable_nombre || '—')}</td>
      <td>${etiqueta('prioridad', t.prioridad)}</td>
      <td>${fecha(t.fecha_limite)}</td>
      <td>${selectEstado('tarea', t.estado, `data-tarea-id="${t.id}" class="sel-estado-tarea-global"`)}</td>
    </tr>`).join('')}</tbody></table>`}
  </div>`;
  cuerpo.querySelectorAll('.sel-estado-tarea-global').forEach(sel => sel.addEventListener('change', async () => {
    await api('PUT', `/tareas/${sel.dataset.tareaId}`, { estado: sel.value });
    mostrarToast('Tarea actualizada');
  }));
  cuerpo.querySelectorAll('.ir-proyecto').forEach(a => a.addEventListener('click', () => navegar('proyectos', { detalleId: a.dataset.id })));
}

async function abrirFormTarea(t, proyectoIdFijo, alGuardar) {
  const usuarios = await obtenerUsuarios();
  let proyectos = [];
  if (!proyectoIdFijo) proyectos = await api('GET', '/proyectos');

  abrirModal(t ? 'Editar tarea' : 'Nueva tarea', `
    <form id="form-tarea" class="form-grid">
      <div class="campo full"><label>Nombre de la tarea</label><input name="nombre" required value="${esc(t?.nombre)}"></div>
      <div class="campo full"><label>Descripción</label><textarea name="descripcion">${esc(t?.descripcion)}</textarea></div>
      ${proyectoIdFijo ? `<input type="hidden" name="proyecto_id" value="${proyectoIdFijo}">` : `
      <div class="campo full"><label>Proyecto (opcional — vacío para tarea general)</label>
        <select name="proyecto_id"><option value="">— Tarea general —</option>${proyectos.map(p => `<option value="${p.id}" ${String(p.id)===String(t?.proyecto_id)?'selected':''}>#${p.id} · ${esc(p.cliente_nombre)}</option>`).join('')}</select></div>`}
      <div class="campo"><label>Responsable</label><select name="responsable_id">${opcionesUsuarios(usuarios, t?.responsable_id)}</select></div>
      <div class="campo"><label>Prioridad</label><select name="prioridad"><option value="baja" ${t?.prioridad==='baja'?'selected':''}>Baja</option><option value="media" ${!t||t?.prioridad==='media'?'selected':''}>Media</option><option value="alta" ${t?.prioridad==='alta'?'selected':''}>Alta</option></select></div>
      <div class="campo"><label>Fecha límite</label><input type="date" name="fecha_limite" value="${t?.fecha_limite || ''}"></div>
      <div class="campo"><label>Estado</label>${selectEstado('tarea',t?.estado||'pendiente','name="estado"')}</div><div class="campo"><label>Peso (para el % de avance)</label><input type="number" step="0.1" min="0.1" name="peso" value="${t?.peso ?? 1}"></div>
      <div class="form-acciones full">
        <button type="button" class="btn" id="cancelar-modal">Cancelar</button>
        <button type="submit" class="btn btn-primario">${t ? 'Guardar cambios' : 'Crear tarea'}</button>
      </div>
    </form>`);
  document.getElementById('cancelar-modal').addEventListener('click', cerrarModal);
  document.getElementById('form-tarea').addEventListener('submit', async (e) => {
    e.preventDefault();
    const datos = Object.fromEntries(new FormData(e.target));
    if (datos.proyecto_id === '') datos.proyecto_id = null;
    try {
      if (t) await api('PUT', '/tareas/' + t.id, datos); else await api('POST', '/tareas', datos);
      cerrarModal(); mostrarToast('Tarea guardada');
      alGuardar && alGuardar();
    } catch (err) { mostrarToast(err.message, true); }
  });
}

/* =========================================================================
   PAGOS (vista global + formulario)
   ========================================================================= */
async function renderPagos(cuerpo) {
  const pagos = await api('GET', '/pagos');
  cuerpo.innerHTML = `<div class="tabla-envoltura">
    ${!pagos.length ? '<div class="tabla-vacia">No hay pagos registrados.</div>' : `
    <table><thead><tr><th>Cliente</th><th>Proyecto</th><th>Monto</th><th>Método</th><th>Fecha</th></tr></thead>
    <tbody>${pagos.map(pg => `<tr class="fila-clic" data-id="${pg.proyecto_ref}">
      <td><strong>${esc(pg.cliente_nombre)}</strong></td>
      <td class="num">#${pg.proyecto_ref}</td>
      <td class="num">${MXN(pg.monto)}</td>
      <td>${esc(pg.metodo_pago || '—')}</td>
      <td>${fecha(pg.fecha_pago)}</td>
    </tr>`).join('')}</tbody></table>`}
  </div>`;
  cuerpo.querySelectorAll('.fila-clic').forEach(tr => tr.addEventListener('click', () => navegar('proyectos', { detalleId: tr.dataset.id })));
}

async function abrirFormPago(proyectoId, alGuardar) {
  abrirModal('Registrar pago', `
    <form id="form-pago" class="form-grid">
      <input type="hidden" name="proyecto_id" value="${proyectoId}">
      <div class="campo"><label>Monto (MXN)</label><input type="number" min="0.01" step="0.01" name="monto" required></div>
      <div class="campo"><label>Fecha de pago</label><input type="date" name="fecha_pago" value="${HOY()}"></div>
      <div class="campo full"><label>Método de pago</label><input name="metodo_pago" placeholder="Transferencia, efectivo, tarjeta…"></div>
      <div class="campo full"><label>Enlace al comprobante (opcional)</label><input name="comprobante_url" type="url"></div><div class="campo full"><label>Notas</label><textarea name="notas"></textarea></div>
      <div class="form-acciones full">
        <button type="button" class="btn" id="cancelar-modal">Cancelar</button>
        <button type="submit" class="btn btn-primario">Registrar pago</button>
      </div>
    </form>`);
  document.getElementById('cancelar-modal').addEventListener('click', cerrarModal);
  document.getElementById('form-pago').addEventListener('submit', async (e) => {
    e.preventDefault();
    const datos = Object.fromEntries(new FormData(e.target));
    try {
      await api('POST', '/pagos', datos);
      cerrarModal(); mostrarToast('Pago registrado');
      alGuardar && alGuardar();
    } catch (err) { mostrarToast(err.message, true); }
  });
}

/* =========================================================================
   SOPORTE
   ========================================================================= */
async function renderSoporte(cuerpo) {
  document.getElementById('acciones-encabezado').innerHTML = `<button class="btn btn-primario" id="btn-nueva-solicitud">+ Nueva solicitud</button>`;
  document.getElementById('btn-nueva-solicitud').addEventListener('click', () => abrirFormSoporte());

  const lista = await api('GET', '/soporte');
  cuerpo.innerHTML = `<div class="tabla-envoltura">
    ${!lista.length ? '<div class="tabla-vacia">No hay solicitudes de soporte.</div>' : `
    <table><thead><tr><th>Cliente</th><th>Solicitud</th><th>Prioridad</th><th>Responsable</th><th>Fecha</th><th>Estado</th></tr></thead>
    <tbody>${lista.map(s => `<tr data-id="${s.id}">
      <td><strong>${esc(s.cliente_nombre)}</strong></td>
      <td>${esc(s.problema_solicitud.slice(0, 70))}</td>
      <td>${etiqueta('prioridad', s.prioridad)}</td>
      <td>${esc(s.responsable_nombre || '—')}</td>
      <td>${fecha(s.fecha)}</td>
      <td style="min-width:150px">${selectEstado('soporte', s.estado, `data-id="${s.id}" class="sel-estado-soporte"`)}</td>
    </tr>`).join('')}</tbody></table>`}
  </div>`;
  cuerpo.querySelectorAll('.sel-estado-soporte').forEach(sel => sel.addEventListener('change', async () => {
    if (sel.value === 'resuelta' || sel.value === 'cerrada') {
      const solucion = prompt('Describe brevemente la solución aplicada (opcional):') || '';
      await api('PUT', `/soporte/${sel.dataset.id}`, { estado: sel.value, solucion_aplicada: solucion });
    } else {
      await api('PUT', `/soporte/${sel.dataset.id}`, { estado: sel.value });
    }
    mostrarToast('Solicitud actualizada');
  }));
}

async function abrirFormSoporte() {
  const [clientes,usuarios,proyectos] = await Promise.all([api('GET','/clientes'),obtenerUsuarios(),api('GET','/proyectos')]);
  abrirModal('Nueva solicitud de soporte', `
    <form id="form-soporte" class="form-grid">
      <div class="campo full"><label>Cliente</label>
        <select name="cliente_id" required><option value="">— Selecciona —</option>${clientes.map(c => `<option value="${c.id}">${esc(c.nombre_negocio)}</option>`).join('')}</select></div>
      <div class="campo full"><label>Proyecto asociado (opcional)</label><select name="proyecto_id" id="soporte-proyecto"><option value="">Sin proyecto</option></select></div><div class="campo full"><label>Problema o solicitud</label><textarea name="problema_solicitud" required></textarea></div>
      <div class="campo"><label>Prioridad</label><select name="prioridad"><option value="baja">Baja</option><option value="media" selected>Media</option><option value="alta">Alta</option><option value="urgente">Urgente</option></select></div>
      <div class="campo"><label>Responsable</label><select name="responsable_id">${opcionesUsuarios(usuarios)}</select></div>
      <div class="form-acciones full">
        <button type="button" class="btn" id="cancelar-modal">Cancelar</button>
        <button type="submit" class="btn btn-primario">Registrar solicitud</button>
      </div>
    </form>`);
  document.getElementById('cancelar-modal').addEventListener('click', cerrarModal);
  document.querySelector('#form-soporte [name=cliente_id]').addEventListener('change', e=>{document.getElementById('soporte-proyecto').innerHTML='<option value="">Sin proyecto</option>'+proyectos.filter(p=>String(p.cliente_id)===e.target.value).map(p=>`<option value="${p.id}">#${p.id} · ${esc(p.cliente_nombre)}</option>`).join('');});
  document.getElementById('form-soporte').addEventListener('submit', async (e) => {
    e.preventDefault();
    const datos = Object.fromEntries(new FormData(e.target));
    try {
      await api('POST', '/soporte', datos);
      cerrarModal(); mostrarToast('Solicitud registrada'); navegar('soporte');
    } catch (err) { mostrarToast(err.message, true); }
  });
}

/* =========================================================================
   RECURSOS DIGITALES
   ========================================================================= */
async function renderRecursos(cuerpo) {
  document.getElementById('acciones-encabezado').innerHTML = `<button class="btn btn-primario" id="btn-nuevo-recurso">+ Nuevo recurso</button>`;
  document.getElementById('btn-nuevo-recurso').addEventListener('click', () => abrirFormRecurso());

  const lista = await api('GET', '/recursos');
  cuerpo.innerHTML = `<div class="tabla-envoltura">
    ${!lista.length ? '<div class="tabla-vacia">No hay recursos digitales registrados.</div>' : `
    <table><thead><tr><th>Recurso</th><th>Cliente</th><th>Tipo</th><th>Renovación</th><th>Costo</th><th>Vigencia</th><th></th></tr></thead>
    <tbody>${lista.map(r => `<tr data-id="${r.id}">
      <td><strong>${esc(r.nombre)}</strong><div class="mini-nota">${esc(r.proveedor || '')}</div></td>
      <td>${esc(r.cliente_nombre || '—')}</td>
      <td>${esc(r.tipo)}</td>
      <td>${fecha(r.fecha_renovacion)}</td>
      <td class="num">${MXN(r.costo)} <span class="mini-nota">/${r.periodicidad === 'unica_vez' ? 'única vez' : r.periodicidad}</span></td>
      <td>${etiqueta('renovacion', r.estado_renovacion)}</td>
      <td style="text-align:right"><button class="btn btn-sm btn-editar-recurso" data-id="${r.id}">Editar</button></td>
    </tr>`).join('')}</tbody></table>`}
  </div>`;
  cuerpo.querySelectorAll('.btn-editar-recurso').forEach(b => b.addEventListener('click', () => {
    abrirFormRecurso(lista.find(r => r.id == b.dataset.id));
  }));
}

async function abrirFormRecurso(r) {
  const clientes = await api('GET', '/clientes');
  abrirModal(r ? 'Editar recurso' : 'Nuevo recurso digital', `
    <form id="form-recurso" class="form-grid">
      <div class="campo full"><label>Nombre</label><input name="nombre" required value="${esc(r?.nombre)}" placeholder="Ej. dominio-cliente.com"></div>
      <div class="campo"><label>Tipo</label>
        <select name="tipo">
          ${['dominio','hosting','licencia','suscripcion','servicio_externo'].map(t => `<option value="${t}" ${r?.tipo===t?'selected':''}>${t.replace('_',' ')}</option>`).join('')}
        </select></div>
      <div class="campo"><label>Cliente</label>
        <select name="cliente_id"><option value="">—</option>${clientes.map(c => `<option value="${c.id}" ${c.id===r?.cliente_id?'selected':''}>${esc(c.nombre_negocio)}</option>`).join('')}</select></div>
      <div class="campo"><label>Proveedor</label><input name="proveedor" value="${esc(r?.proveedor)}"></div>
      <div class="campo"><label>Fecha de renovación</label><input type="date" name="fecha_renovacion" value="${r?.fecha_renovacion || ''}"></div>
      <div class="campo"><label>Costo (MXN)</label><input type="number" step="0.01" name="costo" value="${r?.costo ?? 0}"></div>
      <div class="campo"><label>Periodicidad</label>
        <select name="periodicidad"><option value="mensual" ${r?.periodicidad==='mensual'?'selected':''}>Mensual</option><option value="anual" ${!r||r?.periodicidad==='anual'?'selected':''}>Anual</option><option value="unica_vez" ${r?.periodicidad==='unica_vez'?'selected':''}>Única vez</option></select></div>
      <div class="campo full"><label>Notas</label><textarea name="notas">${esc(r?.notas)}</textarea></div>
      <div class="form-acciones full">
        <button type="button" class="btn" id="cancelar-modal">Cancelar</button>
        <button type="submit" class="btn btn-primario">${r ? 'Guardar cambios' : 'Registrar recurso'}</button>
      </div>
    </form>`);
  document.getElementById('cancelar-modal').addEventListener('click', cerrarModal);
  document.getElementById('form-recurso').addEventListener('submit', async (e) => {
    e.preventDefault();
    const datos = Object.fromEntries(new FormData(e.target));
    if (datos.cliente_id === '') datos.cliente_id = null;
    try {
      if (r) await api('PUT', '/recursos/' + r.id, datos); else await api('POST', '/recursos', datos);
      cerrarModal(); mostrarToast('Recurso guardado'); navegar('recursos');
    } catch (err) { mostrarToast(err.message, true); }
  });
}

/* =========================================================================
   EQUIPO
   ========================================================================= */
async function renderEquipo(cuerpo) {
  const esAdmin = ESTADO.usuario.rol === 'Admin';
  if (esAdmin) {
    document.getElementById('acciones-encabezado').innerHTML = `<button class="btn btn-primario" id="btn-nuevo-usuario">+ Nuevo integrante</button>`;
    document.getElementById('btn-nuevo-usuario').addEventListener('click', () => abrirFormUsuario());
  }
  invalidarCache('usuarios');
  const usuarios = await obtenerUsuarios();
  cuerpo.innerHTML = `<div class="tabla-envoltura">
    <table><thead><tr><th>Nombre</th><th>Puesto</th><th>Rol</th><th>Correo</th><th>Estado</th>${esAdmin ? '<th></th>' : ''}</tr></thead>
    <tbody>${usuarios.map(u => `<tr>
      <td><strong>${esc(u.nombre)}</strong></td>
      <td>${esc(u.puesto || '—')}</td>
      <td><span class="etiqueta etiqueta-info">${esc(u.rol)}</span></td>
      <td>${esc(u.correo)}</td>
      <td>${u.activo ? etiqueta('cliente','activo') : etiqueta('cliente','inactivo')}</td>
      ${esAdmin ? `<td style="text-align:right"><button class="btn btn-sm btn-editar-usuario" data-id="${u.id}">Editar</button></td>` : ''}
    </tr>`).join('')}</tbody></table>
  </div>`;
  if (esAdmin) {
    cuerpo.querySelectorAll('.btn-editar-usuario').forEach(b => b.addEventListener('click', () => {
      abrirFormUsuario(usuarios.find(u => u.id == b.dataset.id));
    }));
  }
}

async function abrirFormUsuario(u) {
  const roles = await api('GET', '/usuarios/roles');
  abrirModal(u ? `Editar integrante: ${u.nombre}` : 'Nuevo integrante del equipo', `
    <form id="form-usuario" class="form-grid">
      <div class="campo full"><label>Nombre completo</label><input name="nombre" required value="${esc(u?.nombre)}"></div>
      <div class="campo"><label>Correo</label><input type="email" name="correo" required value="${esc(u?.correo)}"></div>
      <div class="campo"><label>${u ? 'Nueva contraseña (déjalo vacío para no cambiarla)' : 'Contraseña inicial'}</label>
        <input type="password" name="password" ${u ? '' : 'required'} minlength="12" placeholder="${u ? '••••••••' : ''}"></div>
      <div class="campo"><label>Puesto</label><input name="puesto" value="${esc(u?.puesto)}"></div>
      <div class="campo"><label>Rol</label><select name="rol_id">${roles.map(r => `<option value="${r.id}" ${r.id === u?.rol_id ? 'selected' : ''}>${esc(r.nombre)}</option>`).join('')}</select></div>
      ${u ? `<div class="campo"><label>Estado de la cuenta</label>
        <select name="activo"><option value="true" ${u.activo ? 'selected' : ''}>Activo</option><option value="false" ${!u.activo ? 'selected' : ''}>Inactivo (no podrá iniciar sesión)</option></select></div>` : ''}
      <div class="form-acciones full">
        <button type="button" class="btn" id="cancelar-modal">Cancelar</button>
        <button type="submit" class="btn btn-primario">${u ? 'Guardar cambios' : 'Crear cuenta'}</button>
      </div>
    </form>`);
  document.getElementById('cancelar-modal').addEventListener('click', cerrarModal);
  document.getElementById('form-usuario').addEventListener('submit', async (e) => {
    e.preventDefault();
    const datos = Object.fromEntries(new FormData(e.target));
    if (!datos.password) delete datos.password; // no pisar la contraseña si se dejó vacío
    try {
      if (u) await api('PUT', '/usuarios/' + u.id, datos);
      else await api('POST', '/usuarios', datos);
      cerrarModal(); mostrarToast(u ? 'Integrante actualizado' : 'Integrante agregado'); navegar('equipo');
    } catch (err) { mostrarToast(err.message, true); }
  });
}

/* =========================================================================
   REPORTES
   ========================================================================= */
async function renderReportes(cuerpo) {
  const [masContratados, cotEstado, pagosPend, soporteResumen] = await Promise.all([
    api('GET', '/reportes/servicios-mas-contratados'),
    api('GET', '/reportes/cotizaciones-por-estado'),
    api('GET', '/reportes/pagos-pendientes-por-cliente'),
    api('GET', '/reportes/soporte-resumen'),
  ]);

  cuerpo.innerHTML = `
    <div class="dos-columnas">
      <div class="panel">
        <h3>Servicios más contratados</h3>
        ${masContratados.length ? `<div class="lista-lineas">${masContratados.map(s => `
          <div class="linea-item"><div class="izq"><strong>${esc(s.nombre)}</strong><span class="sub">${s.veces_contratado} proyectos</span></div><span class="num">${MXN(s.ingresos)}</span></div>`).join('')}</div>`
          : '<p class="mini-nota">Aún no hay proyectos con servicios contratados.</p>'}
      </div>
      <div class="panel">
        <h3>Cotizaciones por estado</h3>
        ${cotEstado.length ? `<div class="lista-lineas">${cotEstado.map(c => `
          <div class="linea-item">${etiqueta('cotizacion', c.estado)}<span class="num">${c.cantidad} · ${MXN(c.monto)}</span></div>`).join('')}</div>`
          : '<p class="mini-nota">Aún no hay cotizaciones.</p>'}
      </div>
    </div>
    <div class="dos-columnas" style="margin-top:20px">
      <div class="panel">
        <h3>Saldos pendientes por cliente</h3>
        ${pagosPend.length ? `<div class="lista-lineas">${pagosPend.map(p => `
          <div class="linea-item"><div class="izq"><strong>${esc(p.nombre_negocio)}</strong><span class="sub">Proyecto #${p.proyecto_id}</span></div><span class="num" style="color:var(--danger)">${MXN(p.saldo)}</span></div>`).join('')}</div>`
          : '<p class="mini-nota">No hay saldos pendientes.</p>'}
      </div>
      <div class="panel">
        <h3>Resumen de soporte</h3>
        ${soporteResumen.length ? `<div class="lista-lineas">${soporteResumen.map(s => `
          <div class="linea-item">${etiqueta('soporte', s.estado)}<span class="num">${s.cantidad} ${s.tiempo_promedio_min ? '· ' + Math.round(s.tiempo_promedio_min) + ' min prom.' : ''}</span></div>`).join('')}</div>`
          : '<p class="mini-nota">Sin solicitudes de soporte todavía.</p>'}
      </div>
    </div>`;
}

// La extensión de BASE NOVA registra sus vistas antes de restaurar la sesión.
