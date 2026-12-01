import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { PrismaModule } from '../database/prisma.module.js';
import {
  OrganizacionesController,
  VerificacionesAdminController,
} from './organizaciones.controller.js';
import { OrganizacionesService } from './organizaciones.service.js';

@Module({
  imports: [AuthModule, PrismaModule],
  controllers: [OrganizacionesController, VerificacionesAdminController],
  providers: [OrganizacionesService],
})
export class OrganizacionesModule {}
