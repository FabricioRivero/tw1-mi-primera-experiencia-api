import { BadRequestException, Injectable } from '@nestjs/common';
import type { TipoCatalogo } from '../generated/prisma/enums.js';
import { PrismaService } from '../database/prisma.service.js';
import { ListarCatalogoDto } from './dto/listar-catalogo.dto.js';

export const TIPOS_CATALOGO = {
  universidades: 'UNIVERSIDAD',
  carreras: 'CARRERA',
  ciudades: 'CIUDAD',
  departamentos: 'DEPARTAMENTO',
  'tipos-oportunidad': 'TIPO_OPORTUNIDAD',
  modalidades: 'MODALIDAD',
  habilidades: 'HABILIDAD',
  'tipos-organizacion': 'TIPO_ORGANIZACION',
  rubros: 'RUBRO',
  'tipos-documento': 'TIPO_DOCUMENTO',
} as const satisfies Record<string, TipoCatalogo>;

export function esSlugCatalogo(
  slug: string,
): slug is keyof typeof TIPOS_CATALOGO {
  return Object.prototype.hasOwnProperty.call(TIPOS_CATALOGO, slug);
}

@Injectable()
export class CatalogosService {
  constructor(private readonly prisma: PrismaService) {}

  async listar(tipoSlug: string, query: ListarCatalogoDto) {
    if (!esSlugCatalogo(tipoSlug)) {
      throw new BadRequestException(
        `Tipo de catálogo no reconocido: ${tipoSlug}.`,
      );
    }
    const tipo = TIPOS_CATALOGO[tipoSlug];

    const where = {
      tipo,
      activo: true,
      ...(query.q
        ? { nombre: { contains: query.q.trim(), mode: 'insensitive' as const } }
        : {}),
    };
    const [content, totalElements] = await this.prisma.$transaction([
      this.prisma.catalogo.findMany({
        where,
        orderBy: { nombre: 'asc' },
        skip: (query.page - 1) * query.size,
        take: query.size,
        select: { id: true, nombre: true, descripcion: true, parentId: true },
      }),
      this.prisma.catalogo.count({ where }),
    ]);

    return {
      content,
      page: query.page,
      size: query.size,
      totalElements,
      totalPages: Math.ceil(totalElements / query.size),
    };
  }
}
