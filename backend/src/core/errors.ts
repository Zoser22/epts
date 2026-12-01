import type { ErrorCode } from './types';

export class ApiError extends Error {
  readonly code: ErrorCode;
  readonly fields?: Record<string, string>;
  constructor(code: ErrorCode, message: string, fields?: Record<string, string>) {
    super(message);
    this.code = code;
    this.fields = fields;
  }
}

export const fail = (code: ErrorCode, message: string, fields?: Record<string, string>): never => {
  throw new ApiError(code, message, fields);
};
