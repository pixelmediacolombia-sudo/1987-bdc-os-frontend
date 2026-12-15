import { spawnSync } from 'node:child_process';

const base = process.env.SECURITY_BASE ?? 'http://127.0.0.1:4473';
if (new URL(base).hostname !== '127.0.0.1') throw new Error('Refusing a non-local target');
const sessionA = 'hgs-perf-user-session-1';
const sessionB = 'hgs-perf-user-session-2';
const cookie = `bdc_os_session=${sessionA}`;
const headers = { Cookie: cookie, 'Content-Type': 'application/json' };
const dealers = await fetch(new URL('/auth/contacts/dealers', base), { headers: { Cookie: cookie } });
if (!dealers.ok) throw new Error(`Synthetic dealer lookup: ${dealers.status}`);
const dealerId = (await dealers.json()).dealers[0]?.id;
if (!dealerId) throw new Error('Synthetic dealer missing');

const createdResponse = await fetch(new URL('/auth/api-tokens', base), {
  method: 'POST', headers,
  body: JSON.stringify({ dealerId, name: `Security local ${Date.now()}`, scopes: ['contacts:read'], expiresInDays: 30 }),
});
if (createdResponse.status !== 201) throw new Error(`Temporary token creation: ${createdResponse.status}`);
const created = await createdResponse.json();
try {
  const run = spawnSync(process.execPath, ['security/local-http-authorization.mjs'], {
    cwd: process.cwd(), stdio: 'inherit',
    env: {
      ...process.env,
      SECURITY_BASE: base,
      SECURITY_SESSION_A: sessionA,
      SECURITY_SESSION_B: sessionB,
      SECURITY_TOKEN_A: created.secret,
    },
  });
  if (run.error) throw run.error;
  if (run.status !== 0) throw new Error(`Authorization matrix exited ${run.status}`);
} finally {
  const removed = await fetch(new URL(`/auth/api-tokens/${created.token.id}?dealerId=${dealerId}`, base), {
    method: 'DELETE', headers: { Cookie: cookie },
  });
  if (!removed.ok) throw new Error(`Temporary token cleanup: ${removed.status}`);
}
