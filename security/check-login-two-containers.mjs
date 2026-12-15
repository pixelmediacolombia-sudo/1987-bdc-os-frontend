import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

const endpoints = [
  process.env.SECURITY_BACKEND_A ?? 'http://127.0.0.1:4300',
  process.env.SECURITY_BACKEND_B ?? 'http://127.0.0.1:4301',
].map((value) => new URL(value));
for (const endpoint of endpoints) {
  assert.equal(endpoint.hostname, '127.0.0.1', 'Only loopback backends are allowed');
}

const email = `hgs-security-${randomUUID()}@example.test`;
const password = `synthetic-${randomUUID()}`;
async function login(endpoint) {
  const response = await fetch(new URL('/auth/login', endpoint), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  return response.status;
}

for (let index = 0; index < 10; index += 1) {
  assert.equal(await login(endpoints[index % 2]), 401, `attempt ${index + 1}`);
}
assert.equal(await login(endpoints[0]), 429, 'first container shares the limit');
assert.equal(await login(endpoints[1]), 429, 'second container shares the limit');
console.log('Two synthetic backend containers returned 429 after ten shared failures.');
