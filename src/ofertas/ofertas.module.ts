import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { PrismaModule } from '../database/prisma.module.js';
import {
  OfertasController,
  OfertasPropiasController,
} from './ofertas.controller.js';
import { OfertasService } from './ofertas.service.js';

@Module({
  imports: [AuthModule, PrismaModule],
  controllers: [OfertasController, OfertasPropiasController],
  providers: [OfertasService],
})
export class OfertasModule {}
