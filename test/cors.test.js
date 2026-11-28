import {test} from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import {createApp} from '../src/app.js';

const newOrigin = 'https://interviewai-hub.vercel.app';
const oldOrigin = 'https://interview-assistant-frontend-rust.vercel.app';

test('allows both production origins and the configured origin', async () => {
  const previous = process.env.CLIENT_ORIGIN;
  process.env.CLIENT_ORIGIN = 'https://configured.example.com';
  try {
    const app = createApp();
    for (const origin of [newOrigin, oldOrigin, process.env.CLIENT_ORIGIN]) {
      const response = await request(app).get('/api/health').set('Origin', origin);
      assert.equal(response.headers['access-control-allow-origin'], origin);
    }
    const denied = await request(app).get('/api/health').set('Origin', 'https://untrusted.example.com');
    assert.equal(denied.headers['access-control-allow-origin'], undefined);
  } finally {
    if (previous === undefined) delete process.env.CLIENT_ORIGIN;
    else process.env.CLIENT_ORIGIN = previous;
  }
});

test('allows GET and POST preflight with Content-Type and Authorization', async () => {
  const app = createApp();
  for (const method of ['GET', 'POST']) {
    const response = await request(app).options('/api/auth/login')
      .set('Origin', newOrigin)
      .set('Access-Control-Request-Method', method)
      .set('Access-Control-Request-Headers', 'content-type,authorization');
    assert.equal(response.status, 204);
    assert.equal(response.headers['access-control-allow-origin'], newOrigin);
    assert.ok(response.headers['access-control-allow-methods'].split(',').includes(method));
    const headers = response.headers['access-control-allow-headers'].toLowerCase().split(',').map(value => value.trim());
    assert.ok(headers.includes('content-type'));
    assert.ok(headers.includes('authorization'));
  }
});
