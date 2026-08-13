/**
 * Creates the agent's wallet set and wallet for a shop, saves it to
 * agent_wallets, and prints the address to fund.
 *
 *   cd backend
 *   npx ts-node scripts/bootstrap-agent-wallet.ts --shop=2
 *
 * Safe to run twice — returns the existing active wallet instead of creating a
 * second one. Requires CIRCLE_ENTITY_SECRET to be registered first.
 */
import { createAgentWallet, getUsdcBalance } from '../agent/wallet/walletService';
import { AGENT_BLOCKCHAIN } from '../agent/wallet/circleClient';
import { pool } from '../db';

async function main() {
  const shopArg = process.argv.find((a) => a.startsWith('--shop='));
  const shopId = Number(shopArg?.split('=')[1]);
  if (!Number.isInteger(shopId) || shopId <= 0) {
    console.error('Usage: npx ts-node scripts/bootstrap-agent-wallet.ts --shop=<id>');
    process.exit(1);
  }

  const wallet = await createAgentWallet(shopId);

  console.log('\nAgent wallet ready');
  console.log('  shop            ', shopId);
  console.log('  blockchain      ', AGENT_BLOCKCHAIN);
  console.log('  wallet set id   ', wallet.walletSetId);
  console.log('  circle wallet id', wallet.circleWalletId);
  console.log('  address         ', wallet.address);

  let balance = 0;
  try {
    balance = await getUsdcBalance(wallet.circleWalletId);
  } catch {
    // No token balance record yet — expected on a brand new wallet.
  }
  console.log('  USDC balance    ', balance);

  if (balance === 0) {
    console.log('\nFund it before running the agent:');
    console.log('  1. https://faucet.circle.com');
    console.log(`  2. Pick Base Sepolia, paste ${wallet.address}`);
    console.log('  3. Re-run this script to confirm the balance');
  }

  if (!process.env.CIRCLE_WALLET_SET_ID) {
    console.log(`\nAdd this to backend/.env so the set is reused:\n  CIRCLE_WALLET_SET_ID=${wallet.walletSetId}`);
  }

  await pool.end();
}

main().catch(async (e) => {
  console.error('\nBootstrap failed:', e?.message || e);
  try { await pool.end(); } catch { /* already closed */ }
  process.exit(1);
});
