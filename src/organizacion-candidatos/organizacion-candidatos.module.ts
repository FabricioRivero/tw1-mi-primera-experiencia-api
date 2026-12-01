import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { CandidatosModule } from '../candidatos/candidatos.module.js';
import { OrganizacionCandidatosController } from './organizacion-candidatos.controller.js';

@Module({
  imports: [AuthModule, CandidatosModule],
  controllers: [OrganizacionCandidatosController],
})
export class OrganizacionCandidatosModule {}
