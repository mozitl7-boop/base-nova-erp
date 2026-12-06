// Datos del negocio. Este es el único archivo que hay que editar.
window.BARBERIA = {
  borrador: true,   // Muestra al pie que los datos son de muestra. Poner false con datos reales.
  nombre: 'ADL Barbería',
  lema: 'Sucursal San Pablo Xochimehuacan. Corte y barba, aparta tu hora por WhatsApp.',
  whatsapp: '',     // lada de país y número, solo dígitos
  direccion: 'Priv. 5 de Mayo, San Pablo Xochimehuacan, 72014 Heroica Puebla de Zaragoza, Pue.',
  mapa: 'https://maps.app.goo.gl/VKgwbbKcJkNU5gTK9',   // enlace de Google Maps del local
  servicios: [
    { nombre: 'Corte clásico', minutos: 40, precio: 150 },
    { nombre: 'Barba con toalla caliente', minutos: 30, precio: 100 },
    { nombre: 'Corte y barba', minutos: 60, precio: 230 },
    { nombre: 'Corte para niño', minutos: 30, precio: 120 },
  ],
  barberos: ['El que esté libre'],
  // 0 = domingo ... 6 = sábado. null = cerrado.
  horario: { 0: ['10:00', '15:00'], 1: null, 2: ['10:00', '20:00'], 3: ['10:00', '20:00'], 4: ['10:00', '20:00'], 5: ['10:00', '20:00'], 6: ['09:00', '19:00'] },
};
