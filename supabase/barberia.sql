-- Carga el proyecto de barbería con su planeación completa (2026-11-22 a 2026-11-28, entregado).
-- Ejecutar en el SQL Editor DESPUÉS de migracion_v6.sql. Si ya existe un proyecto de barbería, no hace nada.
-- No registra cobros ni gastos: captura en el sistema solo los que hayan ocurrido.
DO $carga$
DECLARE
  v_usuario integer;
  v_cliente integer;
  v_proyecto integer;
BEGIN
  IF EXISTS (SELECT 1 FROM proyectos WHERE plantilla = 'barberia') THEN
    RAISE NOTICE 'Ya existe un proyecto de barbería: no se cambió nada.';
    RETURN;
  END IF;
  SELECT u.id INTO v_usuario FROM usuarios u JOIN roles r ON r.id = u.rol_id
    WHERE u.activo ORDER BY (r.nombre = 'Admin') DESC, u.id LIMIT 1;
  IF v_usuario IS NULL THEN RAISE EXCEPTION 'No hay usuarios activos'; END IF;

  SELECT id INTO v_cliente FROM clientes WHERE nombre_negocio = 'Barbería (nombre por confirmar)' ORDER BY id LIMIT 1;
  IF v_cliente IS NULL THEN
    INSERT INTO clientes (nombre_negocio, tipo_negocio) VALUES ('Barbería (nombre por confirmar)', 'Barbería') RETURNING id INTO v_cliente;
  END IF;

  INSERT INTO proyectos (cliente_id, nombre, plantilla, precio, fecha_inicio, fecha_entrega_estimada, estado, responsable_id, notas)
  VALUES (v_cliente, 'Barbería (nombre por confirmar)', 'barberia', 1800, DATE '2026-11-22', DATE '2026-11-28', 'entregado', v_usuario, 'PLANEACIÓN DEL PROYECTO
Objetivo: dar presencia en línea a la barbería y recibir solicitudes de cita por WhatsApp.
Alcance: sitio con servicios, precios, horario, ubicación, solicitud de cita y código QR.
Fuera de alcance: reserva automática de horarios, pagos en línea e inventario.
Calendario: 22 al 28 de noviembre de 2026 (entrega el 28).
Cobro previsto: $900 de anticipo y $900 a la entrega (total $1,800).
Requisitos del cliente: nombre, logotipo, servicios y precios, horario, barberos, WhatsApp, dirección y fotos.
Criterios de aceptación: sitio visible en celular, precios y horario aprobados, mensaje de WhatsApp recibido y QR probado.
Riesgos: entrega tardía de información o fotos; mitigación: pedirlas en la primera reunión.
Por confirmar: nombre, contacto, WhatsApp, dirección y precios (los del sitio son ejemplos).')
  RETURNING id INTO v_proyecto;

  INSERT INTO tareas (nombre, descripcion, proyecto_id, responsable_id, fecha_limite, estado, completado_en)
  SELECT t.nombre, t.detalle, v_proyecto, v_usuario, t.fecha, 'completada', (t.fecha + TIME '18:00') AT TIME ZONE 'America/Mexico_City'
  FROM (VALUES
    ('Reunión inicial con la barbería', 'Confirmar nombre, servicios, precios, horarios, barberos, WhatsApp, dirección y fotos. Acordar precio y cobrar anticipo.', DATE '2026-11-22'),
    ('Definir estructura y estilo del sitio', 'Colores, logotipo y secciones.', DATE '2026-11-23'),
    ('Cargar servicios, precios y duración', 'Editar public/barberia/config.js.', DATE '2026-11-23'),
    ('Cargar barberos y horarios de atención', 'Incluir días de descanso.', DATE '2026-11-24'),
    ('Configurar solicitud de cita por WhatsApp', 'Enviar un mensaje de prueba al número real.', DATE '2026-11-25'),
    ('Agregar ubicación, redes y fotografías', 'Usar solo fotos autorizadas por el negocio.', DATE '2026-11-26'),
    ('Probar en celular y computadora', 'Corregir textos, precios y horarios.', DATE '2026-11-27'),
    ('Publicar y generar código QR', 'Probar el QR impreso y en pantalla.', DATE '2026-11-27'),
    ('Entregar, capacitar y cobrar saldo', 'Antes de entregar, poner borrador: false en config.js.', DATE '2026-11-28')
  ) AS t(nombre, detalle, fecha);

  INSERT INTO archivos_proyecto (proyecto_id, nombre_archivo, url_o_ruta, subido_por)
  VALUES (v_proyecto, 'Sitio de la barbería', '/barberia/', v_usuario);
END
$carga$;
