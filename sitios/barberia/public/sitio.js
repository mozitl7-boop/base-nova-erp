'use strict';
const B = window.BARBERIA;
const $ = id => document.getElementById(id);
const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const crear = (etiqueta, texto) => { const e = document.createElement(etiqueta); e.textContent = texto; return e; };
const minutos = h => Number(h.slice(0, 2)) * 60 + Number(h.slice(3));
const reloj = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
// Fecha y minuto actuales en la zona horaria del negocio.
function ahora() {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mexico_City', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map(x => [x.type, x.value]));
  return { dia: `${p.year}-${p.month}-${p.day}`, minuto: Number(p.hour) * 60 + Number(p.minute) };
}

document.title = B.nombre;
$('nombre').textContent = B.nombre;
$('lema').textContent = B.lema;
$('borrador').hidden = !B.borrador;
const f = $('form');
for (const s of B.servicios) {
  const li = crear('li', ''), nombre = crear('span', s.nombre);
  nombre.append(crear('small', `${s.minutos} minutos`));
  li.append(nombre, crear('i', ''), crear('b', `$${s.precio}`));
  $('servicios').append(li);
  f.servicio.append(new Option(s.nombre, s.nombre));
}
for (const n of B.barberos) f.barbero.append(new Option(n, n));
for (const d of [1, 2, 3, 4, 5, 6, 0]) {
  const li = crear('li', '');
  if (d === new Date(ahora().dia + 'T12:00:00Z').getUTCDay()) li.className = 'hoy';
  li.append(crear('span', DIAS[d]), crear('i', ''), crear('span', B.horario[d] ? B.horario[d].join(' a ') : 'Cerrado'));
  $('horario').append(li);
}
$('direccion').textContent = B.direccion || 'Dirección por confirmar.';
if (B.direccion) {
  $('mapa').hidden = false;
  $('mapa').href = B.mapa || 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(B.direccion);
}

f.dia.min = ahora().dia;
// Solo ofrece horas dentro del horario donde cabe el servicio completo.
function horas() {
  const t = ahora(), elegido = f.hora.value;
  f.hora.length = 0;
  $('mensaje').textContent = '';
  if (!f.dia.value) return;
  const rango = B.horario[new Date(f.dia.value + 'T12:00:00Z').getUTCDay()];
  const duracion = B.servicios.find(s => s.nombre === f.servicio.value).minutos;
  if (rango && f.dia.value >= t.dia) {
    for (let m = minutos(rango[0]); m + duracion <= minutos(rango[1]); m += 30) {
      if (f.dia.value > t.dia || m > t.minuto) f.hora.append(new Option(reloj(m), reloj(m)));
    }
  }
  if (!f.hora.length) $('mensaje').textContent = 'No hay horarios ese día. Elige otro.';
  else if ([...f.hora.options].some(o => o.value === elegido)) f.hora.value = elegido;
}
f.dia.addEventListener('change', horas);
f.servicio.addEventListener('change', horas);

f.addEventListener('submit', e => {
  e.preventDefault();
  horas();
  if (!f.hora.value) return;
  const texto = `Hola, soy ${f.cliente.value.trim()}. Quiero una cita para ${f.servicio.value} el ${f.dia.value} a las ${f.hora.value}. Barbero: ${f.barbero.value}.`;
  if (!/^\d{10,15}$/.test(B.whatsapp)) { $('mensaje').textContent = 'Falta configurar el WhatsApp del negocio. Mensaje que se enviaría: ' + texto; return; }
  window.location.href = `https://wa.me/${B.whatsapp}?text=${encodeURIComponent(texto)}`;
});
