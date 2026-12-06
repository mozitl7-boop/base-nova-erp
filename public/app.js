/* BASE NOVA | proyectos primero. JavaScript sin compilación. */
'use strict';
const $ = id => document.getElementById(id);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MXN = n => Number(n || 0).toLocaleString('es-MX', { style: 'currency', currency: 'MXN', minimumFractionDigits: 0, maximumFractionDigits: 2 });
const HOY = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mexico_City', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const sumarDias = (f, n) => { const d = new Date(f + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const fecha = (f, o = { day: 'numeric', month: 'short', year: 'numeric' }) => f ? new Date(String(f).slice(0, 10) + 'T12:00:00Z').toLocaleDateString('es-MX', { ...o, timeZone: 'UTC' }) : 'Sin fecha';
const ESTADOS = { planeacion: 'Por iniciar', en_progreso: 'En progreso', en_revision: 'En revisión', entregado: 'Entregado', cancelado: 'Cancelado' };
const CATEGORIAS = [['hosting', 'Hosting'], ['licencias', 'Licencias'], ['servicios_externos', 'Servicios externos'], ['transporte', 'Transporte'], ['nomina', 'Pago a equipo'], ['otros', 'Otros']];

let token = null, usuario = null;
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
  clearTimeout(avisar.t); avisar.t = setTimeout(() => a.classList.add('oculto'), 3500);
}
const intentar = async fn => { try { await fn(); } catch (e) { avisar(e.message, true); } };

/* ---------- piezas de interfaz ---------- */
const campo = (etiqueta, html, ancho) => `<label class="${ancho ? 'ancho' : ''}">${esc(etiqueta)}${html}</label>`;
const entrada = (nombre, valor = '', attrs = '') => `<input name="${nombre}" value="${esc(valor)}" ${attrs}>`;
const lista = (nombre, opciones, valor, attrs = '') => `<select name="${nombre}" ${attrs}>${opciones.map(([v, t]) => `<option value="${esc(v)}" ${String(v) === String(valor ?? '') ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
const vacio = t => `<div class="vacio">${esc(t)}</div>`;
const kpi = (titulo, valor, clase = '') => `<div class="tarjeta kpi"><small>${esc(titulo)}</small><b class="${clase}">${esc(valor)}</b></div>`;
const barra = n => `<div class="fila"><div class="barra"><i style="width:${Number(n)}%"></i></div><span>${Number(n)}%</span></div>`;
const atrasada = t => t.estado !== 'completada' && t.fecha_limite && t.fecha_limite < HOY();
const chipEstado = p => p.tareas.some(atrasada) && !['cancelado', 'entregado'].includes(p.estado)
  ? '<span class="estado atrasado">Atrasado</span>' : `<span class="estado ${esc(p.estado)}">${esc(ESTADOS[p.estado] || p.estado)}</span>`;
const tabla = (cabezas, filas, t) => filas.length ? `<div class="tabla"><table><thead><tr>${cabezas.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${filas.join('')}</tbody></table></div>` : vacio(t);
const acciones = html => { $('acciones').innerHTML = html; };
const clic = (selector, fn) => document.querySelectorAll(selector).forEach(el => el.addEventListener('click', () => intentar(() => fn(el))));

function formulario(titulo, cuerpo, guardar, boton = 'Guardar') {
  $('modal-titulo').textContent = titulo;
  $('modal-cuerpo').innerHTML = `<form class="formulario">${cuerpo}<div class="ancho fila entre"><span></span><button class="btn primario">${esc(boton)}</button></div></form>`;
  $('modal').showModal();
  const f = $('modal-cuerpo').querySelector('form');
  f.addEventListener('submit', async e => {
    e.preventDefault();
    const b = f.querySelector('button.primario'); b.disabled = true;
    try { await guardar(Object.fromEntries(new FormData(f))); $('modal').close(); } catch (err) { avisar(err.message, true); b.disabled = false; }
  });
  return f;
}
$('modal-cerrar').onclick = () => $('modal').close();

/* ---------- sesión y navegación ---------- */
const MENU = [['proyectos', 'Proyectos'], ['semana', 'Mi semana'], ['clientes', 'Clientes'], ['servicios', 'Servicios'], ['finanzas', 'Finanzas'], ['equipo', 'Equipo']];
let actual = ['proyectos'], turno = 0;

async function ir(vista, arg) {
  actual = [vista, arg];
  const mio = ++turno;
  acciones('');
  document.querySelectorAll('#menu button').forEach(b => b.classList.toggle('activo', b.dataset.v === (vista === 'ficha' ? 'proyectos' : vista)));
  $('titulo').textContent = MENU.find(m => m[0] === vista)?.[1] || 'Proyecto';
  try {
    const pintar = await VISTAS[vista](arg);
    if (mio === turno) pintar();
  } catch (e) { if (mio === turno) $('vista').innerHTML = vacio(e.message); }
}
const recargar = () => ir(...actual);

function entrar() {
  $('login').classList.add('oculto'); $('app').classList.remove('oculto');
  $('usuario').textContent = usuario.nombre;
  $('menu').innerHTML = MENU.map(([v, t]) => `<button data-v="${v}">${t}</button>`).join('');
  clic('#menu button', b => ir(b.dataset.v));
  ir('proyectos');
}
function cerrarSesion() {
  token = null; usuario = null;
  try { localStorage.removeItem('erp_token'); localStorage.removeItem('erp_usuario'); } catch { /* almacenamiento bloqueado */ }
  if ($('modal').open) $('modal').close();
  $('app').classList.add('oculto'); $('login').classList.remove('oculto');
}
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

/* ---------- alta rápida ---------- */
async function altaProyecto(plantillaId, negocio = '') {
  const [plantillas, usuarios] = await Promise.all([api('GET', '/plantillas'), api('GET', '/usuarios')]);
  const inicial = plantillas.find(p => p.id === plantillaId) || plantillas[0];
  const f = formulario('Nuevo proyecto', [
    campo('Tipo de proyecto', lista('plantilla', plantillas.map(p => [p.id, p.nombre]), inicial.id), true),
    campo('Nombre del negocio', entrada('negocio', negocio, 'required maxlength="200"'), true),
    campo('Contacto (opcional)', entrada('contacto')), campo('Teléfono (opcional)', entrada('telefono', '', 'type="tel"')),
    campo('Inicio', entrada('fecha_inicio', sumarDias(HOY(), 1), 'type="date" required')),
    campo('Precio (MXN)', entrada('precio', inicial.precio, 'type="number" min="0" step="0.01" required')),
    campo('Responsable', lista('responsable_id', usuarios.filter(u => u.activo).map(u => [u.id, u.nombre]), usuario.id), true),
    '<p class="ancho suave" id="resumen-alta"></p>',
  ].join(''), async d => {
    const p = await api('POST', '/proyectos', d);
    avisar('Proyecto creado con sus tareas y fechas'); ir('ficha', p.id);
  }, 'Crear proyecto');
  const resumir = () => {
    const p = plantillas.find(x => x.id === f.plantilla.value);
    const i = f.fecha_inicio.value, precio = Number(f.precio.value || 0);
    $('resumen-alta').textContent = i ? `Se crearán ${p.tareas.length} tareas del ${fecha(i)} al ${fecha(sumarDias(i, p.dias - 1))}. Cobro sugerido: ${MXN(precio / 2)} de anticipo y ${MXN(precio / 2)} a la entrega.` : '';
  };
  f.plantilla.onchange = () => { f.precio.value = plantillas.find(x => x.id === f.plantilla.value).precio; resumir(); };
  f.addEventListener('input', resumir); resumir();
}

/* ---------- semana ---------- */
function semana(inicio, tareas) {
  return `<div class="semana">${Array.from({ length: 7 }, (_, i) => {
    const dia = sumarDias(inicio, i);
    return `<div class="dia ${dia === HOY() ? 'hoy' : ''}"><small>${esc(fecha(dia, { weekday: 'short', day: 'numeric', month: 'short' }))}</small>${tareas.filter(t => t.fecha_limite === dia).map(t =>
      `<button class="chip ${t.estado === 'completada' ? 'completada' : atrasada(t) ? 'vencida' : ''}" data-abrir="${Number(t.proyecto_id)}">${esc(t.nombre)}${t.proyecto ? `<small>${esc(t.proyecto)}</small>` : ''}</button>`).join('')}</div>`;
  }).join('')}</div>`;
}
const todasLasTareas = proyectos => proyectos.filter(p => p.estado !== 'cancelado').flatMap(p => p.tareas.map(t => ({ ...t, proyecto: p.nombre })));

/* ---------- vistas: cada una carga datos y devuelve la función que pinta ---------- */
let filtro = 'todos', desfase = 0;
const VISTAS = {
  async proyectos() {
    const [ps, plantillas] = await Promise.all([api('GET', '/proyectos'), api('GET', '/plantillas')]);
    return function pintar() {
      const activos = ps.filter(p => !['entregado', 'cancelado'].includes(p.estado));
      const tareas = todasLasTareas(ps);
      const visibles = filtro === 'activos' ? activos : filtro === 'entregados' ? ps.filter(p => p.estado === 'entregado') : ps;
      const hayBarberia = ps.some(p => p.plantilla === 'barberia');
      acciones('<button class="btn primario" id="nuevo">+ Nuevo proyecto</button>');
      $('vista').innerHTML = `
        ${hayBarberia ? '' : '<div class="tarjeta destacado fila entre"><div><h3>Siguiente proyecto: barbería</h3><p class="suave">Plan de 7 días con tareas, fechas, cobros y sitio borrador. Solo falta el nombre del negocio.</p></div><button class="btn primario" id="barberia">Dar de alta barbería</button></div>'}
        <div class="kpis">${kpi('Proyectos activos', activos.length)}${kpi('Tareas atrasadas', tareas.filter(atrasada).length, tareas.some(atrasada) ? 'malo' : '')}${kpi('Por cobrar', MXN(ps.reduce((a, p) => a + p.saldo, 0)))}${kpi('Cobrado', MXN(ps.reduce((a, p) => a + p.pagado, 0)), 'bueno')}</div>
        <h2>Próximos 7 días</h2>${semana(HOY(), tareas)}
        <div class="fila entre"><h2>Proyectos</h2><div class="fila">${[['activos', 'Activos'], ['entregados', 'Entregados'], ['todos', 'Todos']].map(([k, t]) => `<button class="btn mini ${filtro === k ? 'primario' : ''}" data-filtro="${k}">${t}</button>`).join('')}</div></div>
        <div class="proyectos">${visibles.map(p => {
          const sig = p.tareas.find(t => t.estado !== 'completada');
          return `<button class="tarjeta proyecto" data-abrir="${p.id}"><span class="fila entre"><h3>${esc(p.nombre)}</h3>${chipEstado(p)}</span>
            <span class="suave">${esc(plantillas.find(x => x.id === p.plantilla)?.nombre || 'Proyecto a la medida')}</span>${barra(p.avance)}
            <span>${sig ? `Sigue: <b>${esc(sig.nombre)}</b> · ${esc(fecha(sig.fecha_limite, { day: 'numeric', month: 'short' }))}` : 'Sin tareas pendientes'}</span>
            <span class="fila entre suave"><span>Entrega ${esc(fecha(p.fecha_entrega_estimada))}</span><span class="${p.saldo ? 'malo' : 'bueno'}">${p.saldo ? 'Saldo ' + MXN(p.saldo) : 'Sin saldo'}</span></span></button>`;
        }).join('')}</div>${visibles.length ? '' : vacio('No hay proyectos en este filtro.')}`;
      clic('#nuevo', () => altaProyecto());
      clic('#barberia', () => altaProyecto('barberia'));
      clic('[data-filtro]', b => { filtro = b.dataset.filtro; pintar(); });
      clic('[data-abrir]', b => ir('ficha', Number(b.dataset.abrir)));
    };
  },

  async ficha(k) {
    const [p, usuarios] = await Promise.all([api('GET', '/proyectos/' + k), api('GET', '/usuarios')]);
    return () => ficha(p, usuarios);
  },

  async semana() {
    const ps = await api('GET', '/proyectos');
    return function pintar() {
      const inicio = sumarDias(HOY(), desfase * 7), tareas = todasLasTareas(ps), viejas = tareas.filter(atrasada);
      acciones('<button class="btn" data-mover="-1">← Anterior</button><button class="btn" data-mover="0">Hoy</button><button class="btn" data-mover="1">Siguiente →</button>');
      $('vista').innerHTML = `${semana(inicio, tareas)}<h2>Atrasadas</h2><div class="lista">${viejas.map(t => `<button class="chip vencida" data-abrir="${t.proyecto_id}">${esc(t.nombre)}<small>${esc(t.proyecto)} · ${esc(fecha(t.fecha_limite))}</small></button>`).join('') || vacio('Nada atrasado.')}</div>`;
      clic('[data-mover]', b => { const n = Number(b.dataset.mover); desfase = n ? desfase + n : 0; pintar(); });
      clic('[data-abrir]', b => ir('ficha', Number(b.dataset.abrir)));
    };
  },

  async clientes() {
    const cs = await api('GET', '/clientes');
    return () => {
      $('vista').innerHTML = `<p class="suave">Los clientes se crean solos al dar de alta un proyecto.</p>${tabla(['Negocio', 'Contacto', 'Teléfono', 'Proyectos', ''], cs.map(c => `<tr><td><b>${esc(c.nombre_negocio)}</b></td><td>${esc(c.nombre_responsable || '—')}</td><td>${esc(c.telefono || '—')}</td><td>${Number(c.proyectos)}</td><td class="fila"><button class="btn mini" data-editar="${c.id}">Editar</button><button class="btn mini" data-nuevo="${c.id}">+ Proyecto</button></td></tr>`), 'Aún no hay clientes.')}`;
      clic('[data-nuevo]', b => altaProyecto(undefined, cs.find(c => c.id == b.dataset.nuevo).nombre_negocio));
      clic('[data-editar]', b => {
        const c = cs.find(x => x.id == b.dataset.editar);
        formulario('Editar cliente', campo('Negocio', entrada('nombre_negocio', c.nombre_negocio, 'required'), true) + campo('Contacto', entrada('nombre_responsable', c.nombre_responsable)) + campo('Teléfono', entrada('telefono', c.telefono)) + campo('Correo', entrada('correo', c.correo, 'type="email"'), true) + campo('Dirección', entrada('direccion', c.direccion), true),
          async d => { await api('PUT', '/clientes/' + c.id, d); recargar(); });
      });
    };
  },

  async servicios() {
    const plantillas = await api('GET', '/plantillas');
    return () => {
      $('vista').innerHTML = `<p class="suave">Cada servicio es una plantilla: al usarla se generan las tareas y fechas.</p><div class="proyectos">${plantillas.map(p => `<div class="tarjeta proyecto"><h3>${esc(p.nombre)}</h3><span class="suave">${esc(p.descripcion)}</span><span><b>${MXN(p.precio)}</b> · ${p.dias} días · ${p.tareas.length} tareas</span><button class="btn primario" data-usar="${esc(p.id)}">Usar plantilla</button></div>`).join('')}</div>`;
      clic('[data-usar]', b => altaProyecto(b.dataset.usar));
    };
  },

  async finanzas() {
    const [m, ps] = await Promise.all([api('GET', '/finanzas'), api('GET', '/proyectos')]);
    return () => {
      const suma = l => l.reduce((a, x) => a + Number(x.monto), 0), cobrado = suma(m.pagos), gastado = suma(m.gastos), admin = usuario.rol === 'Admin';
      acciones('<button class="btn primario" id="gasto">+ Registrar gasto</button>');
      const borrar = (tipo, x) => admin ? `<button class="btn mini" data-borrar="${tipo}/${x.id}">Quitar</button>` : '';
      $('vista').innerHTML = `<div class="kpis">${kpi('Cobrado', MXN(cobrado), 'bueno')}${kpi('Gastos', MXN(gastado))}${kpi('Resultado', MXN(cobrado - gastado), cobrado < gastado ? 'malo' : '')}${kpi('Por cobrar', MXN(ps.reduce((a, p) => a + p.saldo, 0)))}</div>
        <h2>Cobros</h2>${tabla(['Fecha', 'Proyecto', 'Método', 'Monto', ''], m.pagos.map(x => `<tr><td>${esc(fecha(x.fecha_pago))}</td><td>${esc(x.proyecto)}</td><td>${esc(x.metodo_pago || '—')}</td><td>${MXN(x.monto)}</td><td>${borrar('pagos', x)}</td></tr>`), 'Los cobros se registran desde cada proyecto.')}
        <h2 style="margin-top:20px">Gastos</h2>${tabla(['Fecha', 'Concepto', 'Proyecto', 'Monto', ''], m.gastos.map(x => `<tr><td>${esc(fecha(x.fecha))}</td><td>${esc(x.concepto)}</td><td>${esc(x.proyecto || 'General')}</td><td>${MXN(x.monto)}</td><td>${borrar('gastos', x)}</td></tr>`), 'Sin gastos registrados.')}`;
      clic('#gasto', () => formulario('Registrar gasto', campo('Concepto', entrada('concepto', '', 'required'), true) + campo('Monto (MXN)', entrada('monto', '', 'type="number" min="0.01" step="0.01" required')) + campo('Fecha', entrada('fecha', HOY(), `type="date" max="${HOY()}" required`)) + campo('Categoría', lista('categoria', CATEGORIAS, 'otros')) + campo('Proyecto', lista('proyecto_id', [['', 'General'], ...ps.map(p => [p.id, p.nombre])])),
        async d => { await api('POST', '/finanzas/gastos', d); recargar(); }));
      clic('[data-borrar]', async b => { if (confirm('¿Quitar este movimiento?')) { await api('DELETE', '/finanzas/' + b.dataset.borrar); recargar(); } });
    };
  },

  async equipo() {
    const admin = usuario.rol === 'Admin';
    const [us, roles] = await Promise.all([api('GET', '/usuarios'), api('GET', '/usuarios/roles')]);
    return () => {
      acciones(admin ? '<button class="btn primario" id="persona">+ Agregar persona</button>' : '');
      $('vista').innerHTML = tabla(['Nombre', 'Correo', 'Puesto', 'Rol', 'Estado', ''], us.map(u => `<tr><td><b>${esc(u.nombre)}</b></td><td>${esc(u.correo)}</td><td>${esc(u.puesto || '—')}</td><td>${esc(u.rol)}</td><td>${u.activo ? 'Activo' : 'Inactivo'}</td><td>${admin ? `<button class="btn mini" data-persona="${u.id}">Editar</button>` : ''}</td></tr>`), 'Sin personas.');
      const editar = u => formulario(u ? 'Editar persona' : 'Agregar persona', campo('Nombre', entrada('nombre', u?.nombre, 'required'), true) + campo('Correo', entrada('correo', u?.correo, 'type="email" required'), true) + campo('Puesto', entrada('puesto', u?.puesto)) + campo('Rol', lista('rol_id', roles.map(r => [r.id, r.nombre]), u?.rol_id)) + (u ? campo('Estado', lista('activo', [['true', 'Activo'], ['false', 'Inactivo']], u.activo)) : '') + campo(u ? 'Nueva contraseña (opcional)' : 'Contraseña (mínimo 12)', entrada('password', '', `type="password" minlength="12" autocomplete="new-password" ${u ? '' : 'required'}`), true),
        async d => { await api(u ? 'PUT' : 'POST', '/usuarios' + (u ? '/' + u.id : ''), d); recargar(); });
      clic('#persona', () => editar(null));
      clic('[data-persona]', b => editar(us.find(u => u.id == b.dataset.persona)));
    };
  },
};

/* ---------- ficha de proyecto ---------- */
let pestana = 'plan';
function ficha(p, usuarios) {
  const cancelado = p.estado === 'cancelado', admin = usuario.rol === 'Admin';
  $('titulo').textContent = p.nombre;
  const anticipo = Math.round(p.precio * 50) / 100;
  const cobro = p.saldo ? (p.pagado < anticipo ? ['Cobrar anticipo', Math.round((anticipo - p.pagado) * 100) / 100] : ['Cobrar saldo', p.saldo]) : null;
  acciones(`<button class="btn" id="volver">← Proyectos</button>${cobro ? `<button class="btn primario" id="cobrar">${cobro[0]} ${esc(MXN(cobro[1]))}</button>` : ''}`);
  const dias = [...new Set(p.tareas.map(t => t.fecha_limite || ''))];
  const paneles = {
    plan: () => `${p.fecha_inicio ? semana(p.fecha_inicio, p.tareas) : ''}<div class="fila entre"><h2>Tareas</h2>${cancelado ? '' : '<button class="btn" id="tarea">+ Tarea</button>'}</div>
      <div class="lista" style="margin-top:10px">${dias.map(d => `<h3>${esc(d ? fecha(d, { weekday: 'long', day: 'numeric', month: 'long' }) : 'Sin fecha')}</h3>${p.tareas.filter(t => (t.fecha_limite || '') === d).map(t => `<div class="item ${t.estado === 'completada' ? 'hecha' : ''}"><input type="checkbox" aria-label="Completada: ${esc(t.nombre)}" data-marcar="${t.id}" ${t.estado === 'completada' ? 'checked' : ''} ${cancelado ? 'disabled' : ''}><div class="cuerpo"><b>${esc(t.nombre)}</b><div class="suave">${esc(t.descripcion || '')}${atrasada(t) ? ' <span class="malo">Atrasada</span>' : ''}</div></div>${cancelado ? '' : `<button class="btn mini" data-tarea="${t.id}">Editar</button>`}</div>`).join('')}`).join('') || vacio('Sin tareas.')}</div>`,
    cobros: () => `<div class="kpis">${kpi('Precio', MXN(p.precio))}${kpi('Anticipo 50 %', p.pagado >= anticipo ? 'Cubierto' : MXN(anticipo - p.pagado))}${kpi('Cobrado', MXN(p.pagado), 'bueno')}${kpi('Saldo', MXN(p.saldo), p.saldo ? 'malo' : '')}</div>
      ${p.saldo ? '<button class="btn" id="otro">Registrar otro monto</button>' : ''}<div style="margin-top:10px">${tabla(['Fecha', 'Método', 'Monto'], p.pagos.map(x => `<tr><td>${esc(fecha(x.fecha_pago))}</td><td>${esc(x.metodo_pago || '—')}</td><td>${MXN(x.monto)}</td></tr>`), 'Sin cobros registrados.')}</div>`,
    enlaces: () => `<button class="btn" id="enlace">+ Enlace</button><div class="lista" style="margin-top:10px">${p.enlaces.map(e => `<div class="item"><div class="cuerpo"><b>${esc(e.nombre_archivo)}</b><div>${/^(https?:\/\/|\/(?![\/\\]))/i.test(e.url_o_ruta) ? `<a href="${esc(e.url_o_ruta)}" target="_blank" rel="noopener noreferrer">${esc(e.url_o_ruta)}</a>` : esc(e.url_o_ruta)}</div></div><button class="btn mini" data-quitar="${e.id}">Quitar</button></div>`).join('') || vacio('Sin enlaces.')}</div>`,
    datos: () => `<div class="tarjeta"><p><b>Contacto:</b> ${esc(p.contacto || 'Por confirmar')} · ${esc(p.telefono || 'sin teléfono')}</p><p><b>Responsable:</b> ${esc(p.responsable_nombre || 'Sin asignar')}</p><p><b>Notas:</b></p><p style="white-space:pre-line">${esc(p.notas || '—')}</p><div class="fila" style="margin-top:12px"><button class="btn primario" id="editar">Editar proyecto</button>${admin ? `<button class="btn" id="cancelar">${cancelado ? 'Reactivar' : 'Cancelar proyecto'}</button>` : ''}</div></div>`,
  };
  const pintar = () => {
    $('vista').innerHTML = `<div class="tarjeta"><div class="fila entre"><span>${esc(fecha(p.fecha_inicio))} → ${esc(fecha(p.fecha_entrega_estimada))}</span>${chipEstado(p)}</div>${barra(p.avance)}<p class="suave">El estado y el avance se actualizan solos al marcar tareas.</p></div>
      <div class="pestanas">${[['plan', 'Plan de la semana'], ['cobros', 'Cobros'], ['enlaces', 'Enlaces'], ['datos', 'Datos']].map(([k, t]) => `<button data-p="${k}" class="${pestana === k ? 'activo' : ''}">${t}</button>`).join('')}</div>${paneles[pestana]()}`;
    clic('[data-p]', b => { pestana = b.dataset.p; pintar(); });
    document.querySelectorAll('[data-marcar]').forEach(c => c.onchange = async () => {
      c.disabled = true;
      await intentar(() => api('PUT', '/tareas/' + c.dataset.marcar, { estado: c.checked ? 'completada' : 'pendiente' }));
      recargar();
    });
    const editarTarea = t => formulario(t ? 'Editar tarea' : 'Nueva tarea', campo('Tarea', entrada('nombre', t?.nombre, 'required maxlength="200"'), true) + campo('Detalle', entrada('descripcion', t?.descripcion), true) + campo('Fecha', entrada('fecha_limite', t ? t.fecha_limite : HOY(), 'type="date"')) + campo('Estado', lista('estado', [['pendiente', 'Pendiente'], ['en_proceso', 'En proceso'], ['completada', 'Completada']], t?.estado)) + (t ? '<div class="ancho"><button type="button" class="btn mini malo" id="borrar-tarea">Eliminar tarea</button></div>' : ''),
      async d => { await api(t ? 'PUT' : 'POST', '/tareas' + (t ? '/' + t.id : ''), { ...d, proyecto_id: p.id }); recargar(); });
    clic('#tarea', () => editarTarea(null));
    clic('[data-tarea]', b => { const t = p.tareas.find(x => x.id == b.dataset.tarea); editarTarea(t); clic('#borrar-tarea', async () => { if (confirm('¿Eliminar la tarea?')) { await api('DELETE', '/tareas/' + t.id); $('modal').close(); recargar(); } }); });
    clic('[data-abrir]', () => { pestana = 'plan'; pintar(); });
    clic('#otro', () => cobrar('Registrar cobro', p.saldo));
    clic('#enlace', () => formulario('Agregar enlace', campo('Nombre', entrada('nombre', '', 'required'), true) + campo('Dirección (https://… o /ruta)', entrada('url', '', 'required'), true), async d => { await api('POST', `/proyectos/${p.id}/enlaces`, d); recargar(); }));
    clic('[data-quitar]', async b => { if (confirm('¿Quitar el enlace?')) { await api('DELETE', `/proyectos/${p.id}/enlaces/${b.dataset.quitar}`); recargar(); } });
    clic('#editar', () => formulario('Editar proyecto', campo('Nombre', entrada('nombre', p.nombre, 'required'), true) + campo('Inicio', entrada('fecha_inicio', p.fecha_inicio, 'type="date"')) + campo('Entrega', entrada('fecha_entrega_estimada', p.fecha_entrega_estimada, 'type="date"')) + campo('Precio (MXN)', entrada('precio', p.precio, 'type="number" min="0" step="0.01" required')) + campo('Responsable', lista('responsable_id', [['', 'Sin asignar'], ...usuarios.filter(u => u.activo || u.id === p.responsable_id).map(u => [u.id, u.nombre])], p.responsable_id)) + campo('Notas', `<textarea name="notas" rows="3">${esc(p.notas)}</textarea>`, true) + '<p class="ancho suave">Si cambias el inicio, las tareas pendientes se recorren solas.</p>',
      async d => { if (d.fecha_inicio !== (p.fecha_inicio || '') && d.fecha_entrega_estimada === (p.fecha_entrega_estimada || '')) delete d.fecha_entrega_estimada; await api('PUT', '/proyectos/' + p.id, d); recargar(); }));
    clic('#cancelar', async () => { if (confirm(cancelado ? '¿Reactivar el proyecto?' : '¿Cancelar el proyecto?')) { await api('PUT', '/proyectos/' + p.id, { cancelado: !cancelado }); recargar(); } });
  };
  const cobrar = (titulo, monto) => formulario(titulo, campo('Monto (MXN)', entrada('monto', monto, 'type="number" min="0.01" step="0.01" required')) + campo('Fecha', entrada('fecha_pago', HOY(), `type="date" max="${HOY()}" required`)) + campo('Método', lista('metodo_pago', [['Efectivo', 'Efectivo'], ['Transferencia', 'Transferencia'], ['Tarjeta', 'Tarjeta']]), 'Efectivo'),
    async d => { await api('POST', '/finanzas/pagos', { ...d, proyecto_id: p.id }); avisar('Cobro registrado'); recargar(); }, 'Registrar cobro');
  pintar();
  clic('#volver', () => { pestana = 'plan'; ir('proyectos'); });
  if (cobro) clic('#cobrar', () => cobrar(cobro[0], cobro[1]));
}

if (token && usuario) entrar(); else $('login').classList.remove('oculto');
