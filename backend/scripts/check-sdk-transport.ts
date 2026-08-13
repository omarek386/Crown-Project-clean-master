/**
 * Is the Circle SDK's `socket hang up` (buglog bug-009) systematic or transient?
 *
 *   npx ts-node backend/scripts/check-sdk-transport.ts
 *
 * It matters because the whole payment path in agent/wallet/walletService.ts
 * goes through the SDK. Ten reads against a harmless endpoint, with the same
 * call repeated over plain https as a control — if the SDK fails while plain
 * https succeeds on the same run, the transport is the problem and not the
 * network.
 */
import dotenv from 'dotenv';
import path from 'path';
import https from 'https';

dotenv.config({ path: path.resolve(__dirname, '..', '.env') });

import { circle } from '../agent/wallet/circleClient';

const WALLET_ID = '847d3366-9a2b-5122-ac93-bb49a6f36d72';
const ATTEMPTS = 10;

function rawGet(apiPath: string): Promise<string> {
  return new Promise((resolve) => {
    const req = https.request(
      {
        host: 'api.circle.com',
        path: apiPath,
        method: 'GET',
        headers: { Authorization: `Bearer ${process.env.CIRCLE_API_KEY}`, Accept: 'application/json' },
        agent: false,
        timeout: 30_000,
      },
      (res) => {
        let d = '';
        res.on('data', (c) => (d += c));
        res.on('end', () => {
          let n = -1;
          try { n = JSON.parse(d)?.data?.tokenBalances?.length ?? -1; } catch { /* ignore */ }
          resolve(`http ${res.statusCode} balances=${n}`);
        });
      }
    );
    req.on('error', (e) => resolve(`ERR ${e.message}`));
    req.on('timeout', () => { req.destroy(); resolve('TIMEOUT'); });
    req.end();
  });
}

async function main() {
  let sdkOk = 0;
  let rawOk = 0;

  for (let i = 1; i <= ATTEMPTS; i++) {
    let sdkResult: string;
    try {
      const r: any = await circle.getWalletTokenBalance({ id: WALLET_ID });
      const n = r.data?.tokenBalances?.length ?? 0;
      sdkResult = `OK balances=${n}`;
      sdkOk++;
    } catch (e: any) {
      sdkResult = `FAIL ${e?.message || e}`;
    }

    const raw = await rawGet(`/v1/w3s/wallets/${WALLET_ID}/balances`);
    if (raw.startsWith('http 200')) rawOk++;

    console.log(`${String(i).padStart(2)}  sdk: ${sdkResult.padEnd(34)} https: ${raw}`);
  }

  console.log(`\nSDK   ${sdkOk}/${ATTEMPTS} succeeded`);
  console.log(`https ${rawOk}/${ATTEMPTS} succeeded`);
  if (sdkOk === ATTEMPTS) {
    console.log('\n=> SDK is fine here. Earlier hang-ups were transient.');
  } else if (sdkOk === 0 && rawOk > 0) {
    console.log('\n=> SDK transport is broken; plain https is not. walletService must be ported.');
  } else {
    console.log('\n=> Flaky. The payment path needs retries whichever transport it uses.');
  }
}

main().catch((e) => { console.error(e?.message || e); process.exit(1); });
