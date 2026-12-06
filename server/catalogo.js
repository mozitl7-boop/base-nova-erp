// Catálogo base de servicios y paquetes. Se carga una sola vez en la base de datos y desde ahí se administra
// en la pantalla Servicios. Cada tarea: [día (0 = fecha de inicio), nombre, detalle]
const DEFAULTS = [
  {
    nombre: 'Página web informativa', precio: 1800, dias: 10,
    descripcion: 'Sitio adaptable para presentar un negocio, sus servicios o productos y sus datos de contacto.',
    tareas: [
      [0, 'Definir alcance y reunir contenido', 'Acordar objetivo, secciones, identidad visual y datos de contacto.'],
      [2, 'Diseñar la estructura del sitio', 'Preparar navegación y presentación para celular y computadora.'],
      [5, 'Construir y cargar el contenido', 'Agregar textos, imágenes y enlaces aprobados.'],
      [8, 'Revisar y corregir', 'Validar contenido, navegación y visualización con el cliente.'],
      [9, 'Publicar y entregar', 'Compartir accesos y explicar cómo solicitar cambios.'],
    ],
  },
  {
    nombre: 'Catálogo digital', precio: 1200, dias: 7,
    descripcion: 'Catálogo en línea para organizar productos o servicios con información, precios e imágenes.',
    tareas: [
      [0, 'Reunir productos o servicios', 'Solicitar nombres, categorías, descripciones, precios e imágenes.'],
      [2, 'Organizar y cargar el catálogo', 'Definir categorías y presentar la información con claridad.'],
      [4, 'Revisar con el cliente', 'Confirmar datos, enlaces y visualización en celular.'],
      [6, 'Publicar y entregar', 'Compartir el enlace y, si se requiere, un código QR.'],
    ],
  },
  {
    nombre: 'Gestión de datos', precio: 2200, dias: 10, descripcion: 'Estructura para registrar, consultar y mantener información del negocio.',
    tareas: [[0, 'Levantar requerimientos', 'Identificar información, usuarios y consultas necesarias.'], [2, 'Diseñar la estructura de datos', 'Definir campos, relaciones y reglas de acceso.'],
      [5, 'Configurar y cargar datos de prueba', ''], [8, 'Probar consultas y correcciones', ''], [9, 'Entregar y capacitar', '']],
  },
  {
    nombre: 'Automatización de procesos', precio: 2500, dias: 15, descripcion: 'Mejora de tareas repetitivas mediante flujos y herramientas digitales.',
    tareas: [[0, 'Revisar el proceso actual', 'Acordar alcance, responsables y resultados esperados.'], [4, 'Documentar pasos y excepciones', ''], [8, 'Diseñar el flujo propuesto', ''],
      [12, 'Configurar y probar', 'Validar con ejemplos representativos.'], [14, 'Capacitar y entregar', '']],
  },
  {
    nombre: 'Sistema de gestión a medida', precio: 4500, dias: 25, descripcion: 'Herramienta con módulos definidos según los procesos y necesidades del cliente.',
    tareas: [[0, 'Definir requerimientos y alcance', ''], [5, 'Diseñar módulos y flujos', ''], [14, 'Implementar funciones acordadas', ''], [19, 'Probar con el cliente', ''],
      [22, 'Aplicar ajustes y preparar datos', ''], [24, 'Entregar y capacitar', '']],
  },
  {
    nombre: 'Capacitación', precio: 350, dias: 1, descripcion: 'Sesión práctica para usar una herramienta o proceso digital.',
    tareas: [[0, 'Preparar e impartir la sesión', 'Entregar una guía breve y resolver dudas de uso.']],
  },
  {
    nombre: 'Soporte y mantenimiento', precio: 450, dias: 30, descripcion: 'Mantenimiento básico y atención acordada',
    tareas: [[0, 'Revisión inicial del sistema', ''], [14, 'Revisión de mitad de mes', ''], [29, 'Reporte mensual al cliente', '']],
  },
];

const LEGACY_NAMES = [
  'Sitio web para barbería', 'Menú digital con QR', 'Página web inicial', 'Base de datos sencilla',
  'Catálogo', 'Digitalización de procesos', 'Sistema administrativo básico', 'BASE PyME', 'Básico',
  'Capacitación y entrega de proyecto', 'Catálogo digital de productos',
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
  await c.query('UPDATE servicios SET estado=$1 WHERE lower(nombre)=ANY($2::text[]) AND estado<>$1',
    ['inactivo', LEGACY_NAMES.map(nombre => nombre.toLowerCase())]);
}

module.exports = { DEFAULTS, sembrarCatalogo };
