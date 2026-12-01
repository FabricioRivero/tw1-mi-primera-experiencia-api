import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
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
import { CurrentUser } from '../auth/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { Permissions } from '../auth/authorization/permissions.decorator.js';
import { PermissionsGuard } from '../auth/guards/permissions.guard.js';
import type { UsuarioAutenticado } from '../auth/interfaces/usuario-autenticado.interface.js';
import { PaginacionDto } from '../common/dto/paginacion.dto.js';
import { InvitarCandidatoDto } from './dto/invitar-candidato.dto.js';
import { InvitacionesService } from './invitaciones.service.js';

@ApiTags('Invitaciones')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Permissions('invitaciones:gestionar')
@Controller('candidatos')
export class InvitacionesCandidatosController {
  constructor(private readonly invitaciones: InvitacionesService) {}

  @Post(':id/invitaciones')
  @ApiOperation({
    summary: 'Invitar a un candidato a postular a una oferta',
    description:
      'La invitación queda PENDIENTE. El candidato debe postular a esta oferta para que pase a ACEPTADA. No se puede invitar si ya postuló o si ya existe una invitación para esa oferta.',
  })
  @ApiParam({
    name: 'id',
    format: 'uuid',
    description: 'ID del candidato, tomado de id en GET /api/v1/candidatos.',
  })
  invitar(
    @CurrentUser() user: UsuarioAutenticado,
    @Param('id', ParseUUIDPipe) candidatoId: string,
    @Body() dto: InvitarCandidatoDto,
  ) {
    return this.invitaciones.invitar(user.sub, candidatoId, dto.ofertaId);
  }
}

@ApiTags('Invitaciones')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Permissions('invitaciones:responder')
@Controller('invitaciones')
export class InvitacionesCandidatoController {
  constructor(private readonly invitaciones: InvitacionesService) {}

  @Get('me')
  @ApiOperation({
    summary: 'Listar las invitaciones recibidas por el candidato autenticado',
    description:
      'Lista invitaciones de todas las organizaciones e incluye la oferta relacionada. Una invitación PENDIENTE pasa a ACEPTADA al enviar la postulación o a RECHAZADA al rechazarla.',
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
  listar(
    @CurrentUser() user: UsuarioAutenticado,
    @Query() query: PaginacionDto,
  ) {
    return this.invitaciones.listarInvitacionesCandidato(user.sub, query);
  }

  @Patch(':id/rechazo')
  @ApiOperation({
    summary: 'Rechazar una invitación recibida',
    description:
      'Solo el candidato destinatario puede rechazar una invitación PENDIENTE.',
  })
  @ApiParam({
    name: 'id',
    format: 'uuid',
    description:
      'ID de invitación, tomado de content[].id en GET /api/v1/invitaciones/me.',
  })
  rechazar(
    @CurrentUser() user: UsuarioAutenticado,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.invitaciones.rechazarInvitacion(user.sub, id);
  }
}

@ApiTags('Invitaciones')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Permissions('invitaciones:gestionar')
@Controller('organizaciones/me/invitaciones')
export class InvitacionesOrganizacionController {
  constructor(private readonly invitaciones: InvitacionesService) {}

  @Get()
  @ApiOperation({
    summary: 'Listar invitaciones enviadas por la organización autenticada',
    description:
      'Solo incluye invitaciones a ofertas de la organización verificada.',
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
  listar(
    @CurrentUser() user: UsuarioAutenticado,
    @Query() query: PaginacionDto,
  ) {
    return this.invitaciones.listarInvitacionesOrganizacion(user.sub, query);
  }

  @Delete(':id')
  @ApiOperation({
    summary: 'Cancelar una invitación enviada por tu organización',
    description:
      'Elimina una invitación PENDIENTE propia. No se pueden eliminar invitaciones respondidas ni las enviadas por otra organización.',
  })
  @ApiParam({
    name: 'id',
    format: 'uuid',
    description:
      'ID de invitación, tomado de content[].id en GET /api/v1/organizaciones/me/invitaciones.',
  })
  eliminar(
    @CurrentUser() user: UsuarioAutenticado,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.invitaciones.eliminarInvitacionOrganizacion(user.sub, id);
  }
}
