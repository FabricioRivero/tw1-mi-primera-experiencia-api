import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { EstadoPostulacionSistema } from '../generated/prisma/enums.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import type { UsuarioAutenticado } from '../auth/interfaces/usuario-autenticado.interface.js';
import { Permissions } from '../auth/authorization/permissions.decorator.js';
import { PermissionsGuard } from '../auth/guards/permissions.guard.js';
import { CambiarEstadoPostulacionDto } from '../postulaciones/dto/postular.dto.js';
import { OrganizacionPostulacionService } from './organizacion-postulacion.service.js';
import { FiltroPostulacionesQueryDto } from './dto/filtro-postulaciones-query.dto.js';

@ApiTags('Organización - postulaciones')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Permissions('postulaciones:organizacion')
@Controller()
export class OrganizacionPostulacionController {
  constructor(private readonly postulaciones: OrganizacionPostulacionService) {}

  @Get('ofertas/:ofertaId/postulaciones')
  @ApiOperation({
    summary: 'Listar postulaciones de una oportunidad propia',
    description:
      'Solo la organización propietaria de la oferta puede consultarlas.',
  })
  @ApiParam({
    name: 'ofertaId',
    format: 'uuid',
    description:
      'ID de la oferta propia, tomado de GET /api/v1/organizaciones/me/ofertas.',
  })
  @ApiQuery({
    name: 'page',
    required: false,
    description: 'Página (por defecto 1).',
  })
  @ApiQuery({
    name: 'size',
    required: false,
    description: 'Elementos por página (por defecto 20; máximo 100).',
  })
  @ApiQuery({
    name: 'estado',
    required: false,
    enum: EstadoPostulacionSistema,
    description: 'Filtra por estado de postulación.',
  })
  listarPorOferta(
    @CurrentUser() user: UsuarioAutenticado,
    @Param('ofertaId', ParseUUIDPipe) ofertaId: string,
    @Query() query: FiltroPostulacionesQueryDto,
  ) {
    return this.postulaciones.listarPorOferta(
      user.sub,
      ofertaId,
      query.page,
      query.size,
      query.estado,
    );
  }

  @Patch('postulaciones/:id/estado')
  @ApiOperation({
    summary: 'Cambiar el estado de una postulación',
    description:
      'Solo la organización propietaria de la oferta asociada puede cambiar su estado. Transiciones: ENVIADA a EN_REVISION, PRESELECCIONADA o NO_SELECCIONADA; EN_REVISION a PRESELECCIONADA o NO_SELECCIONADA; PRESELECCIONADA a EN_ENTREVISTA, SELECCIONADA o NO_SELECCIONADA; EN_ENTREVISTA a SELECCIONADA o NO_SELECCIONADA. ACEPTADA y RETIRADA no se envían en este endpoint. La postulación queda de solo lectura y no se permiten cambios de estado mientras la oferta o una cuenta relacionada esté suspendida.',
  })
  @ApiParam({
    name: 'id',
    format: 'uuid',
    description:
      'ID de la postulación, tomado de content[].id en GET /api/v1/ofertas/{ofertaId}/postulaciones.',
  })
  cambiarEstado(
    @CurrentUser() user: UsuarioAutenticado,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CambiarEstadoPostulacionDto,
  ) {
    return this.postulaciones.cambiarEstado(user.sub, id, dto.estado);
  }
}
