import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { Permissions } from '../auth/authorization/permissions.decorator.js';
import { PermissionsGuard } from '../auth/guards/permissions.guard.js';
import type { UsuarioAutenticado } from '../auth/interfaces/usuario-autenticado.interface.js';
import { PostulacionesService } from './postulaciones.service.js';

@ApiTags('Postulaciones')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Permissions('postulaciones-sistema:administrar')
@Controller()
export class PostulacionesController {
  constructor(private readonly postulaciones: PostulacionesService) {}

  @Get('postulaciones/:id/documentos/:docId')
  @ApiParam({
    name: 'id',
    format: 'uuid',
    description:
      'ID de la postulación. Tómalo del campo id en GET /api/v1/postulaciones/{id}.',
  })
  @ApiParam({
    name: 'docId',
    format: 'uuid',
    description:
      'ID del documento adjunto: campo documentos[].id de GET /api/v1/postulaciones/{id}.',
  })
  @ApiOperation({
    summary: 'Consultar metadatos de un PDF simulado de una postulación',
    description:
      'El candidato dueño de la postulación o la organización dueña de la oferta puede consultarlo. Retorna metadatos del documento; no descarga el archivo real.',
  })
  obtenerDocumento(
    @CurrentUser() user: UsuarioAutenticado,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('docId', ParseUUIDPipe) docId: string,
  ) {
    return this.postulaciones.obtenerDocumento(user.sub, id, docId);
  }
}
