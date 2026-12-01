import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { PrismaModule } from '../database/prisma.module.js';
import {
  AdministracionController,
  DenunciasController,
} from './administracion.controller.js';
import { AdministracionService } from './administracion.service.js';

@Module({
  imports: [AuthModule, PrismaModule],
  controllers: [AdministracionController, DenunciasController],
  providers: [AdministracionService],
})
export class AdministracionModule {}
