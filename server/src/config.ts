import path from 'node:path';

export const DEFAULT_PORT = 3000;
export const API_PREFIX = 'api';
export const DEFAULT_DATABASE_URL = `file:${path.resolve(import.meta.dirname, '../../db/dev.db')}`;
