import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class InvitarCandidatoDto {
  @ApiProperty({
    format: 'uuid',
    description: 'ID de la oferta propia a la que se invita al candidato.',
  })
  @IsUUID()
  ofertaId!: string;
}
