import { STATUS_CODES } from 'node:http';
import { Catch, HttpException, HttpStatus, Logger } from '@nestjs/common';
import type { ArgumentsHost, ExceptionFilter } from '@nestjs/common';
import type { Response } from 'express';
import { ZodError } from 'zod';

import type { TApiError } from '#shared';

import { Prisma } from './generated/prisma/client.js';

const PRISMA_RECORD_NOT_FOUND = 'P2025';

const toApiError = (
  statusCode: number,
  message: string,
  details?: TApiError['details'],
): TApiError => ({
  statusCode,
  error: STATUS_CODES[statusCode] ?? 'Error',
  message,
  ...(details ? { details } : {}),
});

const messageOf = (exception: HttpException): string => {
  const body = exception.getResponse();
  if (typeof body === 'string') return body;
  const message = (body as { message?: string | string[] }).message;
  return Array.isArray(message) ? message.join('; ') : (message ?? exception.message);
};

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    const apiError = this.toApiErrorFor(exception);
    response.status(apiError.statusCode).json(apiError);
  }

  private toApiErrorFor(exception: unknown): TApiError {
    if (exception instanceof ZodError) {
      const details = exception.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      }));
      return toApiError(HttpStatus.BAD_REQUEST, 'Validation failed', details);
    }
    if (exception instanceof HttpException) {
      return toApiError(exception.getStatus(), messageOf(exception));
    }
    const isNotFound =
      exception instanceof Prisma.PrismaClientKnownRequestError &&
      exception.code === PRISMA_RECORD_NOT_FOUND;
    if (isNotFound) {
      return toApiError(HttpStatus.NOT_FOUND, 'Issue not found');
    }
    // ParseIntPipe accepts ids beyond Prisma's 32-bit Int range; Prisma rejects them here.
    if (exception instanceof Prisma.PrismaClientValidationError) {
      return toApiError(HttpStatus.BAD_REQUEST, 'Invalid request');
    }
    this.logger.error('Unhandled error', exception);
    return toApiError(HttpStatus.INTERNAL_SERVER_ERROR, 'Internal server error');
  }
}
