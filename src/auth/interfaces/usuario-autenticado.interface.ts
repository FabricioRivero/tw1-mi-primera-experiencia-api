export interface UsuarioAutenticado {
  sub: number;
  email: string;
  rol: string;
  jti?: string;
  iat?: number;
  exp?: number;
}
