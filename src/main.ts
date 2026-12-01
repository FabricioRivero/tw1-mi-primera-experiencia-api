import 'dotenv/config';
import { ValidationPipe, VersioningType } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { configurarCors } from './common/cors.config.js';
import { configurarSwagger } from './common/swagger/swagger.setup.js';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);
  const port = Number(configService.get<string>('PORT', '3000'));
  configurarCors(app, configService.get<string>('CORS_ORIGINS', ''));

  app.setGlobalPrefix('api');
  app.enableVersioning({
    type: VersioningType.URI,
    defaultVersion: '1',
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  configurarSwagger(app);

  await app.listen(port);
  console.log(`API disponible en http://localhost:${port}/api/v1`);
  console.log(`Documentación disponible en http://localhost:${port}/api/docs`);
}

await bootstrap();
