import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { PrismaModule } from '../database/prisma.module.js';
import { PostulacionesModule } from '../postulaciones/postulaciones.module.js';
import { OrganizacionPostulacionController } from './organizacion-postulacion.controller.js';
import { OrganizacionPostulacionService } from './organizacion-postulacion.service.js';

@Module({
  imports: [AuthModule, PrismaModule, PostulacionesModule],
  controllers: [OrganizacionPostulacionController],
  providers: [OrganizacionPostulacionService],
})
export class OrganizacionPostulacionModule {}
