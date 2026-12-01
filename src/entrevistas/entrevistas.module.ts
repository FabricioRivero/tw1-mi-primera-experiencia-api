import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { PrismaModule } from '../database/prisma.module.js';
import { PostulacionesModule } from '../postulaciones/postulaciones.module.js';
import { EntrevistasController } from './entrevistas.controller.js';
import { EntrevistasService } from './entrevistas.service.js';

@Module({
  imports: [AuthModule, PrismaModule, PostulacionesModule],
  controllers: [EntrevistasController],
  providers: [EntrevistasService],
})
export class EntrevistasModule {}
