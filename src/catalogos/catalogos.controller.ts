import { Controller, Get, Param, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { CatalogosService, TIPOS_CATALOGO } from './catalogos.service.js';
import { ListarCatalogoDto } from './dto/listar-catalogo.dto.js';
import {
  EJEMPLO_LISTA_CATALOGO,
  EJEMPLO_TIPO_CATALOGO,
} from './catalogos.swagger-examples.js';

@ApiTags('Catálogos')
@Controller('catalogos')
export class CatalogosController {
  constructor(private readonly catalogos: CatalogosService) {}

  @Get(':tipo')
  @ApiOperation({
    summary: 'Listar opciones activas de un catálogo',
    description:
      'Solo un administrador puede crear más opciones, los demas roles solo pueden consultar',
  })
  @ApiParam({
    name: 'tipo',
    enum: Object.keys(TIPOS_CATALOGO),
    example: EJEMPLO_TIPO_CATALOGO,
    description: 'Tipo de catálogo que se desea consultar.',
  })
  @ApiOkResponse({
    description: 'Opciones activas del catálogo.',
    schema: { example: EJEMPLO_LISTA_CATALOGO },
  })
  @ApiBadRequestResponse({ description: 'Tipo de catálogo no reconocido.' })
  listar(@Param('tipo') tipo: string, @Query() query: ListarCatalogoDto) {
    return this.catalogos.listar(tipo, query);
  }
}
