import {
  MiddlewareConsumer,
  Module,
  NestModule,
  RequestMethod,
} from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { PrismaModule } from './database/prisma.module.js';
import { AuthModule } from './auth/auth.module.js';
import { CatalogosModule } from './catalogos/catalogos.module.js';
import { CandidatosModule } from './candidatos/candidatos.module.js';
import { OfertasModule } from './ofertas/ofertas.module.js';
import { PostulacionesModule } from './postulaciones/postulaciones.module.js';
import { CandidatoPostulacionModule } from './candidato-postulacion/candidato-postulacion.module.js';
import { OrganizacionPostulacionModule } from './organizacion-postulacion/organizacion-postulacion.module.js';
import { OrganizacionesModule } from './organizaciones/organizaciones.module.js';
import { OrganizacionCandidatosModule } from './organizacion-candidatos/organizacion-candidatos.module.js';
import { InvitacionesModule } from './invitaciones/invitaciones.module.js';
import { EntrevistasModule } from './entrevistas/entrevistas.module.js';
import { NotificacionesModule } from './notificaciones/notificaciones.module.js';
import { AdministracionModule } from './administracion/administracion.module.js';
import {
  HttpLoggingInterceptor,
  registrarPeticionesNoInterceptadas,
} from './common/interceptors/http-logging.interceptor.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    AuthModule,
    CatalogosModule,
    CandidatosModule,
    OfertasModule,
    PostulacionesModule,
    CandidatoPostulacionModule,
    OrganizacionPostulacionModule,
    OrganizacionesModule,
    OrganizacionCandidatosModule,
    InvitacionesModule,
    EntrevistasModule,
    NotificacionesModule,
    AdministracionModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    { provide: APP_INTERCEPTOR, useClass: HttpLoggingInterceptor },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer
      .apply(registrarPeticionesNoInterceptadas)
      .forRoutes({ path: '*path', method: RequestMethod.ALL });
  }
}
