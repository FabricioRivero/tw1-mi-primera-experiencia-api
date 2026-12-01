import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiExtraModels,
  getSchemaPath,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import type { UsuarioAutenticado } from '../auth/interfaces/usuario-autenticado.interface.js';
import { Permissions } from '../auth/authorization/permissions.decorator.js';
import { PermissionsGuard } from '../auth/guards/permissions.guard.js';
import { CandidatosService } from './candidatos.service.js';
import {
  ActualizarOtrasHabilidadesCandidatoDto,
  AgregarHabilidadCandidatoDto,
  ActualizarPerfilCandidatoDto,
} from './dto/actualizar-perfil-candidato.dto.js';
import {
  CrearDocumentoSimuladoDto,
  ExperienciaItemDto,
  ItemPerfilDto,
  ProyectoItemDto,
  ActualizarRespuestaSeccionDto,
  VoluntariadoItemDto,
} from './dto/item-perfil.dto.js';
import {
  EJEMPLOS_ACTUALIZAR_EXPERIENCIA,
  EJEMPLOS_ACTUALIZAR_PERFIL_CANDIDATO,
  EJEMPLOS_ACTUALIZAR_PROYECTO,
  EJEMPLOS_ACTUALIZAR_VOLUNTARIADO,
  EJEMPLOS_CREAR_DOCUMENTO_CANDIDATO,
  EJEMPLOS_CREAR_EXPERIENCIA,
  EJEMPLOS_CREAR_PROYECTO,
  EJEMPLOS_CREAR_VOLUNTARIADO,
} from './candidatos.swagger-examples.js';

@ApiTags('Candidatos')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Permissions('candidatos:administrar')
@Controller('candidatos/me')
export class CandidatosController {
  constructor(private readonly candidatos: CandidatosService) {}

  @Get()
  @ApiOperation({ summary: 'Consultar el perfil completo del candidato' })
  obtenerPerfil(@CurrentUser() user: UsuarioAutenticado) {
    return this.candidatos.obtenerPerfil(user.sub);
  }

  @Patch()
  @ApiExtraModels(ActualizarPerfilCandidatoDto)
  @ApiBody({
    schema: { $ref: getSchemaPath(ActualizarPerfilCandidatoDto) },
    examples: EJEMPLOS_ACTUALIZAR_PERFIL_CANDIDATO,
  })
  @ApiOperation({
    summary: 'Actualizar parcialmente el perfil del candidato',
    description:
      'Envía solo los campos a actualizar. Los UUIDs de universidad, carrera y ciudad los encuentra en GET /api/v1/catalogos/habilidades. ESTUDIANTE_ACTIVO usa periodoTipo (SEMESTRE o ANIO) y periodoNumero; EGRESADO usa anioEgreso; TITULADO usa anioTitulacion. El perfil puede quedar incompleto hasta postular.',
  })
  @ApiBadRequestResponse({
    description:
      'Período académico fuera de rango o ID de catálogo inexistente, inactivo o de tipo incorrecto.',
  })
  actualizarPerfil(
    @CurrentUser() user: UsuarioAutenticado,
    @Body() dto: ActualizarPerfilCandidatoDto,
  ) {
    return this.candidatos.actualizarPerfil(user.sub, dto);
  }

  @Post('habilidades')
  @ApiExtraModels(AgregarHabilidadCandidatoDto)
  @ApiBody({
    schema: { $ref: getSchemaPath(AgregarHabilidadCandidatoDto) },
  })
  @ApiOperation({
    summary: 'Agregar una habilidad del catálogo al perfil del candidato',
    description:
      'Cada POST agrega una habilidad activa del catálogo y conserva las ya guardadas. Obtén el habilidadId con GET /api/v1/catalogos/habilidades.',
  })
  @ApiBadRequestResponse({
    description: 'El ID no corresponde a una habilidad activa del catálogo.',
  })
  @ApiConflictResponse({
    description: 'La habilidad ya está agregada al perfil.',
  })
  agregarHabilidad(
    @CurrentUser() user: UsuarioAutenticado,
    @Body() dto: AgregarHabilidadCandidatoDto,
  ) {
    return this.candidatos.agregarHabilidad(user.sub, dto);
  }

  @Patch('habilidades/otras')
  @ApiExtraModels(ActualizarOtrasHabilidadesCandidatoDto)
  @ApiBody({
    schema: { $ref: getSchemaPath(ActualizarOtrasHabilidadesCandidatoDto) },
  })
  @ApiOperation({
    summary: 'Actualizar el texto libre de habilidades',
    description:
      'Actualiza únicamente otrasHabilidades; las habilidades del catálogo no se modifican. Envía null para borrar el texto.',
  })
  actualizarOtrasHabilidades(
    @CurrentUser() user: UsuarioAutenticado,
    @Body() dto: ActualizarOtrasHabilidadesCandidatoDto,
  ) {
    return this.candidatos.actualizarOtrasHabilidades(user.sub, dto);
  }

  @Delete('habilidades/otras')
  @ApiOperation({
    summary: 'Eliminar el texto libre de habilidades',
    description:
      'Borra otrasHabilidades sin modificar las habilidades seleccionadas del catálogo.',
  })
  eliminarOtrasHabilidades(@CurrentUser() user: UsuarioAutenticado) {
    return this.candidatos.eliminarOtrasHabilidades(user.sub);
  }

  @Delete('habilidades/:habilidadId')
  @ApiParam({
    name: 'habilidadId',
    format: 'uuid',
    description: 'ID de la habilidad que se quitará del perfil.',
  })
  @ApiOperation({
    summary: 'Eliminar una habilidad del perfil por ID',
  })
  eliminarHabilidad(
    @CurrentUser() user: UsuarioAutenticado,
    @Param('habilidadId', new ParseUUIDPipe()) habilidadId: string,
  ) {
    return this.candidatos.eliminarHabilidad(user.sub, habilidadId);
  }

  @Get('experiencia')
  @ApiOperation({ summary: 'Listar registros de experiencia propios' })
  listarExperiencia(@CurrentUser() user: UsuarioAutenticado) {
    return this.candidatos.listarItems(user.sub, 'experiencia');
  }

  @Patch('experiencia')
  @ApiExtraModels(ActualizarRespuestaSeccionDto)
  @ApiBody({
    schema: { $ref: getSchemaPath(ActualizarRespuestaSeccionDto) },
  })
  @ApiOperation({
    summary: 'Actualizar respuesta sobre experiencia',
    description:
      'Usa TIENE para habilitar el registro de experiencias. NINGUNA solo se acepta cuando no hay registros; elimina uno con DELETE /api/v1/candidatos/me/experiencia/{itemId} o todos con DELETE /api/v1/candidatos/me/experiencia.',
  })
  actualizarRespuestaExperiencia(
    @CurrentUser() user: UsuarioAutenticado,
    @Body() dto: ActualizarRespuestaSeccionDto,
  ) {
    return this.candidatos.actualizarRespuestaSeccion(
      user.sub,
      'experiencia',
      dto.respuesta,
    );
  }

  @Post('experiencia')
  @ApiExtraModels(ExperienciaItemDto)
  @ApiBody({
    schema: { $ref: getSchemaPath(ExperienciaItemDto) },
    examples: EJEMPLOS_CREAR_EXPERIENCIA,
  })
  @ApiOperation({
    summary: 'Registrar una experiencia',
    description:
      'Solo permite registrar si la sección ya está marcada como TIENE. Si está en SIN_RESPONDER o NINGUNA, primero usa PATCH /api/v1/candidatos/me/experiencia con respuesta TIENE.',
  })
  crearExperiencia(
    @CurrentUser() user: UsuarioAutenticado,
    @Body() dto: ExperienciaItemDto,
  ) {
    return this.candidatos.crearItem(user.sub, 'experiencia', dto);
  }

  @Patch('experiencia/:itemId')
  @ApiExtraModels(ExperienciaItemDto)
  @ApiParam({
    name: 'itemId',
    format: 'uuid',
    description: 'ID de la experiencia que se editará.',
  })
  @ApiBody({
    schema: { $ref: getSchemaPath(ExperienciaItemDto) },
    examples: EJEMPLOS_ACTUALIZAR_EXPERIENCIA,
  })
  @ApiOperation({ summary: 'Editar una experiencia por su ID' })
  actualizarExperienciaExistente(
    @CurrentUser() user: UsuarioAutenticado,
    @Param('itemId', new ParseUUIDPipe()) itemId: string,
    @Body() dto: ItemPerfilDto,
  ) {
    return this.candidatos.actualizarItem(user.sub, 'experiencia', itemId, dto);
  }

  @Delete('experiencia/:itemId')
  @ApiParam({
    name: 'itemId',
    format: 'uuid',
    description: 'ID de la experiencia que se eliminará.',
  })
  @ApiOperation({ summary: 'Eliminar una experiencia por su ID' })
  eliminarExperiencia(
    @CurrentUser() user: UsuarioAutenticado,
    @Param('itemId', new ParseUUIDPipe()) itemId: string,
  ) {
    return this.candidatos.eliminarItem(user.sub, 'experiencia', itemId);
  }

  @Delete('experiencia')
  @ApiOperation({
    summary: 'Eliminar todas las experiencias',
    description:
      'Elimina todos los registros de experiencia del candidato. No modifica la respuesta de la sección.',
  })
  eliminarTodasLasExperiencias(@CurrentUser() user: UsuarioAutenticado) {
    return this.candidatos.eliminarItems(user.sub, 'experiencia');
  }

  @Get('proyectos')
  @ApiOperation({ summary: 'Listar registros de proyectos propios' })
  listarProyectos(@CurrentUser() user: UsuarioAutenticado) {
    return this.candidatos.listarItems(user.sub, 'proyectos');
  }

  @Patch('proyectos')
  @ApiExtraModels(ActualizarRespuestaSeccionDto)
  @ApiBody({
    schema: { $ref: getSchemaPath(ActualizarRespuestaSeccionDto) },
  })
  @ApiOperation({
    summary: 'Actualizar respuesta sobre proyectos',
    description:
      'Usa TIENE para habilitar el registro de proyectos. NINGUNA solo se acepta cuando no hay proyectos registrados; elimina uno con DELETE /api/v1/candidatos/me/proyectos/{itemId} o todos con DELETE /api/v1/candidatos/me/proyectos.',
  })
  actualizarRespuestaProyectos(
    @CurrentUser() user: UsuarioAutenticado,
    @Body() dto: ActualizarRespuestaSeccionDto,
  ) {
    return this.candidatos.actualizarRespuestaSeccion(
      user.sub,
      'proyectos',
      dto.respuesta,
    );
  }

  @Post('proyectos')
  @ApiExtraModels(ProyectoItemDto)
  @ApiBody({
    schema: { $ref: getSchemaPath(ProyectoItemDto) },
    examples: EJEMPLOS_CREAR_PROYECTO,
  })
  @ApiOperation({
    summary: 'Registrar un proyecto',
    description:
      'Solo permite registrar si la sección ya está marcada como TIENE. Si está en SIN_RESPONDER o NINGUNA, primero usa PATCH /api/v1/candidatos/me/proyectos con respuesta TIENE.',
  })
  crearProyecto(
    @CurrentUser() user: UsuarioAutenticado,
    @Body() dto: ProyectoItemDto,
  ) {
    return this.candidatos.crearItem(user.sub, 'proyectos', dto);
  }

  @Patch('proyectos/:itemId')
  @ApiExtraModels(ProyectoItemDto)
  @ApiParam({
    name: 'itemId',
    format: 'uuid',
    description: 'ID del proyecto que se editará.',
  })
  @ApiBody({
    schema: { $ref: getSchemaPath(ProyectoItemDto) },
    examples: EJEMPLOS_ACTUALIZAR_PROYECTO,
  })
  @ApiOperation({ summary: 'Editar un proyecto por su ID' })
  actualizarProyectoExistente(
    @CurrentUser() user: UsuarioAutenticado,
    @Param('itemId', new ParseUUIDPipe()) itemId: string,
    @Body() dto: ItemPerfilDto,
  ) {
    return this.candidatos.actualizarItem(user.sub, 'proyectos', itemId, dto);
  }

  @Delete('proyectos/:itemId')
  @ApiParam({
    name: 'itemId',
    format: 'uuid',
    description: 'ID del proyecto que se eliminará.',
  })
  @ApiOperation({ summary: 'Eliminar un proyecto por su ID' })
  eliminarProyecto(
    @CurrentUser() user: UsuarioAutenticado,
    @Param('itemId', new ParseUUIDPipe()) itemId: string,
  ) {
    return this.candidatos.eliminarItem(user.sub, 'proyectos', itemId);
  }

  @Delete('proyectos')
  @ApiOperation({
    summary: 'Eliminar todos los proyectos',
    description:
      'Elimina todos los registros de proyectos del candidato. No modifica la respuesta de la sección.',
  })
  eliminarTodosLosProyectos(@CurrentUser() user: UsuarioAutenticado) {
    return this.candidatos.eliminarItems(user.sub, 'proyectos');
  }

  @Get('voluntariado')
  @ApiOperation({ summary: 'Listar registros de voluntariado propios' })
  listarVoluntariado(@CurrentUser() user: UsuarioAutenticado) {
    return this.candidatos.listarItems(user.sub, 'voluntariado');
  }

  @Patch('voluntariado')
  @ApiExtraModels(ActualizarRespuestaSeccionDto)
  @ApiBody({
    schema: { $ref: getSchemaPath(ActualizarRespuestaSeccionDto) },
  })
  @ApiOperation({
    summary: 'Actualizar respuesta sobre voluntariado',
    description:
      'Usa TIENE para habilitar el registro de voluntariado. NINGUNA solo se acepta cuando no hay registros; elimina uno con DELETE /api/v1/candidatos/me/voluntariado/{itemId} o todos con DELETE /api/v1/candidatos/me/voluntariado.',
  })
  actualizarRespuestaVoluntariado(
    @CurrentUser() user: UsuarioAutenticado,
    @Body() dto: ActualizarRespuestaSeccionDto,
  ) {
    return this.candidatos.actualizarRespuestaSeccion(
      user.sub,
      'voluntariado',
      dto.respuesta,
    );
  }

  @Post('voluntariado')
  @ApiExtraModels(VoluntariadoItemDto)
  @ApiBody({
    schema: { $ref: getSchemaPath(VoluntariadoItemDto) },
    examples: EJEMPLOS_CREAR_VOLUNTARIADO,
  })
  @ApiOperation({
    summary: 'Registrar un voluntariado',
    description:
      'Solo permite registrar si la sección ya está marcada como TIENE. Si está en SIN_RESPONDER o NINGUNA, primero usa PATCH /api/v1/candidatos/me/voluntariado con respuesta TIENE.',
  })
  crearVoluntariado(
    @CurrentUser() user: UsuarioAutenticado,
    @Body() dto: VoluntariadoItemDto,
  ) {
    return this.candidatos.crearItem(user.sub, 'voluntariado', dto);
  }

  @Patch('voluntariado/:itemId')
  @ApiExtraModels(VoluntariadoItemDto)
  @ApiParam({
    name: 'itemId',
    format: 'uuid',
    description: 'ID del registro de voluntariado que se editará.',
  })
  @ApiBody({
    schema: { $ref: getSchemaPath(VoluntariadoItemDto) },
    examples: EJEMPLOS_ACTUALIZAR_VOLUNTARIADO,
  })
  @ApiOperation({ summary: 'Editar un voluntariado por su ID' })
  actualizarVoluntariadoExistente(
    @CurrentUser() user: UsuarioAutenticado,
    @Param('itemId', new ParseUUIDPipe()) itemId: string,
    @Body() dto: ItemPerfilDto,
  ) {
    return this.candidatos.actualizarItem(
      user.sub,
      'voluntariado',
      itemId,
      dto,
    );
  }

  @Delete('voluntariado/:itemId')
  @ApiParam({
    name: 'itemId',
    format: 'uuid',
    description: 'ID del registro de voluntariado que se eliminará.',
  })
  @ApiOperation({ summary: 'Eliminar un voluntariado por su ID' })
  eliminarVoluntariado(
    @CurrentUser() user: UsuarioAutenticado,
    @Param('itemId', new ParseUUIDPipe()) itemId: string,
  ) {
    return this.candidatos.eliminarItem(user.sub, 'voluntariado', itemId);
  }

  @Delete('voluntariado')
  @ApiOperation({
    summary: 'Eliminar todos los registros de voluntariado',
    description:
      'Elimina todos los registros de voluntariado del candidato. No modifica la respuesta de la sección.',
  })
  eliminarTodoElVoluntariado(@CurrentUser() user: UsuarioAutenticado) {
    return this.candidatos.eliminarItems(user.sub, 'voluntariado');
  }

  @Get('documentos')
  @ApiOperation({
    summary: 'Listar los documentos del perfil del candidato',
    description:
      'Devuelve metadatos de documentos simulados; no incluye archivos descargables.',
  })
  listarDocumentos(@CurrentUser() user: UsuarioAutenticado) {
    return this.candidatos.listarDocumentos(user.sub);
  }

  @Post('documentos')
  @ApiExtraModels(CrearDocumentoSimuladoDto)
  @ApiBody({
    schema: { $ref: getSchemaPath(CrearDocumentoSimuladoDto) },
    examples: EJEMPLOS_CREAR_DOCUMENTO_CANDIDATO,
  })
  @ApiOperation({
    summary: 'Agregar un documento PDF simulado',
    description:
      'Agrega un documento al perfil; solo se permite uno por tipoDocumentoId. Si ya existe, responde 409. Usa PUT /api/v1/candidatos/me/documentos/{docId} para reemplazarlo. El tipo se obtiene de GET /api/v1/catalogos/tipos-documento y la carga no sube un archivo real.',
  })
  crearDocumento(
    @CurrentUser() user: UsuarioAutenticado,
    @Body() dto: CrearDocumentoSimuladoDto,
  ) {
    return this.candidatos.crearDocumento(user.sub, dto);
  }

  @Put('documentos/:docId')
  @ApiParam({
    name: 'docId',
    format: 'uuid',
    description: 'ID del documento que se reemplazará.',
  })
  @ApiOperation({
    summary: 'Reemplazar un documento del perfil',
    description:
      'Reemplaza los datos del documento identificado. No se puede cambiarlo a un tipo que ya esté registrado en el perfil.',
  })
  reemplazarDocumento(
    @CurrentUser() user: UsuarioAutenticado,
    @Param('docId', new ParseUUIDPipe()) docId: string,
    @Body() dto: CrearDocumentoSimuladoDto,
  ) {
    return this.candidatos.reemplazarDocumento(user.sub, docId, dto);
  }

  @Delete('documentos/:docId')
  @ApiOperation({ summary: 'Eliminar un documento del perfil del candidato' })
  @ApiParam({
    name: 'docId',
    format: 'uuid',
    description:
      'ID del documento, tomado de content[].id en GET /api/v1/candidatos/me/documentos.',
  })
  eliminarDocumento(
    @CurrentUser() user: UsuarioAutenticado,
    @Param('docId', new ParseUUIDPipe()) docId: string,
  ) {
    return this.candidatos.eliminarDocumento(user.sub, docId);
  }
}
