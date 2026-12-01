import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { PrismaModule } from '../database/prisma.module.js';
import { CandidatosController } from './candidatos.controller.js';
import { CandidatosService } from './candidatos.service.js';

@Module({
  imports: [AuthModule, PrismaModule],
  controllers: [CandidatosController],
  providers: [CandidatosService],
  exports: [CandidatosService],
})
export class CandidatosModule {}
