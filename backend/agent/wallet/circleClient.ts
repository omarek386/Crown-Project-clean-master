/**
 * Circle developer-controlled-wallets client, testnet-only by construction.
 *
 * The guards below run when this module is first imported. Anything that can
 * move value has to come through here, so a misconfigured environment fails at
 * import rather than at the moment of a transfer.
 *
 * Verified against @circle-fin/developer-controlled-wallets v10.8.0 — the
 * method names in docs/agent/reference-plan.md do not all match the real SDK.
 * See walletService.ts for the mapping.
 */
import dotenv from 'dotenv';
import path from 'path';

// backend/agent/wallet -> backend/.env
dotenv.config({ path: path.resolve(__dirname, '..', '..', '.env') });

import {
  initiateDeveloperControlledWalletsClient,
  Blockchain,
} from '@circle-fin/developer-controlled-wallets';

/** Chains this module is willing to touch. Mainnet is deliberately absent. */
const ALLOWED_TESTNET_BLOCKCHAINS: string[] = [
  Blockchain.BaseSepolia,
  'ETH-SEPOLIA',
  'AVAX-FUJI',
  'MATIC-AMOY',
  'ARB-SEPOLIA',
  'SOL-DEVNET',
  'UNI-SEPOLIA',
];

const networkMode = String(process.env.AGENT_NETWORK_MODE || '').toUpperCase();
if (networkMode !== 'TESTNET') {
  throw new Error(
    `Refusing to load: AGENT_NETWORK_MODE is "${networkMode || '(unset)'}", expected TESTNET.`
  );
}

export const AGENT_BLOCKCHAIN = String(process.env.CIRCLE_BLOCKCHAIN || Blockchain.BaseSepolia);
if (!ALLOWED_TESTNET_BLOCKCHAINS.includes(AGENT_BLOCKCHAIN)) {
  throw new Error(
    `Refusing to load: CIRCLE_BLOCKCHAIN "${AGENT_BLOCKCHAIN}" is not a known testnet chain.`
  );
}

const apiKey = process.env.CIRCLE_API_KEY || '';
const entitySecret = process.env.CIRCLE_ENTITY_SECRET || '';

if (!apiKey) {
  throw new Error('CIRCLE_API_KEY is not set in backend/.env');
}
// A testnet key is prefixed TEST_API_KEY. A live key would be a hard stop.
if (!apiKey.startsWith('TEST_API_KEY')) {
  throw new Error('Refusing to load: CIRCLE_API_KEY is not a TEST_API_KEY. Testnet only.');
}
if (!entitySecret) {
  throw new Error(
    'CIRCLE_ENTITY_SECRET is not set in backend/.env. Register it yourself at\n' +
    '  https://developers.circle.com/wallets/dev-controlled/register-entity-secret\n' +
    'and keep the recovery file outside this repository.'
  );
}

export const ACCOUNT_TYPE = (process.env.CIRCLE_ACCOUNT_TYPE || 'SCA') as 'SCA' | 'EOA';
export const EXPLORER_BASE_URL =
  process.env.EXPLORER_BASE_URL || 'https://sepolia.basescan.org/tx/';

/**
 * Single shared client. Never log this object — it closes over the entity
 * secret, and a console.dir of it would put the secret in the logs.
 */
export const circle = initiateDeveloperControlledWalletsClient({
  apiKey,
  entitySecret,
});

export function explorerUrl(txHash: string): string {
  return `${EXPLORER_BASE_URL}${txHash}`;
}
