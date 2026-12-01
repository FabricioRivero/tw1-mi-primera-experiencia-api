import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { PrismaModule } from '../database/prisma.module.js';
import {
  InvitacionesCandidatoController,
  InvitacionesCandidatosController,
  InvitacionesOrganizacionController,
} from './invitaciones.controller.js';
import { InvitacionesService } from './invitaciones.service.js';

@Module({
  imports: [AuthModule, PrismaModule],
  controllers: [
    InvitacionesCandidatosController,
    InvitacionesCandidatoController,
    InvitacionesOrganizacionController,
  ],
  providers: [InvitacionesService],
})
export class InvitacionesModule {}
