/**
 * Answers one question: does this wallet need native ETH to move USDC, or does
 * Circle's Gas Station sponsor it?
 *
 *   npx ts-node backend/scripts/check-gas-sponsorship.ts
 *
 * `estimateFee` cannot answer it — it quotes what the network charges, not who
 * pays. So this sends the smallest possible USDC transfer (0.000001, one
 * micro-unit) BACK TO THE WALLET ITSELF and watches what happens.
 *
 * Self-transfer is deliberate: the tokens land where they started, so a
 * successful test costs nothing but gas, and a failed one costs nothing at all.
 * The wallet is funded with barely more than the demo needs, so a test that
 * burned USDC to a placeholder address would eat into the demo budget.
 *
 * Talks to Circle over plain https rather than through the SDK. The SDK's
 * transport dies with `socket hang up` in this environment (buglog bug-009)
 * while the identical request over node:https succeeds.
 *
 * Prints no secret material. TESTNET ONLY.
 */
import dotenv from 'dotenv';
import path from 'path';
import https from 'https';
import crypto from 'crypto';
import { v4 as uuidv4 } from 'uuid';

dotenv.config({ path: path.resolve(__dirname, '..', '.env') });

const API_KEY = process.env.CIRCLE_API_KEY || '';
const ENTITY_SECRET = process.env.CIRCLE_ENTITY_SECRET || '';
const EXPLORER = 'https://sepolia.basescan.org/tx/';

if (!API_KEY.startsWith('TEST_API_KEY')) {
  console.error('Refusing to run: CIRCLE_API_KEY is not a testnet key.');
  process.exit(1);
}
if (!/^[0-9a-fA-F]{64}$/.test(ENTITY_SECRET)) {
  console.error('Refusing to run: CIRCLE_ENTITY_SECRET is missing or not 32 hex bytes.');
  process.exit(1);
}

function request(method: string, apiPath: string, body?: any): Promise<{ code: number; json: any; raw: string }> {
  return new Promise((resolve, reject) => {
    const payload = body ? JSON.stringify(body) : undefined;
    const headers: Record<string, string> = {
      Authorization: `Bearer ${API_KEY}`,
      Accept: 'application/json',
    };
    if (payload) {
      headers['Content-Type'] = 'application/json';
      headers['Content-Length'] = String(Buffer.byteLength(payload));
    }
    const req = https.request(
      { host: 'api.circle.com', path: apiPath, method, headers, agent: false, timeout: 30_000 },
      (res) => {
        let d = '';
        res.on('data', (c) => (d += c));
        res.on('end', () => {
          let json: any = null;
          try { json = JSON.parse(d); } catch { /* leave null */ }
          resolve({ code: res.statusCode || 0, json, raw: d });
        });
      }
    );
    req.on('error', reject);
    req.on('timeout', () => { req.destroy(); reject(new Error('timeout')); });
    if (payload) req.write(payload);
    req.end();
  });
}

/**
 * Circle requires a FRESH ciphertext per request — RSA-OAEP is randomised, and
 * a replayed ciphertext is rejected. Encrypts the raw 32 bytes, not the hex text.
 */
async function entitySecretCiphertext(): Promise<string> {
  const res = await request('GET', '/v1/w3s/config/entity/publicKey');
  const pem = res.json?.data?.publicKey;
  if (!pem) throw new Error(`could not fetch entity public key (http ${res.code})`);
  const encrypted = crypto.publicEncrypt(
    { key: pem, padding: crypto.constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' },
    Buffer.from(ENTITY_SECRET, 'hex')
  );
  return encrypted.toString('base64');
}

async function main() {
  const wRes = await request('GET', '/v1/w3s/wallets');
  const wallets = wRes.json?.data?.wallets || [];
  const arg = process.argv.find((a) => a.startsWith('--wallet='));
  const wallet = arg ? wallets.find((w: any) => w.id === arg.split('=')[1]) : wallets[0];
  if (!wallet) {
    console.error(`No wallet found (http ${wRes.code}). Run bootstrap-agent-wallet.ts first.`);
    process.exit(1);
  }

  console.log(`wallet   ${wallet.address}`);
  console.log(`chain    ${wallet.blockchain}   accountType ${wallet.accountType}`);

  const bRes = await request('GET', `/v1/w3s/wallets/${wallet.id}/balances`);
  const usdc = (bRes.json?.data?.tokenBalances || []).find(
    (b: any) => (b.token?.symbol || '').toUpperCase() === 'USDC'
  );
  if (!usdc?.token?.id) {
    console.error(`No USDC balance on this wallet (http ${bRes.code}). Fund it before testing gas.`);
    process.exit(1);
  }
  console.log(`usdc     ${usdc.amount} (tokenId ${usdc.token.id})`);
  console.log('\nSending 0.000001 USDC to itself to see who pays the gas...\n');

  const cRes = await request('POST', '/v1/w3s/developer/transactions/transfer', {
    idempotencyKey: uuidv4(),
    entitySecretCiphertext: await entitySecretCiphertext(),
    walletId: wallet.id,
    tokenId: usdc.token.id,
    destinationAddress: wallet.address,
    amounts: ['0.000001'],
    feeLevel: 'MEDIUM',
  });

  const txId = cRes.json?.data?.id;
  if (!txId) {
    // A rejection here is the answer: Circle refused before broadcasting.
    console.log(`REJECTED at submission (http ${cRes.code}):`, cRes.raw.slice(0, 400));
    console.log('\n=> Gas is NOT sponsored. The wallet needs native ETH.');
    return;
  }
  console.log(`accepted by Circle: transaction ${txId}`);

  const deadline = Date.now() + 150_000;
  let state = '';
  let hash = '';
  let reason = '';
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 5000));
    const tRes = await request('GET', `/v1/w3s/transactions/${txId}`);
    const d = tRes.json?.data?.transaction || {};
    state = d.state || '';
    hash = d.txHash || '';
    reason = d.errorReason || d.errorDetails || '';
    console.log(`  state=${state}${hash ? '  hash=' + hash : ''}${reason ? '  reason=' + reason : ''}`);
    if (['COMPLETE', 'CONFIRMED', 'FAILED', 'DENIED', 'CANCELLED'].includes(state)) break;
  }

  console.log('');
  if (hash) {
    console.log('=> Gas IS sponsored. No ETH needed.');
    console.log(`   ${EXPLORER}${hash}`);
  } else if (['FAILED', 'DENIED', 'CANCELLED'].includes(state)) {
    console.log(`=> Transaction ${state}${reason ? ': ' + reason : ''}`);
    console.log('   Almost certainly insufficient gas — the wallet needs native ETH.');
  } else {
    console.log(`=> Inconclusive: still ${state || 'unknown'} after 2.5 minutes.`);
    console.log('   Stuck in a pre-broadcast state usually also means no gas.');
  }
}

main().catch((e) => {
  console.error('unexpected:', e?.message || e);
  process.exit(1);
});
