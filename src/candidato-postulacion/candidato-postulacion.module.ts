import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { PrismaModule } from '../database/prisma.module.js';
import { PostulacionesModule } from '../postulaciones/postulaciones.module.js';
import { CandidatoPostulacionController } from './candidato-postulacion.controller.js';
import { CandidatoPostulacionService } from './candidato-postulacion.service.js';

@Module({
  imports: [AuthModule, PrismaModule, PostulacionesModule],
  controllers: [CandidatoPostulacionController],
  providers: [CandidatoPostulacionService],
})
export class CandidatoPostulacionModule {}
