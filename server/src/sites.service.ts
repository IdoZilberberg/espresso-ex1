import { ConflictException, Injectable } from '@nestjs/common';

import type { TSite, TSiteCreate } from '#shared';

import { PrismaService } from './prisma.service.js';

const SITE_FIELDS = { id: true, name: true, location: true } as const;

@Injectable()
export class SitesService {
  constructor(private readonly prisma: PrismaService) {}

  list(): Promise<TSite[]> {
    return this.prisma.site.findMany({ select: SITE_FIELDS, orderBy: { name: 'asc' } });
  }

  async create(input: TSiteCreate): Promise<TSite> {
    const existing = await this.prisma.site.findUnique({ where: { name: input.name } });
    if (existing) throw new ConflictException(`Site "${input.name}" already exists`);
    return this.prisma.site.create({ data: input, select: SITE_FIELDS });
  }
}
