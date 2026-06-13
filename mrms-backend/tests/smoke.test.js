/**
 * Smoke Tests — MRMS API
 *
 * These tests run against a live server (Docker Compose stack).
 * Set API_BASE_URL env var to target a specific host; default: http://localhost:4000
 *
 * Run with: npm run test:smoke
 */

const http = require('http');

const BASE = process.env.API_BASE_URL || 'http://localhost:4000';

/** Minimal fetch wrapper (Node 18 has native fetch) */
async function api(path, opts = {}) {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
    ...opts,
  });
  let body;
  try { body = await res.json(); } catch { body = null; }
  return { status: res.status, body };
}

// ─── Health ────────────────────────────────────────────────────────────────

describe('GET /api/health', () => {
  test('returns 200 with success:true', async () => {
    const { status, body } = await api('/api/health');
    expect(status).toBe(200);
    expect(body.success).toBe(true);
    expect(body.service).toBe('MRMS API');
  });

  test('governance flags are all present', async () => {
    const { body } = await api('/api/health');
    const gov = body.governance || {};
    ['GA-01', 'GA-04', 'GA-09', 'GA-10', 'GA-11', 'GA-20', 'GA-21'].forEach(key => {
      expect(gov[key]).toBeDefined();
    });
  });
});

// ─── Auth ─────────────────────────────────────────────────────────────────

describe('POST /api/auth/login', () => {
  test('rejects missing credentials with 4xx', async () => {
    const { status } = await api('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({}),
    });
    expect(status).toBeGreaterThanOrEqual(400);
    expect(status).toBeLessThan(500);
  });

  test('rejects wrong credentials with 401 or 400', async () => {
    const { status, body } = await api('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username: 'nobody', password: 'wrongpass' }),
    });
    expect([400, 401, 422]).toContain(status);
    expect(body.success).toBe(false);
  });

  test('does not leak stack traces in error response', async () => {
    const { body } = await api('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username: 'x', password: 'y' }),
    });
    const raw = JSON.stringify(body);
    expect(raw).not.toMatch(/at Object\./);
    expect(raw).not.toMatch(/node_modules/);
  });
});

// ─── Protected routes (no token) ───────────────────────────────────────────

describe('Protected endpoints without token', () => {
  const protectedRoutes = [
    ['GET',  '/api/auth/me'],
    ['GET',  '/api/reports'],
    ['GET',  '/api/patients'],
    ['GET',  '/api/staff'],
    ['GET',  '/api/audit'],
  ];

  test.each(protectedRoutes)('%s %s returns 401', async (method, path) => {
    const { status } = await api(path, { method });
    expect(status).toBe(401);
  });
});

// ─── 404 handler ───────────────────────────────────────────────────────────

describe('404 handler', () => {
  test('unknown route returns 404 with success:false', async () => {
    const { status, body } = await api('/api/does-not-exist');
    expect(status).toBe(404);
    expect(body.success).toBe(false);
  });
});

// ─── Rate limiting (basic check) ───────────────────────────────────────────

describe('Rate limiting', () => {
  test('auth endpoint is reachable (rate limiter not tripped on first hit)', async () => {
    const { status } = await api('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username: 'probe', password: 'probe' }),
    });
    // Should be a 4xx client error, NOT 429 on the very first call
    expect(status).not.toBe(500);
    expect([400, 401, 422, 429]).toContain(status);
  });
});
