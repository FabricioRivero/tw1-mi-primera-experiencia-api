import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBody,
  ApiBearerAuth,
  ApiExtraModels,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
  ApiUnprocessableEntityResponse,
  getSchemaPath,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import type { UsuarioAutenticado } from '../auth/interfaces/usuario-autenticado.interface.js';
import { Permissions } from '../auth/authorization/permissions.decorator.js';
import { PermissionsGuard } from '../auth/guards/permissions.guard.js';
import { PostulacionesService } from '../postulaciones/postulaciones.service.js';
import { PostularDto } from '../postulaciones/dto/postular.dto.js';
import { CandidatoPostulacionService } from './candidato-postulacion.service.js';
import { EJEMPLOS_POSTULACION } from './candidato-postulacion.swagger-examples.js';
import { PaginationQueryDto } from './dto/pagination-query.dto.js';

@ApiTags('Candidato - postulaciones')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Permissions('postulaciones:candidato')
@Controller()
export class CandidatoPostulacionController {
  constructor(
    private readonly postulaciones: CandidatoPostulacionService,
    private readonly postulacionesCompartidas: PostulacionesService,
  ) {}

  @Post('ofertas/:ofertaId/postulaciones/validacion')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Validar perfil completo y requisitos antes de postular',
    description:
      'Exige datos personales y académicos completos, opciones activas de universidad/carrera/ciudad, al menos una habilidad activa y las tres secciones respondidas. Si una sección indica TIENE, debe contener al menos un registro. Los documentos dependen de la oportunidad.',
  })
  @ApiParam({
    name: 'ofertaId',
    format: 'uuid',
    description: 'ID de la oferta, tomado de id en GET /api/v1/ofertas.',
  })
  validar(
    @CurrentUser() user: UsuarioAutenticado,
    @Param('ofertaId', ParseUUIDPipe) ofertaId: string,
  ) {
    return this.postulaciones.validar(user.sub, ofertaId);
  }

  @Post('ofertas/:ofertaId/postulaciones')
  @ApiExtraModels(PostularDto)
  @ApiBody({
    schema: { $ref: getSchemaPath(PostularDto) },
    examples: EJEMPLOS_POSTULACION,
  })
  @ApiOperation({
    summary: 'Enviar una postulación con el perfil completo',
    description:
      'El perfil se obtiene de la cuenta autenticada y no se envía en el body. Envía solo los IDs de tus documentos requeridos por la oferta. Solo se permite una postulación histórica por candidato y oferta. Si tienes una invitación pendiente para esta oferta, se vincula y acepta automáticamente.',
  })
  @ApiParam({
    name: 'ofertaId',
    format: 'uuid',
    description: 'ID de la oferta, tomado de id en GET /api/v1/ofertas.',
  })
  @ApiUnprocessableEntityResponse({
    description:
      'El perfil está incompleto o no cumple un requisito excluyente.',
  })
  postular(
    @CurrentUser() user: UsuarioAutenticado,
    @Param('ofertaId', ParseUUIDPipe) ofertaId: string,
    @Body() dto: PostularDto,
  ) {
    return this.postulaciones.postular(user.sub, ofertaId, dto);
  }

  @Get('postulaciones/me')
  @ApiOperation({
    summary: 'Listar las postulaciones del candidato autenticado',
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
  listarPropias(
    @CurrentUser() user: UsuarioAutenticado,
    @Query() query: PaginationQueryDto,
  ) {
    return this.postulaciones.listarPropias(user.sub, query.page, query.size);
  }

  @Get('postulaciones/:id')
  @Permissions('postulaciones-sistema:administrar')
  @ApiTags('Postulaciones')
  @ApiParam({
    name: 'id',
    format: 'uuid',
    description:
      'ID de la postulación. Tómalo del campo id al enviar una postulación, de content[].id en GET /api/v1/postulaciones/me o en GET /api/v1/ofertas/{ofertaId}/postulaciones.',
  })
  @ApiOperation({
    summary: 'Consultar una postulación propia o de una oferta propia',
    description:
      'El candidato dueño de la postulación o la organización dueña de la oferta puede consultar su detalle, historial, documentos y entrevistas.',
  })
  obtener(
    @CurrentUser() user: UsuarioAutenticado,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.postulacionesCompartidas.obtener(user.sub, id);
  }

  @Delete('postulaciones/:id')
  @ApiOperation({
    summary: 'Retirar una postulación activa no seleccionada',
    description:
      'Cambia su estado a RETIRADA y conserva el registro en el historial. No se permite volver a postular a la misma oferta.',
  })
  @ApiParam({
    name: 'id',
    format: 'uuid',
    description:
      'ID de la postulación, tomado de content[].id en GET /api/v1/postulaciones/me.',
  })
  retirar(
    @CurrentUser() user: UsuarioAutenticado,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.postulaciones.retirar(user.sub, id);
  }

  @Patch('postulaciones/:id/aceptacion')
  @ApiOperation({
    summary: 'Aceptar una oportunidad seleccionada',
    description:
      'Solo el candidato dueño puede aceptar una postulación en estado SELECCIONADA. La aceptación cambia el estado a ACEPTADA y conserva la vacante reservada.',
  })
  @ApiParam({
    name: 'id',
    format: 'uuid',
    description:
      'ID de la postulación seleccionada, tomado de content[].id en GET /api/v1/postulaciones/me.',
  })
  aceptarOferta(
    @CurrentUser() user: UsuarioAutenticado,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.postulaciones.aceptarOferta(user.sub, id);
  }

  @Patch('postulaciones/:id/rechazo-oportunidad')
  @ApiOperation({
    summary: 'Rechazar una oportunidad seleccionada',
    description:
      'Solo el candidato dueño puede rechazar una postulación en estado SELECCIONADA. Cambia el estado a RECHAZO_LA_OFERTA y libera la vacante.',
  })
  @ApiParam({
    name: 'id',
    format: 'uuid',
    description:
      'ID de la postulación seleccionada, tomado de content[].id en GET /api/v1/postulaciones/me.',
  })
  rechazarOferta(
    @CurrentUser() user: UsuarioAutenticado,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.postulaciones.rechazarOferta(user.sub, id);
  }
}
