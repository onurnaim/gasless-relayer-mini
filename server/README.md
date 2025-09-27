# gasless-relayer-mini

A minimal meta-transaction relayer with EIP‑712 signature verification, simple nonce/replay protection, and per-address quotas. Optional on-chain broadcasting if you provide RPC & PRIVATE_KEY.

## Why?
Showcase a practical infra primitive: users sign typed data off-chain → relayer verifies & optionally submits the tx, while enforcing quotas and nonces.

## Features
- **EIP-712** typed-data verification (recover signer with `viem`)
- **Replay protection** via nonces (in-memory; Redis adapter stub)
- **Rate limits / quotas** per address
- **REST API**: `POST /relay` to accept a signed ForwardRequest
- **Optional broadcast**: set `RPC_URL` and `PRIVATE_KEY` to actually send a transaction
- **Tests** with Vitest + Supertest
- **Dockerfile** and GitHub Actions CI

> Educational project — do not use in production as-is.

## API
### `POST /relay`
```jsonc
{
  "request": {
    "from": "0x...",
    "to": "0x...",
    "value": "0",
    "gas": "150000",
    "nonce": "0",
    "data": "0xabcdef..."
  },
  "signature": "0x...",
  "domain": {
    "name": "GaslessRelayerMini",
    "version": "1",
    "chainId": 1,
    "verifyingContract": "0x0000000000000000000000000000000000000000"
  }
}
```
**Response**
```json
{ "ok": true, "txHash": "0x...", "relayed": true }
```
If broadcast is disabled: `{ "ok": true, "relayed": false }`

## Run
```bash
cd server
npm i
npm run dev
# POST to http://localhost:8787/relay
```

## Env
Create `.env` (or use shell vars):

```
PORT=8787
RPC_URL= # optional, e.g. https://mainnet.infura.io/v3/...
PRIVATE_KEY= # optional 0x... (funded relayer)
CHAIN_ID=1
QUOTA_PER_HOUR=50
```

## Test
```bash
npm test
```

## Docker
```bash
docker build -t gasless-relayer-mini .
docker run -p 8787:8787 gasless-relayer-mini
```

## Security notes
- This server **does not** validate the callee contract semantics. It only checks signature, nonce, quotas.
- Use **Redis** or a DB in production for nonces and quotas.
- Add allowlists or per-dApp policies before going public.

## License
MIT
