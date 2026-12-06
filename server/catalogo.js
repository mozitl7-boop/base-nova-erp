// Catálogo base de servicios y paquetes. Se carga una sola vez en la base de datos y desde ahí se administra
// en la pantalla Servicios. Cada tarea: [día (0 = fecha de inicio), nombre, detalle]
const DEFAULTS = [
  {
    nombre: 'Página web informativa', precio: 900, dias: 7,
    descripcion: 'Página sencilla para presentar un negocio, información básica y datos de contacto.',
    tareas: [
      [0, 'Reunir información y contenido', 'Definir secciones, textos, imágenes y medios de contacto.'],
      [2, 'Preparar el diseño y la página', 'Usar una estructura sencilla adaptable a celular.'],
      [5, 'Revisar contenido y funcionamiento', 'Validar la información y corregir detalles básicos.'],
      [6, 'Publicar y entregar', 'Compartir el enlace y accesos acordados.'],
    ],
  },
  {
    nombre: 'Catálogo digital', precio: 650, dias: 5,
    descripcion: 'Catálogo sencillo de productos o servicios, con precios y enlace o código QR.',
    tareas: [
      [0, 'Recibir productos, precios e imágenes', ''],
      [2, 'Organizar y publicar el catálogo', 'Incluir enlace o QR; no incluye pagos ni inventario.'],
      [3, 'Revisar la información', ''],
      [4, 'Entregar el enlace y el QR', ''],
    ],
  },
  {
    nombre: 'Gestión de datos', precio: 1200, dias: 7, descripcion: 'Registro sencillo de clientes, citas, productos u otra información del negocio.',
    tareas: [[0, 'Definir los datos que se registrarán', ''], [2, 'Preparar la estructura y cargar datos', ''],
      [5, 'Probar consultas y corregir detalles', ''], [6, 'Entregar y explicar su uso', '']],
  },
  {
    nombre: 'Sistema de gestión a medida', precio: 3000, dias: 15, descripcion: 'Sistema pequeño con funciones acordadas para organizar operaciones del negocio.',
    tareas: [[0, 'Definir alcance y funciones esenciales', ''], [3, 'Configurar o desarrollar el sistema', ''],
      [11, 'Probar con datos de ejemplo', ''], [14, 'Entregar y capacitar', '']],
  },
  {
    nombre: 'Capacitación', precio: 300, dias: 1, descripcion: 'Sesión práctica sobre una herramienta o proceso digital.',
    tareas: [[0, 'Preparar e impartir la sesión', 'Entregar una guía breve y resolver dudas de uso.']],
  },
  {
    nombre: 'Soporte y mantenimiento', precio: 350, dias: 30, descripcion: 'Dos revisiones básicas durante el mes; cambios mayores se cotizan aparte.',
    tareas: [[0, 'Revisión inicial y registro de pendientes', ''], [14, 'Seguimiento y cierre del periodo', '']],
  },
];

const LEGACY_NAMES = [
  'Sitio web para barbería', 'Menú digital con QR', 'Página web inicial', 'Base de datos sencilla',
  'Catálogo', 'Digitalización de procesos', 'Automatización de procesos', 'Sistema administrativo básico',
  'Sistema de gestión básico', 'BASE PyME', 'Básico', 'Capacitación y entrega de proyecto',
  'Catálogo digital de productos', 'Diseño de identidad visual y logotipo', 'Gestión',
  'Panel de administración de inventario y ventas',
];

const PRICE_REDUCTIONS = [
  ['Página web informativa', 1800, 900], ['Catálogo digital', 1200, 650],
  ['Gestión de datos', 2200, 1200], ['Sistema de gestión a medida', 4500, 3000],
  ['Capacitación', 350, 300], ['Soporte y mantenimiento', 450, 350],
];

// Idempotente: agrega lo que falte y archiva los paquetes sustituidos sin borrar su historial.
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
  for (const [nombre, precioAnterior, precioNuevo] of PRICE_REDUCTIONS) {
    await c.query('UPDATE servicios SET precio_base=$1 WHERE lower(nombre)=lower($2) AND precio_base=$3',
      [precioNuevo, nombre, precioAnterior]);
  }
  await c.query('UPDATE servicios SET estado=$1 WHERE lower(nombre)=ANY($2::text[]) AND estado<>$1',
    ['inactivo', LEGACY_NAMES.map(nombre => nombre.toLowerCase())]);
}

module.exports = { DEFAULTS, sembrarCatalogo };
