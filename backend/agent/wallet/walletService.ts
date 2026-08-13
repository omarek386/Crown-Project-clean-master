/**
 * Wallet operations for the purchasing agent.
 *
 * Mapping from docs/agent/reference-plan.md §6.2 to the real SDK (v10.8.0) —
 * the plan's names were written from memory and several do not exist:
 *
 *   plan                 real SDK
 *   ------------------   ---------------------------------------------
 *   createAgentWallet    createWalletSet + createWallets (plural)
 *   getBalance           getWalletTokenBalance
 *   estimateFee          estimateTransferFee
 *   sendUsdc             createTransaction
 *   pollTransaction      getTransaction({ waitForTxHash: true })  <- native
 *
 * The USDC token id is resolved from the wallet's own balance list rather than
 * hardcoded, so a wrong contract address can't be baked in.
 */
import { v4 as uuidv4 } from 'uuid';
import { circle, AGENT_BLOCKCHAIN, ACCOUNT_TYPE, explorerUrl } from './circleClient';
import { pool } from '../../db';

export interface AgentWalletRecord {
  id: number;
  shopId: number;
  circleWalletId: string;
  walletSetId: string;
  address: string;
  blockchain: string;
}

/**
 * Creates a wallet set and one wallet for a shop, and records it.
 * Idempotent per shop: returns the existing active wallet if there is one.
 */
export async function createAgentWallet(shopId: number, walletSetName?: string): Promise<AgentWalletRecord> {
  const existing = await getActiveWallet(shopId);
  if (existing) return existing;

  // Reuse the configured wallet set if one was already created.
  let walletSetId = (process.env.CIRCLE_WALLET_SET_ID || '').trim();
  if (!walletSetId) {
    const setRes = await circle.createWalletSet({
      name: walletSetName || `Crown Agent — shop ${shopId}`,
      idempotencyKey: uuidv4(),
    });
    walletSetId = setRes.data?.walletSet?.id || '';
    if (!walletSetId) throw new Error('Circle returned no wallet set id');
  }

  const walletRes = await circle.createWallets({
    blockchains: [AGENT_BLOCKCHAIN as any],
    count: 1,
    walletSetId,
    accountType: ACCOUNT_TYPE,
    idempotencyKey: uuidv4(),
  });

  const wallet = walletRes.data?.wallets?.[0];
  if (!wallet?.id || !wallet?.address) throw new Error('Circle returned no wallet');

  const [ins] = await pool.execute(
    `INSERT INTO agent_wallets
       (shop_id, circle_wallet_id, wallet_set_id, address, blockchain, account_type, network_mode, is_active)
     VALUES (?, ?, ?, ?, ?, ?, 'TESTNET', 1)`,
    [shopId, wallet.id, walletSetId, wallet.address, AGENT_BLOCKCHAIN, ACCOUNT_TYPE]
  );

  return {
    id: (ins as any).insertId,
    shopId,
    circleWalletId: wallet.id,
    walletSetId,
    address: wallet.address,
    blockchain: AGENT_BLOCKCHAIN,
  };
}

export async function getActiveWallet(shopId: number): Promise<AgentWalletRecord | null> {
  const [rows] = await pool.execute(
    `SELECT id, shop_id, circle_wallet_id, wallet_set_id, address, blockchain
     FROM agent_wallets WHERE shop_id = ? AND is_active = 1 ORDER BY id DESC LIMIT 1`,
    [shopId]
  );
  const r = (rows as any[])[0];
  if (!r) return null;
  return {
    id: r.id,
    shopId: r.shop_id,
    circleWalletId: r.circle_wallet_id,
    walletSetId: r.wallet_set_id,
    address: r.address,
    blockchain: r.blockchain,
  };
}

export interface TokenBalance {
  tokenId: string;
  symbol: string;
  amount: number;
}

/** All token balances for a Circle wallet. */
export async function getBalance(circleWalletId: string): Promise<TokenBalance[]> {
  const res = await circle.getWalletTokenBalance({ id: circleWalletId });
  return (res.data?.tokenBalances || []).map((b: any) => ({
    tokenId: b.token?.id,
    symbol: b.token?.symbol,
    amount: Number(b.amount || 0),
  }));
}

/**
 * Resolves the wallet's USDC token id. Throws if the wallet has never held
 * USDC — Circle only lists tokens the wallet has a balance record for, so this
 * doubles as a "fund the wallet first" check.
 */
export async function getUsdcTokenId(circleWalletId: string): Promise<string> {
  const balances = await getBalance(circleWalletId);
  const usdc = balances.find((b) => (b.symbol || '').toUpperCase() === 'USDC');
  if (!usdc?.tokenId) {
    throw new Error(
      'No USDC token found for this wallet. Fund it from https://faucet.circle.com first.'
    );
  }
  return usdc.tokenId;
}

export async function getUsdcBalance(circleWalletId: string): Promise<number> {
  const balances = await getBalance(circleWalletId);
  return balances.find((b) => (b.symbol || '').toUpperCase() === 'USDC')?.amount ?? 0;
}

/** Gas estimate for a USDC transfer, in the chain's native units. */
export async function estimateFee(params: {
  circleWalletId: string;
  destinationAddress: string;
  amountUsdc: number;
}): Promise<{ low?: any; medium?: any; high?: any }> {
  const tokenId = await getUsdcTokenId(params.circleWalletId);
  const res = await circle.estimateTransferFee({
    amount: [String(params.amountUsdc)],
    destinationAddress: params.destinationAddress,
    tokenId,
    walletId: params.circleWalletId,
  });
  return (res.data as any) || {};
}

export interface SendUsdcResult {
  circleTransactionId: string;
  state: string;
}

/**
 * Initiates a USDC transfer. `idempotencyKey` MUST be the key already persisted
 * on the agent_payments row — that is what makes a retry safe. Callers must
 * never generate it here.
 */
export async function sendUsdc(params: {
  circleWalletId: string;
  destinationAddress: string;
  amountUsdc: number;
  idempotencyKey: string;
  feeLevel?: 'LOW' | 'MEDIUM' | 'HIGH';
}): Promise<SendUsdcResult> {
  if (!params.idempotencyKey) {
    throw new Error('sendUsdc requires the idempotency key from the agent_payments row');
  }
  const tokenId = await getUsdcTokenId(params.circleWalletId);

  const res = await circle.createTransaction({
    walletId: params.circleWalletId,
    tokenId,
    destinationAddress: params.destinationAddress,
    amount: [String(params.amountUsdc)],
    idempotencyKey: params.idempotencyKey,
    fee: { type: 'level', config: { feeLevel: params.feeLevel || 'MEDIUM' } },
  } as any);

  const id = res.data?.id;
  if (!id) throw new Error('Circle returned no transaction id');
  return { circleTransactionId: id, state: String(res.data?.state || 'INITIATED') };
}

export interface SettledTransaction {
  state: string;
  txHash: string;
  explorerUrl: string;
}

/**
 * Waits until the transaction has an on-chain hash. The SDK polls internally
 * and rejects on CANCELLED / DENIED / FAILED / STUCK, so a failure surfaces as
 * a thrown error rather than a silently pending payment.
 *
 * SCA wallets only expose txHash at CONFIRMED, which is why this waits on the
 * hash rather than on a state name.
 */
export async function pollTransaction(
  circleTransactionId: string,
  opts: { pollingIntervalMs?: number; signal?: AbortSignal } = {}
): Promise<SettledTransaction> {
  const res = await circle.getTransaction({
    id: circleTransactionId,
    waitForTxHash: true,
    pollingInterval: opts.pollingIntervalMs ?? 2000,
    signal: opts.signal,
  });
  const tx = res.data.transaction;
  return {
    state: String(tx.state),
    txHash: tx.txHash,
    explorerUrl: explorerUrl(tx.txHash),
  };
}
