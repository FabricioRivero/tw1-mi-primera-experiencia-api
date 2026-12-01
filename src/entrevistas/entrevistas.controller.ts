import {
  Body,
  Controller,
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
import { Permissions } from '../auth/authorization/permissions.decorator.js';
import { PermissionsGuard } from '../auth/guards/permissions.guard.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import type { UsuarioAutenticado } from '../auth/interfaces/usuario-autenticado.interface.js';
import { PaginacionDto } from '../common/dto/paginacion.dto.js';
import { ActualizarEntrevistaDto } from './dto/actualizar-entrevista.dto.js';
import { CrearEntrevistaDto } from './dto/crear-entrevista.dto.js';
import { EntrevistasService } from './entrevistas.service.js';

@ApiTags('Entrevistas')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Permissions('entrevistas:leer')
@Controller()
export class EntrevistasController {
  constructor(private readonly entrevistas: EntrevistasService) {}

  @Post('postulaciones/:id/entrevistas')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions('entrevistas:gestionar')
  @ApiOperation({
    summary: 'Programar una entrevista para una postulación',
    description:
      'Solo la organización dueña de la oferta puede programarla y la postulación debe estar PRESELECCIONADA o EN_ENTREVISTA. La fecha y hora deben ser futuras.',
  })
  @ApiParam({
    name: 'id',
    format: 'uuid',
    description:
      'ID de la postulación, tomado de content[].id en GET /api/v1/ofertas/{ofertaId}/postulaciones.',
  })
  crear(
    @CurrentUser() user: UsuarioAutenticado,
    @Param('id', ParseUUIDPipe) postulacionId: string,
    @Body() dto: CrearEntrevistaDto,
  ) {
    return this.entrevistas.crear(user.sub, postulacionId, dto);
  }

  @Patch('entrevistas/:id')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions('entrevistas:gestionar')
  @ApiOperation({
    summary: 'Actualizar una entrevista programada',
    description:
      'Solo la organización dueña de la oferta puede modificar la entrevista. Envía únicamente los campos que quieres cambiar; los omitidos se conservan. Si cambias la fecha o la hora, la combinación resultante debe ser futura.',
  })
  @ApiParam({
    name: 'id',
    format: 'uuid',
    description:
      'ID de la entrevista, tomado de content[].id en GET /api/v1/entrevistas.',
  })
  actualizar(
    @CurrentUser() user: UsuarioAutenticado,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ActualizarEntrevistaDto,
  ) {
    return this.entrevistas.actualizar(user.sub, id, dto);
  }

  @Get('entrevistas/:id')
  @ApiOperation({
    summary: 'Consultar una entrevista',
    description:
      'La puede consultar el candidato participante o la organización dueña de la oferta.',
  })
  @ApiParam({
    name: 'id',
    format: 'uuid',
    description:
      'ID de la entrevista, tomado de content[].id en GET /api/v1/entrevistas.',
  })
  obtener(
    @CurrentUser() user: UsuarioAutenticado,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.entrevistas.obtener(user.sub, id);
  }

  @Get('entrevistas')
  @ApiOperation({
    summary: 'Listar entrevistas propias',
    description:
      'Incluye entrevistas de postulaciones del candidato autenticado o de ofertas de la organización autenticada.',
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
    return this.entrevistas.listar(user.sub, query);
  }
}
