import { Address, Hex, createWalletClient, http, recoverTypedDataAddress } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';

type ForwardRequest = {
  from: Address;
  to: Address;
  value: string;
  gas: string;
  nonce: string;
  data: Hex;
};

type Domain = {
  name: string;
  version: string;
  chainId: number;
  verifyingContract: Address;
};

const TYPES = {
  ForwardRequest: [
    { name: 'from', type: 'address' },
    { name: 'to', type: 'address' },
    { name: 'value', type: 'uint256' },
    { name: 'gas', type: 'uint256' },
    { name: 'nonce', type: 'uint256' },
    { name: 'data', type: 'bytes' },
  ],
} as const;

function toBigIntDec(x: string): bigint {
  if (!/^\d+$/.test(x)) throw new Error(`invalid decimal: ${x}`);
  return BigInt(x);
}

class MemoryStore {
  nonces = new Map<string, bigint>();
  quotas = new Map<string, { windowStart: number; count: number }>();
  constructor(private perHour: number) {}
  getNonce(addr: string): bigint { return this.nonces.get(addr.toLowerCase()) ?? 0n; }
  bumpNonce(addr: string) { const k = addr.toLowerCase(); const v = this.getNonce(k) + 1n; this.nonces.set(k, v); }
  checkQuota(addr: string) {
    const now = Math.floor(Date.now() / 1000);
    const k = addr.toLowerCase();
    const slot = Math.floor(now / 3600);
    const rec = this.quotas.get(k);
    if (!rec || rec.windowStart !== slot) { this.quotas.set(k, { windowStart: slot, count: 0 }); return; }
    if (rec.count >= this.perHour) throw new Error('quota exceeded');
  }
  incQuota(addr: string) {
    const k = addr.toLowerCase();
    const rec = this.quotas.get(k)!;
    rec.count += 1;
  }
}

export function createRelayer() {
  const perHour = Number(process.env.QUOTA_PER_HOUR || 50);
  const store = new MemoryStore(perHour);

  const rpcUrl = process.env.RPC_URL;
  const pk = process.env.PRIVATE_KEY as Hex | undefined;
  const chainId = Number(process.env.CHAIN_ID || 1);

  const wallet = pk && rpcUrl
    ? createWalletClient({
        account: privateKeyToAccount(pk),
        transport: http(rpcUrl),
      })
    : null;

  async function verifySig(req: ForwardRequest, sig: Hex, domain: Domain) {
    const addr = await recoverTypedDataAddress({
      domain,
      types: { ForwardRequest: TYPES.ForwardRequest } as any,
      primaryType: 'ForwardRequest',
      message: req as any,
      signature: sig,
    });
    if (addr.toLowerCase() !== req.from.toLowerCase()) {
      throw new Error('bad signature');
    }
  }

  async function handleRelay({ request, signature, domain }: { request: ForwardRequest; signature: Hex; domain: Domain }) {
    store.checkQuota(request.from);
    const expected = store.getNonce(request.from);
    if (toBigIntDec(request.nonce) !== expected) throw new Error(`bad nonce: expected ${expected} got ${request.nonce}`);

    await verifySig(request, signature, domain);

    store.bumpNonce(request.from);
    store.incQuota(request.from);

    if (wallet) {
      // For a real meta-tx you would call a Forwarder. Here, we directly send a tx.
      const hash = await wallet.sendTransaction({
        to: request.to,
        data: request.data,
        value: toBigIntDec(request.value),
        gas: toBigIntDec(request.gas),
        account: wallet.account,
      } as any);
      return { ok: true, relayed: true, txHash: hash };
    } else {
      return { ok: true, relayed: false };
    }
  }

  return { handleRelay };
}
