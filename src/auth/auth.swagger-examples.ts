export const EJEMPLO_REGISTRO_CANDIDATO = {
  id: '00000000-0000-4000-8000-000000000010',
  correo: 'postulante@ejemplo.com',
  rol: 'CANDIDATO',
  estadoCuenta: 'ACTIVA',
};

export const EJEMPLO_REGISTRO_ORGANIZACION = {
  id: '00000000-0000-4000-8000-000000000010',
  correo: 'cuenta@saludvida.org.bo',
  rol: 'ORGANIZACION',
  estadoCuenta: 'ACTIVA',
  estadoVerificacion: 'PENDIENTE_DE_VERIFICACION',
};

export const EJEMPLO_LOGIN = {
  access_token: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
  token_type: 'Bearer',
  expires_in: 3600,
  usuario: {
    id: '00000000-0000-4000-8000-000000000010',
    correo: 'cuenta@saludvida.org.bo',
    rol: 'ORGANIZACION',
    estadoCuenta: 'ACTIVA',
  },
};

export const EJEMPLO_SESION_ORGANIZACION = {
  id: '00000000-0000-4000-8000-000000000010',
  correo: 'cuenta@saludvida.org.bo',
  rol: 'ORGANIZACION',
  estadoCuenta: 'ACTIVA',
  estadoVerificacion: 'PENDIENTE_DE_VERIFICACION',
};
