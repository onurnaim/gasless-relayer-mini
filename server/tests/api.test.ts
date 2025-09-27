import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { spawn } from 'child_process';
import path from 'path';

const srvPath = path.resolve(__dirname, '../src/index.ts');
let proc: any;

describe('relay api', () => {
  beforeAll(async () => {
    proc = spawn('node', ['-e', `import('tsx').then(m=>m.cli(['${srvPath}']))`], {
      env: { ...process.env, PORT: '8888' },
      stdio: 'ignore'
    });
    await new Promise(r => setTimeout(r, 1200));
  }, 20_000);

  afterAll(() => {
    if (proc) proc.kill();
  });

  it('rejects bad body', async () => {
    const res = await request('http://127.0.0.1:8888').post('/relay').send({});
    expect(res.status).toBe(400);
    expect(res.body.ok).toBe(false);
  });
});
