import 'dotenv/config';
import express from 'express';
import morgan from 'morgan';
import { z } from 'zod';
import { createRelayer } from './relayer.js';

const app = express();
app.use(express.json({ limit: '512kb' }));
app.use(morgan('tiny'));

const domainSchema = z.object({
  name: z.string().default('GaslessRelayerMini'),
  version: z.string().default('1'),
  chainId: z.number().int(),
  verifyingContract: z.string().regex(/^0x[a-fA-F0-9]{40}$/),
});

const requestSchema = z.object({
  from: z.string().regex(/^0x[a-fA-F0-9]{40}$/),
  to: z.string().regex(/^0x[a-fA-F0-9]{40}$/),
  value: z.string().default('0'),
  gas: z.string().default('150000'),
  nonce: z.string(),
  data: z.string().regex(/^0x[\da-fA-F]*$/).default('0x'),
});

const bodySchema = z.object({
  request: requestSchema,
  signature: z.string().regex(/^0x[\da-fA-F]{130}$/),
  domain: domainSchema,
});

const relayer = createRelayer();

app.get('/health', (_req, res) => res.json({ ok: true }));

app.post('/relay', async (req, res) => {
  try {
    const { request, signature, domain } = bodySchema.parse(req.body);
    const result = await relayer.handleRelay({ request, signature, domain });
    res.json(result);
  } catch (e: any) {
    res.status(400).json({ ok: false, error: e.message });
  }
});

const port = Number(process.env.PORT || 8787);
app.listen(port, () => {
  console.log(`Relayer listening on :${port}`);
});
