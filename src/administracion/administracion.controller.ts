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
  ApiCreatedResponse,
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
import { EstadoCuenta, EstadoDenuncia } from '../generated/prisma/enums.js';
import { TIPOS_CATALOGO } from '../catalogos/catalogos.service.js';
import {
  ActualizarCatalogoDto,
  CrearAdministradorDto,
  CrearCatalogoDto,
  CrearDenunciaDto,
  IncorporarHabilidadDto,
  ResolverDenunciaDto,
} from './dto/administracion.dto.js';
import { AdministracionService } from './administracion.service.js';
import { PaginaAdminDto } from './dto/pagina-admin.dto.js';
import {
  EJEMPLOS_RESOLVER_DENUNCIA,
  resolverDenunciaSchema,
} from './administracion.swagger.js';

@ApiTags('Denuncias')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Permissions('denuncias:crear')
@Controller()
export class DenunciasController {
  constructor(private readonly administracion: AdministracionService) {}

  @Post('ofertas/:id/denuncias')
  @ApiOperation({
    summary: 'Denunciar una oferta',
    description:
      'Registra una denuncia contra la oferta indicada. El usuario autenticado envía un motivo y una descripción.',
  })
  @ApiParam({
    name: 'id',
    format: 'uuid',
    description: 'ID de la oferta, tomado de id en GET /api/v1/ofertas.',
  })
  denunciarOferta(
    @CurrentUser() user: UsuarioAutenticado,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CrearDenunciaDto,
  ) {
    return this.administracion.denunciarOferta(user.sub, id, dto);
  }

  @Post('candidatos/:id/denuncias')
  @Permissions('denuncias:candidato')
  @ApiOperation({
    summary: 'Denunciar a un candidato',
    description:
      'Solo una organización verificada puede denunciar a un candidato que haya postulado a una de sus ofertas. Al crear la denuncia, sus postulaciones a ofertas de esa organización se ocultan.',
  })
  @ApiParam({
    name: 'id',
    format: 'uuid',
    description: 'ID del candidato, tomado de id en GET /api/v1/candidatos.',
  })
  denunciarCandidato(
    @CurrentUser() user: UsuarioAutenticado,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CrearDenunciaDto,
  ) {
    return this.administracion.denunciarCandidato(user.sub, id, dto);
  }
}

@ApiTags('Administración')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Permissions('admin:administrar')
@Controller('admin')
export class AdministracionController {
  constructor(private readonly administracion: AdministracionService) {}

  @Get('denuncias-ofertas')
  @ApiOperation({
    summary: 'Listar denuncias contra ofertas',
    description:
      'Devuelve las denuncias presentadas contra ofertas, con paginación y filtro opcional por estado.',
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
    enum: EstadoDenuncia,
    description: 'Filtra por estado de denuncia.',
  })
  listarDenuncias(@Query() query: PaginaAdminDto) {
    return this.administracion.listarDenuncias(
      'OFERTA',
      query.page,
      query.size,
      query.estado,
    );
  }

  @Get('denuncias-candidatos')
  @ApiOperation({
    summary: 'Listar denuncias contra candidatos',
    description:
      'Devuelve denuncias presentadas por organizaciones contra candidatos, paginadas y ordenadas de más reciente a más antigua.',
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
    enum: EstadoDenuncia,
    description: 'Filtra por estado de denuncia.',
  })
  listarDenunciasCandidatos(@Query() query: PaginaAdminDto) {
    return this.administracion.listarDenuncias(
      'CANDIDATO',
      query.page,
      query.size,
      query.estado,
    );
  }

  @Get('denuncias-ofertas/:id')
  @ApiOperation({
    summary: 'Consultar una denuncia contra una oferta',
    description:
      'Devuelve el detalle de una denuncia dirigida a una oferta. El ID se obtiene del campo id en content[] de GET /api/v1/admin/denuncias-ofertas.',
  })
  @ApiParam({
    name: 'id',
    format: 'uuid',
    description:
      'ID de la denuncia contra una oferta, tomado de content[].id en GET /api/v1/admin/denuncias-ofertas.',
  })
  obtenerDenunciaOferta(@Param('id', ParseUUIDPipe) id: string) {
    return this.administracion.obtenerDenuncia(id, 'OFERTA');
  }

  @Get('denuncias-candidatos/:id')
  @ApiOperation({
    summary: 'Consultar una denuncia contra un candidato',
    description:
      'Devuelve el detalle de la denuncia, candidato y postulaciones relacionadas.',
  })
  @ApiParam({
    name: 'id',
    format: 'uuid',
    description:
      'ID de denuncia, tomado de content[].id en GET /api/v1/admin/denuncias-candidatos.',
  })
  obtenerDenunciaCandidato(@Param('id', ParseUUIDPipe) id: string) {
    return this.administracion.obtenerDenuncia(id, 'CANDIDATO');
  }

  @Patch('ofertas/:id/suspension')
  @ApiOperation({
    summary: 'Suspender una oferta mientras se investiga una denuncia',
    description:
      'Suspende la oferta por moderación y cambia la denuncia asociada a EN_INVESTIGACION. No resuelve la denuncia. El cuerpo requiere denunciaId; resolucion es opcional.',
  })
  @ApiParam({
    name: 'id',
    format: 'uuid',
    description:
      'ID de la oferta, tomado de ofertaId o oferta.id en GET /api/v1/admin/denuncias-ofertas/{id}.',
  })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['denunciaId'],
      properties: {
        denunciaId: {
          type: 'string',
          format: 'uuid',
          description:
            'ID de la denuncia contra esta oferta, tomado de content[].id en GET /api/v1/admin/denuncias-ofertas.',
        },
        resolucion: {
          type: 'string',
          description: 'Observación opcional durante la investigación.',
        },
      },
    },
  })
  suspenderOferta(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ResolverDenunciaDto,
  ) {
    return this.administracion.resolverOferta(id, 'suspension', dto);
  }

  @Patch('ofertas/:id/retiro')
  @ApiOperation({
    summary: 'Retirar una oferta por una denuncia confirmada',
    description:
      'Cierra la oferta y marca como resuelta la denuncia asociada. Requiere denunciaId y resolucion.',
  })
  @ApiParam({
    name: 'id',
    format: 'uuid',
    description: 'ID de la oferta denunciada.',
  })
  @ApiBody({
    schema: { ...resolverDenunciaSchema(['denunciaId', 'resolucion']) },
    examples: { retirarOferta: EJEMPLOS_RESOLVER_DENUNCIA.retirarOferta },
  })
  retirarOferta(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ResolverDenunciaDto,
  ) {
    return this.administracion.resolverOferta(id, 'retiro', dto);
  }

  @Patch('ofertas/:id/reactivacion')
  @ApiOperation({
    summary: 'Reactivar una oferta suspendida por moderación',
    description:
      'Quita la suspensión de moderación y desestima la denuncia asociada. Requiere denunciaId y resolucion.',
  })
  @ApiParam({
    name: 'id',
    format: 'uuid',
    description: 'ID de la oferta suspendida.',
  })
  @ApiBody({
    schema: { ...resolverDenunciaSchema(['denunciaId', 'resolucion']) },
    examples: { reactivarOferta: EJEMPLOS_RESOLVER_DENUNCIA.reactivarOferta },
  })
  reactivarOferta(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ResolverDenunciaDto,
  ) {
    return this.administracion.resolverOferta(id, 'reactivacion', dto);
  }

  @Patch('denuncias-ofertas/:id/desestimacion')
  @ApiOperation({
    summary: 'Desestimar una denuncia contra una oferta',
    description:
      'Marca la denuncia como DESESTIMADA sin cambiar el estado de la oferta. Requiere una resolución.',
  })
  @ApiParam({
    name: 'id',
    format: 'uuid',
    description:
      'ID de denuncia, tomado de content[].id en GET /api/v1/admin/denuncias-ofertas.',
  })
  @ApiBody({
    schema: { ...resolverDenunciaSchema(['resolucion']) },
    examples: { desestimar: EJEMPLOS_RESOLVER_DENUNCIA.desestimar },
  })
  desestimarDenuncia(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ResolverDenunciaDto,
  ) {
    return this.administracion.desestimarDenuncia(id, dto);
  }

  @Patch('denuncias-candidatos/:id/aprobacion')
  @ApiOperation({
    summary: 'Confirmar una denuncia contra un candidato',
    description:
      'Marca la denuncia como RESUELTA y suspende la cuenta del candidato. No requiere cuerpo ni observaciones.',
  })
  @ApiParam({
    name: 'id',
    format: 'uuid',
    description:
      'ID de denuncia, tomado de content[].id en GET /api/v1/admin/denuncias-candidatos.',
  })
  aprobarDenunciaCandidato(@Param('id', ParseUUIDPipe) id: string) {
    return this.administracion.resolverDenunciaCandidato(id, true);
  }

  @Patch('denuncias-candidatos/:id/rechazo')
  @ApiOperation({
    summary: 'Rechazar una denuncia contra un candidato',
    description:
      'Marca la denuncia como DESESTIMADA y requiere una resolución.',
  })
  @ApiParam({
    name: 'id',
    format: 'uuid',
    description:
      'ID de denuncia, tomado de content[].id en GET /api/v1/admin/denuncias-candidatos.',
  })
  @ApiBody({
    schema: { ...resolverDenunciaSchema(['resolucion']) },
    examples: { rechazar: EJEMPLOS_RESOLVER_DENUNCIA.rechazar },
  })
  rechazarDenunciaCandidato(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ResolverDenunciaDto,
  ) {
    return this.administracion.resolverDenunciaCandidato(id, false, dto);
  }

  @Get('usuarios/candidatos')
  @ApiOperation({
    summary: 'Listar cuentas de candidatos',
    description:
      'Devuelve solo cuentas de rol CANDIDATO, paginadas. Permite buscar por correo o nombre y filtrar por estado de cuenta.',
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
    name: 'q',
    required: false,
    description: 'Busca por correo o nombre.',
  })
  @ApiQuery({
    name: 'estadoCuenta',
    required: false,
    enum: EstadoCuenta,
    description: 'Filtra por estado de cuenta: ACTIVA o SUSPENDIDA.',
  })
  listarCandidatos(@Query() query: PaginaAdminDto) {
    return this.administracion.listarUsuarios(
      query.page,
      query.size,
      'CANDIDATO',
      query.q,
      query.estadoCuenta,
    );
  }

  @Get('usuarios/organizaciones')
  @ApiOperation({
    summary: 'Listar cuentas de organizaciones',
    description:
      'Devuelve solo cuentas de rol ORGANIZACION, paginadas. Permite buscar por correo o nombre y filtrar por estado de cuenta.',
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
    name: 'q',
    required: false,
    description: 'Busca por correo o nombre.',
  })
  @ApiQuery({
    name: 'estadoCuenta',
    required: false,
    enum: EstadoCuenta,
    description: 'Filtra por estado de cuenta: ACTIVA o SUSPENDIDA.',
  })
  listarOrganizaciones(@Query() query: PaginaAdminDto) {
    return this.administracion.listarUsuarios(
      query.page,
      query.size,
      'ORGANIZACION',
      query.q,
      query.estadoCuenta,
    );
  }

  @Get('usuarios/:id')
  @ApiOperation({
    summary: 'Consultar el detalle de una cuenta',
    description:
      'El ID es el identificador público de usuario devuelto por GET /api/v1/admin/usuarios/candidatos o GET /api/v1/admin/usuarios/organizaciones.',
  })
  @ApiParam({
    name: 'id',
    format: 'uuid',
    description: 'ID público del usuario.',
  })
  detalleUsuario(@Param('id', ParseUUIDPipe) id: string) {
    return this.administracion.detalleUsuario(id);
  }

  @Patch('usuarios/:id/suspension')
  @ApiOperation({
    summary: 'Suspender una cuenta de usuario',
    description:
      'Cambia la cuenta a SUSPENDIDA. No se puede suspender otra cuenta de administrador.',
  })
  @ApiParam({
    name: 'id',
    format: 'uuid',
    description:
      'ID público del usuario, tomado de GET /api/v1/admin/usuarios/candidatos o GET /api/v1/admin/usuarios/organizaciones.',
  })
  suspenderUsuario(@Param('id', ParseUUIDPipe) id: string) {
    return this.administracion.cambiarEstadoCuenta(id, 'SUSPENDIDA');
  }

  @Patch('usuarios/:id/reactivacion')
  @ApiOperation({
    summary: 'Reactivar una cuenta de usuario',
    description: 'Cambia la cuenta a ACTIVA.',
  })
  @ApiParam({
    name: 'id',
    format: 'uuid',
    description:
      'ID público del usuario, tomado de GET /api/v1/admin/usuarios/candidatos o GET /api/v1/admin/usuarios/organizaciones.',
  })
  reactivarUsuario(@Param('id', ParseUUIDPipe) id: string) {
    return this.administracion.cambiarEstadoCuenta(id, 'ACTIVA');
  }

  @Get('administradores')
  @ApiOperation({ summary: 'Listar cuentas de administrador' })
  listarAdministradores() {
    return this.administracion.listarAdministradores();
  }

  @Post('administradores')
  @ApiOperation({
    summary: 'Crear una cuenta de administrador',
    description: 'Crea una cuenta con rol de administrador.',
  })
  crearAdministrador(@Body() dto: CrearAdministradorDto) {
    return this.administracion.crearAdministrador(dto);
  }

  @Get('catalogos/:tipo')
  @ApiOperation({
    summary: 'Listar todas las opciones de un catálogo para administrarlo',
    description:
      'Incluye opciones activas y desactivadas, a diferencia de GET /api/v1/catalogos/{tipo}, que solo devuelve opciones activas y es paginado.',
  })
  @ApiParam({
    name: 'tipo',
    enum: Object.keys(TIPOS_CATALOGO),
    description: 'Tipo de catálogo que se consultará.',
  })
  listarCatalogo(@Param('tipo') tipo: string) {
    return this.administracion.listarCatalogo(tipo);
  }

  @Post('catalogos/:tipo')
  @ApiOperation({
    summary: 'Agregar una opción al catálogo',
    description:
      'Requiere sesión de administrador. El id creado se consulta luego en GET /api/v1/catalogos/{tipo}.',
  })
  @ApiParam({
    name: 'tipo',
    enum: Object.keys(TIPOS_CATALOGO),
    description: 'Tipo de catálogo al que se agregará la opción.',
  })
  @ApiCreatedResponse({ description: 'Opción agregada al catálogo.' })
  crearCatalogo(@Param('tipo') tipo: string, @Body() dto: CrearCatalogoDto) {
    return this.administracion.crearCatalogo(tipo, dto);
  }

  @Patch('catalogos/:tipo/:id')
  @ApiOperation({
    summary: 'Actualizar una opción de catálogo',
    description:
      'Actualiza los datos de la opción identificada dentro del catálogo.',
  })
  @ApiParam({
    name: 'tipo',
    enum: Object.keys(TIPOS_CATALOGO),
    description: 'Tipo de catálogo que contiene la opción.',
  })
  @ApiParam({
    name: 'id',
    format: 'uuid',
    description:
      'ID de la opción, obtenido de GET /api/v1/admin/catalogos/{tipo}.',
  })
  actualizarCatalogo(
    @Param('tipo') tipo: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ActualizarCatalogoDto,
  ) {
    return this.administracion.actualizarCatalogo(tipo, id, dto);
  }

  @Get('catalogos/:tipo/:id')
  @ApiOperation({ summary: 'Consultar una opción del catálogo' })
  @ApiParam({
    name: 'tipo',
    enum: Object.keys(TIPOS_CATALOGO),
    description: 'Tipo de catálogo que contiene la opción.',
  })
  @ApiParam({
    name: 'id',
    format: 'uuid',
    description: 'ID de la opción dentro del catálogo.',
  })
  obtenerCatalogo(
    @Param('tipo') tipo: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.administracion.obtenerCatalogo(tipo, id);
  }

  @Patch('catalogos/:tipo/:id/desactivacion')
  @ApiOperation({
    summary: 'Desactivar una opción del catálogo',
    description:
      'Desactiva únicamente el elemento indicado; no borra el catálogo ni sus datos. No se puede desactivar mientras esté referenciado por perfiles, ofertas, documentos o por una opción hija. La opción deja de estar disponible en las consultas públicas y puede reactivarse.',
  })
  @ApiParam({
    name: 'tipo',
    enum: Object.keys(TIPOS_CATALOGO),
    description: 'Tipo de catálogo que contiene la opción.',
  })
  @ApiParam({
    name: 'id',
    format: 'uuid',
    description: 'ID de la opción que se desactivará.',
  })
  desactivarCatalogo(
    @Param('tipo') tipo: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.administracion.desactivarCatalogo(tipo, id);
  }

  @Patch('catalogos/:tipo/:id/reactivacion')
  @ApiOperation({
    summary: 'Reactivar una opción desactivada del catálogo',
    description:
      'Vuelve a incluir el elemento indicado en las consultas públicas del catálogo.',
  })
  @ApiParam({ name: 'tipo', enum: Object.keys(TIPOS_CATALOGO) })
  @ApiParam({
    name: 'id',
    format: 'uuid',
    description:
      'ID del elemento desactivado, obtenido de GET /api/v1/admin/catalogos/{tipo}.',
  })
  reactivarCatalogo(
    @Param('tipo') tipo: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.administracion.reactivarCatalogo(tipo, id);
  }

  @Get('habilidades-libres')
  @ApiOperation({
    summary: 'Listar habilidades libres propuestas por candidatos',
  })
  listarHabilidadesLibres() {
    return this.administracion.listarHabilidadesLibres();
  }

  @Post('habilidades-libres/:id/incorporacion')
  @ApiOperation({
    summary: 'Incorporar una habilidad libre al catálogo',
    description: 'Agrega al catálogo la habilidad libre indicada.',
  })
  @ApiParam({
    name: 'id',
    format: 'uuid',
    description:
      'ID de la habilidad libre, tomado de GET /api/v1/admin/habilidades-libres.',
  })
  incorporarHabilidadLibre(
    @Param('id') id: string,
    @Body() dto: IncorporarHabilidadDto,
  ) {
    return this.administracion.incorporarHabilidadLibre(id, dto);
  }
}
