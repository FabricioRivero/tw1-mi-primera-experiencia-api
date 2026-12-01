import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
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
import type { UsuarioAutenticado } from '../auth/interfaces/usuario-autenticado.interface.js';
import { Permissions } from '../auth/authorization/permissions.decorator.js';
import { PermissionsGuard } from '../auth/guards/permissions.guard.js';
import { PaginacionDto } from '../common/dto/paginacion.dto.js';
import { CandidatosService } from '../candidatos/candidatos.service.js';

@ApiTags('Organización - candidatos')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Permissions('candidatos:consultar')
@Controller('candidatos')
export class OrganizacionCandidatosController {
  constructor(private readonly candidatos: CandidatosService) {}

  @Get()
  @ApiOperation({
    summary: 'Listar candidatos disponibles con su perfil completo',
  })
  @ApiQuery({
    name: 'q',
    required: false,
    description: 'Busca candidatos por nombre.',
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
    return this.candidatos.listarPerfilesVisibles(
      user.sub,
      query.q,
      query.page,
      query.size,
    );
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Consultar el perfil completo de un candidato',
    description:
      'Devuelve los mismos campos que GET /api/v1/candidatos/me. Solo está disponible para organizaciones verificadas.',
  })
  @ApiParam({
    name: 'id',
    format: 'uuid',
    description: 'ID del candidato, tomado de id en GET /api/v1/candidatos.',
  })
  obtenerPerfil(
    @CurrentUser() user: UsuarioAutenticado,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.candidatos.obtenerPerfilVisible(user.sub, id);
  }

  @Get(':id/documentos/:docId')
  @ApiOperation({
    summary: 'Consultar metadatos de un documento del candidato',
    description:
      'Solo una organización verificada puede acceder. Devuelve metadatos; no descarga un archivo real.',
  })
  @ApiParam({
    name: 'id',
    format: 'uuid',
    description: 'ID del candidato, tomado de id en GET /api/v1/candidatos.',
  })
  @ApiParam({
    name: 'docId',
    format: 'uuid',
    description:
      'ID del documento, tomado de documentos[].id en GET /api/v1/candidatos/{id}.',
  })
  obtenerDocumento(
    @CurrentUser() user: UsuarioAutenticado,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('docId', ParseUUIDPipe) docId: string,
  ) {
    return this.candidatos.obtenerDocumentoVisible(user.sub, id, docId);
  }
}
