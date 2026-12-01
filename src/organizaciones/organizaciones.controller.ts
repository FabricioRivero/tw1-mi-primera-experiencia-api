import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiNotFoundResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import type { UsuarioAutenticado } from '../auth/interfaces/usuario-autenticado.interface.js';
import { Permissions } from '../auth/authorization/permissions.decorator.js';
import { PermissionsGuard } from '../auth/guards/permissions.guard.js';
import { EstadoVerificacion } from '../generated/prisma/enums.js';
import { CrearDocumentoSimuladoDto } from '../candidatos/dto/item-perfil.dto.js';
import {
  ActualizarOrganizacionDto,
  EnviarVerificacionDto,
  ResolverVerificacionDto,
} from './dto/organizacion.dto.js';
import { OrganizacionesService } from './organizaciones.service.js';
import { FiltroVerificacionDto } from './dto/filtro-verificacion.dto.js';

@ApiTags('Organizaciones')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Permissions('organizaciones:administrar')
@Controller('organizaciones/me')
export class OrganizacionesController {
  constructor(private readonly organizaciones: OrganizacionesService) {}

  @Get()
  @ApiOperation({
    summary: 'Consultar el perfil de la organización autenticada',
  })
  obtener(@CurrentUser() user: UsuarioAutenticado) {
    return this.organizaciones.obtener(user.sub);
  }

  @Patch()
  @ApiOperation({
    summary: 'Actualizar el perfil de la organización propia',
    description:
      'Antes de la verificación se pueden modificar todos los campos del perfil. Una organización verificada solo puede cambiar correoInstitucional, telefono, ciudadId y representante; los cambios a razón social, tipo, rubro o NIT se rechazan.',
  })
  actualizar(
    @CurrentUser() user: UsuarioAutenticado,
    @Body() dto: ActualizarOrganizacionDto,
  ) {
    return this.organizaciones.actualizar(user.sub, dto);
  }

  @Get('documentos')
  @ApiOperation({
    summary: 'Listar los documentos registrados por la organización',
    description:
      'Devuelve metadatos de documentos simulados; no contiene archivos descargables.',
  })
  listarDocumentos(@CurrentUser() user: UsuarioAutenticado) {
    return this.organizaciones.listarDocumentos(user.sub);
  }

  @Put('documentos/:docId')
  @ApiOperation({
    summary: 'Reemplazar un documento propio antes de la verificación',
    description:
      'Reemplaza los metadatos del documento indicado; no carga un archivo real. Solo se permite antes de que la organización esté verificada y no puede duplicar el tipo de otro documento.',
  })
  @ApiParam({
    name: 'docId',
    format: 'uuid',
    description:
      'ID del documento propio, tomado de content[].id en GET /api/v1/organizaciones/me/documentos.',
  })
  reemplazarDocumento(
    @CurrentUser() user: UsuarioAutenticado,
    @Param('docId', ParseUUIDPipe) docId: string,
    @Body() dto: CrearDocumentoSimuladoDto,
  ) {
    return this.organizaciones.reemplazarDocumento(user.sub, docId, dto);
  }

  @Post('verificacion')
  @ApiOperation({
    summary: 'Reenviar una solicitud después de corregir documentos',
    description:
      'La primera solicitud se crea automáticamente al registrar la organización. Usa este endpoint solo después de que el administrador haya solicitado correcciones y hayas reemplazado los documentos con PUT. Envía sus IDs e incluye un documento de cada tipo requerido, sin repetir tipos.',
  })
  enviarVerificacion(
    @CurrentUser() user: UsuarioAutenticado,
    @Body() dto: EnviarVerificacionDto,
  ) {
    return this.organizaciones.enviarVerificacion(user.sub, dto);
  }
}

@ApiTags('Administración')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Permissions('admin:administrar')
@Controller('admin/verificaciones')
export class VerificacionesAdminController {
  constructor(private readonly organizaciones: OrganizacionesService) {}

  @Get()
  @ApiOperation({
    summary: 'Listar solicitudes de verificación de organizaciones',
    description:
      'Consulta las solicitudes que las organizaciones enviaron para verificar su identidad y documentación. Devuelve cada solicitud con su estado y un resumen de la organización, ordenadas de la más antigua a la más reciente.',
  })
  @ApiQuery({
    name: 'estado',
    required: false,
    enum: EstadoVerificacion,
    description: 'Filtra las solicitudes por su estado de verificación.',
  })
  listar(@Query() query: FiltroVerificacionDto) {
    return this.organizaciones.listarVerificaciones(query.estado);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Consultar el detalle de una solicitud de verificación',
  })
  @ApiParam({
    name: 'id',
    format: 'uuid',
    description:
      'ID de la solicitud de verificación. Cópialo del campo id de un elemento en content[] de GET /api/v1/admin/verificaciones.',
  })
  obtener(@Param('id', ParseUUIDPipe) id: string) {
    return this.organizaciones.obtenerVerificacion(id);
  }

  @Get(':id/documentos/:docId')
  @ApiOperation({
    summary: 'Consultar un documento adjunto a la solicitud',
    description:
      'Devuelve los metadatos del documento y una referencia de descarga simulada. Actualmente no se almacena ni se entrega el archivo PDF real.',
  })
  @ApiParam({
    name: 'id',
    format: 'uuid',
    description:
      'ID de la solicitud de verificación, tomado de content[].id en GET /api/v1/admin/verificaciones.',
  })
  @ApiParam({
    name: 'docId',
    format: 'uuid',
    description:
      'ID del documento adjunto, tomado de documentos[].documentoId o documentos[].documento.id en GET /api/v1/admin/verificaciones/{id}.',
  })
  @ApiNotFoundResponse({
    description: 'La solicitud no existe o el documento no pertenece a ella.',
  })
  obtenerDocumento(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('docId', ParseUUIDPipe) docId: string,
  ) {
    return this.organizaciones.obtenerDocumentoVerificacion(id, docId);
  }

  @Patch(':id/aprobacion')
  @ApiOperation({
    summary: 'Aprobar una solicitud de verificación',
    description:
      'Aprueba la solicitud indicada. No requiere cuerpo ni observaciones.',
  })
  @ApiParam({
    name: 'id',
    format: 'uuid',
    description:
      'ID de la solicitud, tomado del campo id en content[] de GET /api/v1/admin/verificaciones.',
  })
  aprobar(@Param('id', ParseUUIDPipe) id: string) {
    return this.organizaciones.resolverVerificacion(id, 'aprobacion');
  }

  @Patch(':id/correcciones')
  @ApiOperation({
    summary: 'Solicitar correcciones para una solicitud de verificación',
    description:
      'Cambia el estado de la solicitud a REQUIERE_CORRECCIONES y envía las observaciones a la organización.',
  })
  @ApiParam({
    name: 'id',
    format: 'uuid',
    description:
      'ID de solicitud, tomado de content[].id en GET /api/v1/admin/verificaciones.',
  })
  solicitarCorrecciones(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ResolverVerificacionDto,
  ) {
    return this.organizaciones.resolverVerificacion(
      id,
      'correcciones',
      dto.observaciones,
    );
  }

  @Patch(':id/rechazo')
  @ApiOperation({
    summary: 'Rechazar una solicitud de verificación',
    description:
      'Marca la solicitud como RECHAZADA y suspende la cuenta de la organización. Envía las observaciones del rechazo.',
  })
  @ApiParam({
    name: 'id',
    format: 'uuid',
    description:
      'ID de solicitud, tomado de content[].id en GET /api/v1/admin/verificaciones.',
  })
  rechazar(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ResolverVerificacionDto,
  ) {
    return this.organizaciones.resolverVerificacion(
      id,
      'rechazo',
      dto.observaciones,
    );
  }
}
