import { Body, Controller, Get, Post } from '@nestjs/common';

import { siteCreateSchema } from '#shared';
import type { TSite, TSiteCreate } from '#shared';

import { SitesService } from './sites.service.js';
import { ZodValidationPipe } from './zod-validation.pipe.js';

@Controller('sites')
export class SitesController {
  constructor(private readonly sites: SitesService) {}

  @Get()
  list(): Promise<TSite[]> {
    return this.sites.list();
  }

  @Post()
  create(@Body(new ZodValidationPipe(siteCreateSchema)) body: TSiteCreate): Promise<TSite> {
    return this.sites.create(body);
  }
}
