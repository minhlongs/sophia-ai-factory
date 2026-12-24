import { LogEntry, ResolvedErrorArgs } from './types';

const isDevelopment = process.env.NODE_ENV !== 'production';

function formatErrorSection(error: NonNullable<LogEntry['error']>): string {
  let section = `\n  Error: ${error.name}: ${error.message}`;
  const extras: Record<string, unknown> = {};
  if (error.code !== undefined) extras.code = error.code;
  if (error.details !== undefined) extras.details = error.details;
  if (error.hint !== undefined) extras.hint = error.hint;
  if (Object.keys(extras).length > 0) {
    section += `\n  Details: ${JSON.stringify(extras)}`;
  }
  if (error.stack) {
    section += `\n${error.stack}`;
  }
  return section;
}

export const formatLogEntry = (entry: LogEntry): string => {
  if (!isDevelopment) {
    return JSON.stringify(entry);
  }

  const parts = [
    `[${entry.timestamp}]`,
    `[${entry.level.toUpperCase()}]`,
    entry.requestId ? `[${entry.requestId}]` : '',
    entry.message,
  ].filter(Boolean);

  let output = parts.join(' ');

  if (entry.metadata && Object.keys(entry.metadata).length > 0) {
    output += `\n  Metadata: ${JSON.stringify(entry.metadata)}`;
  }

  if (entry.error) {
    output += formatErrorSection(entry.error);
  }

  return output;
};

export function resolveErrorArgs(
  arg2: Error | Record<string, unknown> | undefined,
  arg3: Record<string, unknown> | undefined,
  arg4: string | undefined
): ResolvedErrorArgs {
  if (arg2 !== undefined && !(arg2 instanceof Error)) {
    const record = arg2 as Record<string, unknown>;
    const embeddedErr = record.error;
    if (embeddedErr instanceof Error) {
      const { error: _pulled, ...rest } = record;
      void _pulled;
      const meta = Object.keys(rest).length > 0 ? rest : undefined;
      return { err: embeddedErr, meta, reqId: arg3 as string | undefined };
    }
    return { err: undefined, meta: record, reqId: arg3 as string | undefined };
  }
  return { err: arg2, meta: arg3, reqId: arg4 };
}
