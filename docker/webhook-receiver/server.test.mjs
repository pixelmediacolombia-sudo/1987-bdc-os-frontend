import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { once } from 'node:events';
import { test } from 'node:test';

test('delivery history requires the receiver admin secret', async (context) => {
  const probe = createServer();
  probe.listen(0, '127.0.0.1');
  await once(probe, 'listening');
  const port = probe.address().port;
  probe.close();
  await once(probe, 'close');

  const secret = 'synthetic-receiver-test-secret-32-bytes';
  const child = spawn(process.execPath, ['server.mjs'], {
    cwd: new URL('.', import.meta.url),
    env: { ...process.env, PORT: String(port), WEBHOOK_RECEIVER_SECRET: secret },
    stdio: 'ignore',
  });
  context.after(async () => {
    child.kill();
    if (child.exitCode === null) await once(child, 'exit');
  });

  const base = `http://127.0.0.1:${port}`;
  let healthy = false;
  for (let attempt = 0; attempt < 30; attempt += 1) {
    try {
      healthy = (await fetch(`${base}/health`)).status === 200;
      if (healthy) break;
    } catch { /* Wait for startup. */ }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  assert.equal(healthy, true);

  for (const path of ['/', '/deliveries']) {
    const denied = await fetch(new URL(path, base));
    assert.equal(denied.status, 401);
    assert.equal((await denied.json()).error, 'unauthorized');
  }
  const granted = await fetch(`${base}/deliveries`, { headers: { 'x-bdc-config-secret': secret } });
  assert.equal(granted.status, 200);
  assert.equal((await granted.json()).count, 0);
});
