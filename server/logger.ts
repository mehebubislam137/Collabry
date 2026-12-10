export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

const SENSITIVE_KEY_PATTERN =
  /(password|passwd|secret|token|authorization|cookie|set-cookie|apikey|api_key|privatekey|private_key|privateMessage|messageBody|dmBody|refreshToken|accessToken|sessionId)/i;

const BEARER_OR_JWT_PATTERN = /(Bearer\s+[A-Za-z0-9\-._~+/]+=*|eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)/g;

export function redactValue(value: unknown, depth = 0): unknown {
  if (depth > 8) return '[TRUNCATED]';
  if (value === null || value === undefined) return value;

  if (typeof value === 'string') {
    return value.replace(BEARER_OR_JWT_PATTERN, '[REDACTED_TOKEN]');
  }

  if (Array.isArray(value)) {
    return value.map((item) => redactValue(item, depth + 1));
  }

  if (value instanceof Error) {
    return {
      name: value.name,
      message: redactValue(value.message, depth + 1),
    };
  }

  if (typeof value === 'object') {
    const output: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEY_PATTERN.test(key)) {
        output[key] = '[REDACTED]';
      } else {
        output[key] = redactValue(val, depth + 1);
      }
    }
    return output;
  }

  return value;
}

export interface LogEntry {
  timestamp: string;
  level: LogLevel;
  service: string;
  message: string;
  requestId?: string;
  meta?: Record<string, unknown>;
}

export type LogSink = (serializedJson: string, entry: LogEntry) => void;

export interface StructuredLogger {
  debug(message: string, meta?: Record<string, unknown>, requestId?: string): LogEntry;
  info(message: string, meta?: Record<string, unknown>, requestId?: string): LogEntry;
  warn(message: string, meta?: Record<string, unknown>, requestId?: string): LogEntry;
  error(message: string, meta?: Record<string, unknown>, requestId?: string): LogEntry;
}

const defaultSink: LogSink = (serialized, entry) => {
  if (entry.level === 'error') {
    console.error(serialized);
  } else if (entry.level === 'warn') {
    console.warn(serialized);
  } else {
    console.log(serialized);
  }
};

export function createStructuredLogger(service = 'collabry-api', sink: LogSink = defaultSink): StructuredLogger {
  const emit = (level: LogLevel, message: string, meta?: Record<string, unknown>, requestId?: string): LogEntry => {
    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level,
      service,
      message: String(redactValue(message)),
      ...(requestId ? { requestId } : {}),
      ...(meta ? { meta: redactValue(meta) as Record<string, unknown> } : {}),
    };
    sink(JSON.stringify(entry), entry);
    return entry;
  };

  return {
    debug: (message, meta, requestId) => emit('debug', message, meta, requestId),
    info: (message, meta, requestId) => emit('info', message, meta, requestId),
    warn: (message, meta, requestId) => emit('warn', message, meta, requestId),
    error: (message, meta, requestId) => emit('error', message, meta, requestId),
  };
}

export const logger = createStructuredLogger('collabry-api');
