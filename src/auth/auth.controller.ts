import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Ip,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiExtraModels,
  ApiForbiddenResponse,
  ApiInternalServerErrorResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
  getSchemaPath,
} from '@nestjs/swagger';
import { AuthService } from './auth.service.js';
import { LoginDto } from './dto/login.dto.js';
import { RegistrarCandidatoDto } from './dto/registrar-candidato.dto.js';
import { RegistrarOrganizacionDto } from './dto/registrar-organizacion.dto.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import { PermissionsGuard } from './guards/permissions.guard.js';
import { Permissions } from './authorization/permissions.decorator.js';
import { CurrentUser } from './current-user.decorator.js';
import type { UsuarioAutenticado } from './interfaces/usuario-autenticado.interface.js';
import {
  EJEMPLO_LOGIN,
  EJEMPLO_REGISTRO_CANDIDATO,
  EJEMPLO_REGISTRO_ORGANIZACION,
  EJEMPLO_SESION_ORGANIZACION,
} from './auth.swagger-examples.js';

@ApiTags('Autenticación')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('registro/candidato')
  @ApiOperation({
    summary: 'Registrar una cuenta y perfil base de candidato',
    description:
      'Crea la cuenta con correo, contraseña, nombres, apellidos y teléfono opcional. Los demás datos del perfil se completan después de iniciar sesión en PATCH /api/v1/candidatos/me.',
  })
  @ApiCreatedResponse({
    description: 'Cuenta y perfil de candidato creados.',
    schema: { example: EJEMPLO_REGISTRO_CANDIDATO },
  })
  @ApiBadRequestResponse({ description: 'Datos inválidos.' })
  @ApiConflictResponse({ description: 'El correo ya está registrado.' })
  @ApiTooManyRequestsResponse({
    description: 'El límite de registros por IP fue alcanzado.',
  })
  @ApiInternalServerErrorResponse({
    description: 'Error interno del servidor.',
  })
  registrarCandidato(@Body() dto: RegistrarCandidatoDto, @Ip() ip: string) {
    return this.auth.registrarCandidato(dto, ip);
  }

  @Post('registro/organizacion')
  @ApiExtraModels(RegistrarOrganizacionDto)
  @ApiBody({
    schema: { $ref: getSchemaPath(RegistrarOrganizacionDto) },
  })
  @ApiOperation({
    summary: 'Registrar una organización pendiente de verificación',
    description:
      'Crea la cuenta, el perfil y la solicitud inicial de verificación de una organización. Todos los campos del formulario son obligatorios, incluidos los catálogos de documentos: registro legal, representación legal y constancia del NIT. La cuenta queda ACTIVA y la organización PENDIENTE_DE_VERIFICACION.',
  })
  @ApiCreatedResponse({
    description: 'Cuenta y organización creadas.',
    schema: { example: EJEMPLO_REGISTRO_ORGANIZACION },
  })
  @ApiBadRequestResponse({
    description: 'Datos inválidos o documento no válido.',
  })
  @ApiConflictResponse({ description: 'El correo o NIT ya está registrado.' })
  @ApiTooManyRequestsResponse({
    description: 'El límite de registros por IP fue alcanzado.',
  })
  @ApiInternalServerErrorResponse({
    description: 'Error interno del servidor.',
  })
  registrarOrganizacion(
    @Body() dto: RegistrarOrganizacionDto,
    @Ip() ip: string,
  ) {
    return this.auth.registrarOrganizacion(dto, ip);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Iniciar sesión y obtener un JWT',
    description:
      'Envía el correo y su contraseña. Una organización pendiente de verificación puede iniciar sesión; la verificación se requiere para publicar oportunidades.',
  })
  @ApiOkResponse({
    description:
      'Sesión iniciada. Usa access_token como Bearer en rutas protegidas.',
    schema: { example: EJEMPLO_LOGIN },
  })
  @ApiBadRequestResponse({ description: 'Falta el correo o contraseña.' })
  @ApiUnauthorizedResponse({ description: 'Credenciales incorrectas.' })
  @ApiForbiddenResponse({
    description:
      'La cuenta está suspendida. Si fue por rechazo de verificación, el mensaje incluye las observaciones del administrador.',
  })
  @ApiTooManyRequestsResponse({
    description:
      'El límite por IP o los intentos fallidos por correo fueron alcanzados.',
  })
  login(@Body() dto: LoginDto, @Ip() ip: string) {
    return this.auth.login(dto, ip);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions('auth:sesion')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Consultar la sesión autenticada',
    description:
      'Devuelve el ID público, correo, rol y estado de la cuenta autenticada. Para organizaciones también devuelve estadoVerificacion.',
  })
  @ApiOkResponse({
    schema: { example: EJEMPLO_SESION_ORGANIZACION },
  })
  me(@CurrentUser() user: UsuarioAutenticado) {
    return this.auth.obtenerSesion(user.sub);
  }

  @Post('logout')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions('auth:sesion')
  @ApiBearerAuth()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'Token revocado.' })
  @ApiOperation({ summary: 'Cerrar sesión y revocar el token actual' })
  async logout(@CurrentUser() user: UsuarioAutenticado): Promise<void> {
    await this.auth.cerrarSesion(user);
  }
}
