import { Controller, Get } from '@nestjs/common';
import {
  ApiInternalServerErrorResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { AppService } from './app.service.js';
import { EJEMPLO_ESTADO_API } from './app.swagger-examples.js';

@ApiTags('Estado de la API')
@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  @ApiOperation({
    summary: 'Verificar que la API está disponible',
  })
  @ApiOkResponse({
    description: 'La API está activa.',
    schema: { type: 'string', example: EJEMPLO_ESTADO_API },
  })
  @ApiInternalServerErrorResponse({
    description: 'Error interno del servidor',
  })
  getHello(): string {
    return this.appService.getHello();
  }
}
