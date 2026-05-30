// O-02 — verify the prod logger redacts secrets and the dev logger pretty-prints.

import { Writable } from 'node:stream';
import pino from 'pino';
import { describe, expect, it } from 'vitest';
import { buildLoggerOptions, LOG_REDACT_PATHS } from './logger.js';

/** Collect everything a pino logger writes. */
function capture(): { read: () => string; stream: Writable } {
  let buf = '';
  const stream = new Writable({
    write(chunk, _enc, cb) {
      buf += String(chunk);
      cb();
    },
  });
  return { read: () => buf, stream };
}

function prodLogger(stream: Writable) {
  // Prod options carry no transport, so a destination stream can be supplied.
  const opts = buildLoggerOptions(false) as pino.LoggerOptions;
  return pino(opts, stream);
}

describe('buildLoggerOptions', () => {
  it('dev config pretty-prints and still redacts', () => {
    const opts = buildLoggerOptions(true);
    expect(opts).toMatchObject({
      transport: { target: 'pino-pretty' },
      redact: [...LOG_REDACT_PATHS],
    });
  });

  it('prod config is plain JSON (no transport) with the redact list', () => {
    const opts = buildLoggerOptions(false);
    expect(opts).toEqual({ level: 'info', redact: [...LOG_REDACT_PATHS] });
  });
});

describe('redaction', () => {
  it('redacts the Authorization header', () => {
    const { read, stream } = capture();
    prodLogger(stream).info(
      { req: { headers: { authorization: 'Bearer supersecret-token' } } },
      'incoming',
    );
    const out = read();
    expect(out).toContain('[Redacted]');
    expect(out).not.toContain('supersecret-token');
  });

  it('redacts cookies and nested password/token fields', () => {
    const { read, stream } = capture();
    const log = prodLogger(stream);
    log.info({ req: { headers: { cookie: 'session=abc' } } }, 'cookie');
    log.info({ user: { password: 'hunter2' } }, 'pw');
    log.info({ auth: { token: 'jwt-xyz' } }, 'tok');
    const out = read();
    expect(out).not.toContain('session=abc');
    expect(out).not.toContain('hunter2');
    expect(out).not.toContain('jwt-xyz');
  });
});
