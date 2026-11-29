import { Module } from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';

import { ApiExceptionFilter } from './api-exception.filter.js';
import { API_PREFIX } from './config.js';
import { HealthController } from './health.controller.js';
import { IssuesController } from './issues.controller.js';
import { IssuesService } from './issues.service.js';
import { PrismaService } from './prisma.service.js';
import { SitesController } from './sites.controller.js';
import { SitesService } from './sites.service.js';

@Module({
  controllers: [HealthController, IssuesController, SitesController],
  providers: [PrismaService, IssuesService, SitesService],
})
export class AppModule {}

export const configureApp = (app: INestApplication): void => {
  app.setGlobalPrefix(API_PREFIX);
  app.useGlobalFilters(new ApiExceptionFilter());
};
