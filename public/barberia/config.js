// Datos del negocio. Edita SOLO este archivo; los valores actuales son ejemplos por confirmar.
window.BARBERIA = {
  borrador: true,            // true muestra el aviso de "datos de ejemplo". Cambiar a false al entregar.
  nombre: 'Barbería (nombre por confirmar)',
  lema: 'Corte, barba y estilo con cita.',
  whatsapp: '',              // con lada de país, solo dígitos. Ejemplo de formato: 52XXXXXXXXXX
  direccion: '',             // dirección completa; genera el enlace al mapa
  servicios: [
    { nombre: 'Corte de cabello', minutos: 40, precio: 150 },
    { nombre: 'Arreglo de barba', minutos: 30, precio: 100 },
    { nombre: 'Corte y barba', minutos: 60, precio: 230 },
    { nombre: 'Corte infantil', minutos: 30, precio: 120 },
  ],
  barberos: ['Sin preferencia'],
  // 0 = domingo ... 6 = sábado. null = cerrado.
  horario: { 0: ['10:00', '15:00'], 1: null, 2: ['10:00', '20:00'], 3: ['10:00', '20:00'], 4: ['10:00', '20:00'], 5: ['10:00', '20:00'], 6: ['09:00', '19:00'] },
};
