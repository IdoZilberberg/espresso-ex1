import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Patch,
  Query,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { issueCreateSchema, issueListQuerySchema, issueUpdateSchema } from '#shared';
import type {
  TImportResult,
  TIssue,
  TIssueCreate,
  TIssueListParams,
  TIssueListResponse,
  TIssueStats,
  TIssueUpdate,
} from '#shared';

import { IssuesService } from './issues.service.js';
import { ZodValidationPipe } from './zod-validation.pipe.js';

const IMPORT_MAX_FILE_BYTES = 1024 * 1024;
const IMPORT_FILE_FIELD = 'file';

type TUploadedFile = { buffer: Buffer };

@Controller('issues')
export class IssuesController {
  constructor(private readonly issues: IssuesService) {}

  @Post('import')
  @HttpCode(200)
  @UseInterceptors(
    FileInterceptor(IMPORT_FILE_FIELD, { limits: { fileSize: IMPORT_MAX_FILE_BYTES } }),
  )
  import(@UploadedFile() file: TUploadedFile | undefined): Promise<TImportResult> {
    if (!file)
      throw new BadRequestException(`Upload a CSV file in the "${IMPORT_FILE_FIELD}" field`);
    return this.issues.importCsv(file.buffer);
  }

  @Post()
  create(@Body(new ZodValidationPipe(issueCreateSchema)) body: TIssueCreate): Promise<TIssue> {
    return this.issues.create(body);
  }

  @Get()
  list(
    @Query(new ZodValidationPipe(issueListQuerySchema)) query: TIssueListParams,
  ): Promise<TIssueListResponse> {
    return this.issues.list(query);
  }

  @Get('stats')
  stats(): Promise<TIssueStats> {
    return this.issues.stats();
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number): Promise<TIssue> {
    return this.issues.findOne(id);
  }

  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(issueUpdateSchema)) body: TIssueUpdate,
  ): Promise<TIssue> {
    return this.issues.update(id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.issues.remove(id);
  }
}
