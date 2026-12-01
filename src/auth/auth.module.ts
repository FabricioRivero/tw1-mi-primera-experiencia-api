import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { AuthRateLimitService } from './auth-rate-limit.service.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import { PasswordService } from './password.service.js';
import { PermissionsGuard } from './guards/permissions.guard.js';
import { PrismaModule } from '../database/prisma.module.js';

@Module({
  imports: [
    ConfigModule,
    PrismaModule,
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: (() => {
          const secret = config.getOrThrow<string>('JWT_SECRET');
          if (secret.length < 32 || secret.startsWith('CAMBIAR_')) {
            throw new Error(
              'JWT_SECRET debe tener al menos 32 caracteres aleatorios. Revisa .env.',
            );
          }
          return secret;
        })(),
        signOptions: {
          expiresIn: '1h',
          issuer: 'tw1-api-experiencia',
          audience: 'tw1-experiencia-client',
        },
        verifyOptions: {
          issuer: 'tw1-api-experiencia',
          audience: 'tw1-experiencia-client',
        },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    AuthRateLimitService,
    PasswordService,
    JwtAuthGuard,
    PermissionsGuard,
  ],
  exports: [JwtModule, PasswordService, JwtAuthGuard, PermissionsGuard],
})
export class AuthModule {}
