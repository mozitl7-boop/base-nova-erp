// Catálogo base de servicios y paquetes. Se carga una sola vez en la base de datos y desde ahí se administra
// en la pantalla Servicios. Cada tarea: [día (0 = fecha de inicio), nombre, detalle]
const DEFAULTS = [
  {
    nombre: 'Sitio web para barbería', precio: 1800, dias: 7,
    descripcion: 'Sitio con servicios, precios, horario, ubicación, solicitud de cita por WhatsApp y código QR.',
    tareas: [
      [0, 'Reunión inicial con la barbería', 'Confirmar nombre, servicios, precios, horarios, barberos, WhatsApp, dirección y fotos. Acordar precio y cobrar anticipo.'],
      [1, 'Definir estructura y estilo del sitio', 'Colores, logotipo y secciones.'],
      [1, 'Cargar servicios, precios y duración', 'Editar sitios/barberia/public/config.js.'],
      [2, 'Cargar barberos y horarios de atención', 'Incluir días de descanso.'],
      [3, 'Configurar solicitud de cita por WhatsApp', 'Enviar un mensaje de prueba al número real.'],
      [4, 'Agregar ubicación, redes y fotografías', 'Usar solo fotos autorizadas por el negocio.'],
      [5, 'Probar en celular y computadora', 'Corregir textos, precios y horarios.'],
      [5, 'Publicar y generar código QR', 'Probar el QR impreso y en pantalla.'],
      [6, 'Entregar, capacitar y cobrar saldo', 'Antes de entregar, poner borrador: false en config.js.'],
    ],
  },
  {
    nombre: 'Menú digital con QR', precio: 1800, dias: 7,
    descripcion: 'Menú en línea con precios, disponibilidad, WhatsApp y código QR para mesas.',
    tareas: [
      [0, 'Definir alcance y cobrar anticipo', ''], [1, 'Diseñar categorías del menú', ''],
      [2, 'Cargar productos, variantes y precios', ''], [3, 'Preparar la actualización de precios y agotados', ''],
      [4, 'Configurar promociones, ubicación y WhatsApp', ''], [5, 'Probar en celular y computadora', ''],
      [5, 'Publicar y generar código QR', ''], [6, 'Entregar accesos, capacitar y cobrar saldo', ''],
    ],
  },
  {
    nombre: 'Página web inicial', precio: 1800, dias: 10, descripcion: 'Sitio adaptable con información y contacto',
    tareas: [[0, 'Reunir información y cobrar anticipo', ''], [2, 'Definir estructura y estilo', ''], [5, 'Construir el sitio', ''],
      [7, 'Cargar contenido y datos de contacto', ''], [8, 'Probar y corregir', ''], [9, 'Publicar, entregar y cobrar saldo', '']],
  },
  {
    nombre: 'Base de datos sencilla', precio: 2200, dias: 10, descripcion: 'Organización de clientes, citas o productos',
    tareas: [[0, 'Levantar requerimientos y cobrar anticipo', ''], [2, 'Diseñar tablas y campos', ''], [5, 'Construir y cargar datos iniciales', ''],
      [8, 'Probar con casos reales del negocio', ''], [9, 'Entregar, capacitar y cobrar saldo', '']],
  },
  {
    nombre: 'Catálogo digital', precio: 650, dias: 5, descripcion: 'Catálogo de productos y servicios en línea',
    tareas: [[0, 'Reunir productos, precios y fotos', ''], [2, 'Armar el catálogo', ''], [3, 'Revisar con el cliente', ''], [4, 'Publicar y entregar', '']],
  },
  {
    nombre: 'Digitalización de procesos', precio: 2500, dias: 15, descripcion: 'Diagnóstico e implementación de flujos prácticos',
    tareas: [[0, 'Diagnóstico con el cliente y anticipo', ''], [4, 'Documentar procesos actuales', ''], [8, 'Diseñar flujos nuevos', ''],
      [12, 'Implementar y probar', ''], [14, 'Capacitar y entregar', '']],
  },
  {
    nombre: 'Sistema administrativo básico', precio: 4500, dias: 25, descripcion: 'Módulos ajustados a las necesidades de una PyME',
    tareas: [[0, 'Requerimientos y anticipo', ''], [5, 'Diseño de módulos', ''], [14, 'Desarrollo', ''], [19, 'Pruebas con el cliente', ''],
      [22, 'Ajustes y carga de datos', ''], [24, 'Entrega y capacitación', '']],
  },
  {
    nombre: 'Capacitación', precio: 350, dias: 1, descripcion: 'Sesión de capacitación y guía de uso',
    tareas: [[0, 'Impartir la sesión y entregar guía de uso', '']],
  },
  {
    nombre: 'Soporte y mantenimiento', precio: 450, dias: 30, descripcion: 'Mantenimiento básico y atención acordada',
    tareas: [[0, 'Revisión inicial del sistema', ''], [14, 'Revisión de mitad de mes', ''], [29, 'Reporte mensual al cliente', '']],
  },
];

// Idempotente: agrega lo que falte y completa el plan de tareas de servicios antiguos que no lo tengan.
// Nunca modifica precios ni textos que ya se hayan editado.
async function sembrarCatalogo(c) {
  await c.query("SELECT pg_advisory_xact_lock(hashtext('catalogo_servicios'))");
  for (const s of DEFAULTS) {
    const existente = (await c.query('SELECT id, tareas FROM servicios WHERE lower(nombre)=lower($1) ORDER BY id LIMIT 1', [s.nombre])).rows[0];
    const duracion = s.dias === 1 ? '1 día' : `${s.dias} días`;
    if (!existente) {
      await c.query('INSERT INTO servicios(nombre,descripcion,precio_base,duracion_estimada,dias,tareas) VALUES ($1,$2,$3,$4,$5,$6::jsonb)',
        [s.nombre, s.descripcion, s.precio, duracion, s.dias, JSON.stringify(s.tareas)]);
    } else if (!existente.tareas) {
      await c.query('UPDATE servicios SET dias=$1, tareas=$2::jsonb WHERE id=$3', [s.dias, JSON.stringify(s.tareas), existente.id]);
    }
  }
}

module.exports = { DEFAULTS, sembrarCatalogo };
