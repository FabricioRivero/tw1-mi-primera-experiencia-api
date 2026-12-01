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
  ApiBody,
  ApiBearerAuth,
  ApiExtraModels,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
  getSchemaPath,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { Permissions } from '../auth/authorization/permissions.decorator.js';
import { PermissionsGuard } from '../auth/guards/permissions.guard.js';
import type { UsuarioAutenticado } from '../auth/interfaces/usuario-autenticado.interface.js';
import { OfertasService } from './ofertas.service.js';
import {
  ActualizarOportunidadDto,
  CrearOportunidadDto,
  ListarOportunidadesDto,
  DocumentoSolicitadoOportunidadDto,
  RequisitoOportunidadDto,
} from './dto/crear-oportunidad.dto.js';
import { ExtenderPlazoDto } from './dto/extender-plazo.dto.js';
import { EJEMPLOS_EXTENDER_PLAZO } from './ofertas.swagger-examples.js';

@ApiTags('Ofertas')
@Controller('ofertas')
export class OfertasController {
  constructor(private readonly ofertas: OfertasService) {}

  @Get()
  @ApiOperation({
    summary: 'Listar oportunidades abiertas disponibles para postular',
    description:
      'Devuelve ofertas ABIERTAS, no vencidas ni suspendidas, de organizaciones activas y verificadas. Una oferta vencida se oculta aunque su estado almacenado todavía sea ABIERTA; la consulta no cambia su estado. Puedes filtrar por texto de título, tipo, modalidad y ciudad; los filtros se pueden combinar.',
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
  @ApiQuery({ name: 'q', required: false, description: 'Busca por título.' })
  @ApiQuery({
    name: 'tipoOportunidadId',
    required: false,
    format: 'uuid',
    description: 'Filtra por el ID del tipo de oportunidad.',
  })
  @ApiQuery({
    name: 'modalidadId',
    required: false,
    format: 'uuid',
    description: 'Filtra por el ID de la modalidad.',
  })
  @ApiQuery({
    name: 'ubicacionId',
    required: false,
    format: 'uuid',
    description: 'Filtra por el ID de la ubicación o ciudad.',
  })
  listar(@Query() query: ListarOportunidadesDto) {
    return this.ofertas.listar(query);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Consultar el detalle público de una oportunidad',
    description:
      'Devuelve únicamente ofertas ABIERTAS, no vencidas ni suspendidas, pertenecientes a organizaciones activas y verificadas; aplica las mismas reglas de visibilidad que el listado público. Una oferta vencida se oculta aunque su estado almacenado todavía sea ABIERTA; la consulta no cambia su estado. Si la oferta no está disponible, responde 404.',
  })
  @ApiParam({
    name: 'id',
    format: 'uuid',
    description: 'ID de la oferta, tomado de id en GET /api/v1/ofertas.',
  })
  obtener(@Param('id', ParseUUIDPipe) id: string) {
    return this.ofertas.obtener(id);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions('oportunidades:administrar')
  @ApiBearerAuth()
  @ApiExtraModels(
    ActualizarOportunidadDto,
    RequisitoOportunidadDto,
    DocumentoSolicitadoOportunidadDto,
  )
  @ApiBody({
    schema: { $ref: getSchemaPath(ActualizarOportunidadDto) },
  })
  @ApiOperation({
    summary: 'Editar una oportunidad propia',
    description:
      'Solo la organización propietaria puede editarla; una oportunidad cerrada no puede modificarse. Envía únicamente los campos que quieres cambiar. Si envías requisitos o documentosSolicitados, reemplazas la lista completa; envía [] para quitar todos. Si hay postulaciones activas, un cambio real de modalidad, remuneración/monto o requisitos genera una notificación a cada postulante activo; los cambios a postulaciones terminales no se notifican.',
  })
  @ApiParam({
    name: 'id',
    format: 'uuid',
    description:
      'ID de la oferta propia, tomado de GET /api/v1/organizaciones/me/ofertas.',
  })
  actualizar(
    @CurrentUser() user: UsuarioAutenticado,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ActualizarOportunidadDto,
  ) {
    return this.ofertas.actualizar(user.sub, id, dto);
  }

  @Get(':id/versiones')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions('oportunidades:administrar')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Consultar el historial de versiones de una oportunidad propia',
    description:
      'Solo la organización propietaria puede consultar el historial.',
  })
  @ApiParam({
    name: 'id',
    format: 'uuid',
    description: 'ID de la oferta propia.',
  })
  listarVersiones(
    @CurrentUser() user: UsuarioAutenticado,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.ofertas.listarVersiones(user.sub, id);
  }

  @Patch(':id/pausa')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions('oportunidades:administrar')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Pausar una oportunidad propia',
    description: 'Cambia el estado de la oportunidad a pausada.',
  })
  @ApiParam({
    name: 'id',
    format: 'uuid',
    description: 'ID de la oferta propia.',
  })
  pausar(
    @CurrentUser() user: UsuarioAutenticado,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.ofertas.cambiarEstado(user.sub, id, 'pausa');
  }

  @Patch(':id/reactivacion')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions('oportunidades:administrar')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Reactivar una oportunidad pausada',
    description:
      'Reabre la oportunidad propia si cumple las condiciones para estar abierta.',
  })
  @ApiParam({
    name: 'id',
    format: 'uuid',
    description: 'ID de la oferta propia.',
  })
  reactivar(
    @CurrentUser() user: UsuarioAutenticado,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.ofertas.cambiarEstado(user.sub, id, 'reactivacion');
  }

  @Patch(':id/cierre')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions('oportunidades:administrar')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Cerrar una oportunidad propia',
    description:
      'Cierra la oportunidad para que deje de recibir postulaciones.',
  })
  @ApiParam({
    name: 'id',
    format: 'uuid',
    description: 'ID de la oferta propia.',
  })
  cerrar(
    @CurrentUser() user: UsuarioAutenticado,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.ofertas.cambiarEstado(user.sub, id, 'cierre');
  }

  @Patch(':id/plazo')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions('oportunidades:administrar')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Extender el plazo de postulación',
    description:
      'Actualiza la fecha límite de una oportunidad propia que no esté CERRADA a una fecha futura. No reabre oportunidades cerradas; las ofertas vencidas se ocultan por fecha, pero su estado almacenado no se modifica automáticamente.',
  })
  @ApiParam({
    name: 'id',
    format: 'uuid',
    description: 'ID de la oferta propia.',
  })
  @ApiExtraModels(ExtenderPlazoDto)
  @ApiBody({
    schema: { $ref: getSchemaPath(ExtenderPlazoDto) },
    examples: EJEMPLOS_EXTENDER_PLAZO,
  })
  extenderPlazo(
    @CurrentUser() user: UsuarioAutenticado,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ExtenderPlazoDto,
  ) {
    return this.ofertas.extenderPlazo(user.sub, id, dto.fechaLimite);
  }
}

@ApiTags('Organizaciones')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Permissions('oportunidades:administrar')
@Controller('organizaciones/me/ofertas')
export class OfertasPropiasController {
  constructor(private readonly ofertas: OfertasService) {}

  @Get()
  @ApiOperation({
    summary: 'Listar las oportunidades de la organización autenticada',
  })
  listar(@CurrentUser() user: UsuarioAutenticado) {
    return this.ofertas.listarPropias(user.sub);
  }

  @Post()
  @ApiOperation({
    summary: 'Crear una oportunidad para la organización propia',
    description:
      'Solo una organización verificada puede publicarla. En el cuerpo son obligatorios titulo, descripcion, tipoOportunidadId, modalidadId, ubicacionId, vacantes y fechaLimite. Los demás campos son opcionales; carreraIds, requisitos y documentosSolicitados pueden omitirse o enviarse como listas.',
  })
  crear(
    @CurrentUser() user: UsuarioAutenticado,
    @Body() dto: CrearOportunidadDto,
  ) {
    return this.ofertas.crear(user.sub, dto);
  }
}
