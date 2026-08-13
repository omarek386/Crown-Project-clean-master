/**
 * Generates and registers the Circle entity secret, WITHOUT ever printing it.
 *
 *   cd backend
 *   npx ts-node scripts/register-entity-secret.ts --recovery-dir="C:/Users/<you>/Documents"
 *
 * What it does:
 *   1. Generates 32 random bytes locally (never leaves this machine unencrypted).
 *   2. Registers the ciphertext with Circle using their official helper.
 *   3. Writes the recovery file to --recovery-dir, which must be OUTSIDE this repo.
 *   4. Writes CIRCLE_ENTITY_SECRET into backend/.env.
 *
 * It prints only confirmations — never the secret, never the recovery file body.
 *
 * REGISTRATION IS ONE-SHOT. Circle does not let you re-register for an account
 * that already has an entity secret. If you lose both the secret and the
 * recovery file, every wallet created under it is gone permanently.
 */
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import dotenv from 'dotenv';

const BACKEND_DIR = path.resolve(__dirname, '..');
const ENV_PATH = path.join(BACKEND_DIR, '.env');
const REPO_ROOT = path.resolve(BACKEND_DIR, '..');

dotenv.config({ path: ENV_PATH });

import https from 'https';

function fail(msg: string): never {
  console.error('\n' + msg);
  process.exit(1);
}

/**
 * The SDK's registerEntitySecretCiphertext() helper dies with "socket hang up"
 * on this machine, while plain https to the same host works. So we do the two
 * documented steps ourselves: fetch the entity public key, then POST the
 * RSA-OAEP/SHA-256 ciphertext of the raw secret bytes.
 */
function circleRequest(
  method: 'GET' | 'POST',
  reqPath: string,
  apiKey: string,
  body?: unknown
): Promise<{ status: number; json: any; raw: string }> {
  return new Promise((resolve, reject) => {
    const data = body ? JSON.stringify(body) : null;
    const req = https.request(
      {
        host: 'api.circle.com',
        path: reqPath,
        method,
        headers: {
          Authorization: `Bearer ${apiKey}`,
          Accept: 'application/json',
          ...(data ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) } : {}),
        },
      },
      (res) => {
        let raw = '';
        res.on('data', (c) => (raw += c));
        res.on('end', () => {
          let json: any = null;
          try { json = JSON.parse(raw); } catch { /* non-JSON error body */ }
          resolve({ status: res.statusCode || 0, json, raw });
        });
      }
    );
    req.on('error', reject);
    if (data) req.write(data);
    req.end();
  });
}

async function main() {
  const dirArg = process.argv.find((a) => a.startsWith('--recovery-dir='));
  const recoveryDir = dirArg
    ? dirArg.split('=').slice(1).join('=').replace(/^"|"$/g, '')
    : path.join(process.env.USERPROFILE || process.env.HOME || '', 'Documents');

  const apiKey = process.env.CIRCLE_API_KEY || '';
  if (!apiKey) fail('CIRCLE_API_KEY is not set in backend/.env');
  if (!apiKey.startsWith('TEST_API_KEY')) {
    fail('Refusing to run: CIRCLE_API_KEY is not a TEST_API_KEY. This script is testnet-only.');
  }

  if ((process.env.CIRCLE_ENTITY_SECRET || '').trim()) {
    fail(
      'CIRCLE_ENTITY_SECRET is already set in backend/.env.\n' +
      'Registration is one-shot — refusing to overwrite. If you believe it is wrong,\n' +
      'clear the value manually and make sure you still have the recovery file.'
    );
  }

  // The recovery file must never land inside the repo, where it could be committed.
  const resolvedDir = path.resolve(recoveryDir);
  if (resolvedDir === REPO_ROOT || resolvedDir.startsWith(REPO_ROOT + path.sep)) {
    fail(
      `Refusing to write the recovery file inside the repository.\n` +
      `  requested: ${resolvedDir}\n` +
      `  repo:      ${REPO_ROOT}\n` +
      `Pass --recovery-dir=<somewhere outside the repo>.`
    );
  }
  if (!fs.existsSync(resolvedDir)) {
    fail(`Recovery directory does not exist: ${resolvedDir}`);
  }

  const recoveryPath = path.join(
    resolvedDir,
    `circle-entity-secret-recovery-${new Date().toISOString().slice(0, 10)}.dat`
  );
  if (fs.existsSync(recoveryPath)) {
    fail(`A recovery file already exists at ${recoveryPath}. Refusing to overwrite it.`);
  }

  // 1. Fetch Circle's entity public key.
  const pkRes = await circleRequest('GET', '/v1/w3s/config/entity/publicKey', apiKey);
  const publicKeyPem: string = pkRes.json?.data?.publicKey || '';
  if (pkRes.status !== 200 || !publicKeyPem) {
    fail(`Could not fetch the entity public key (HTTP ${pkRes.status}). Nothing was written.`);
  }

  // 2. Generate. 32 bytes, hex-encoded, exactly what Circle expects.
  const entitySecret = crypto.randomBytes(32).toString('hex');
  console.log('Generated a 32-byte entity secret locally (not printed).');

  // 3. Encrypt the RAW bytes (not the hex string) with RSA-OAEP / SHA-256.
  const entitySecretCiphertext = crypto
    .publicEncrypt(
      {
        key: crypto.createPublicKey(publicKeyPem),
        padding: crypto.constants.RSA_PKCS1_OAEP_PADDING,
        oaepHash: 'sha256',
      },
      Buffer.from(entitySecret, 'hex')
    )
    .toString('base64');

  // 4. Register.
  console.log('Registering the ciphertext with Circle...');
  const res = await circleRequest('POST', '/v1/w3s/config/entity/entitySecret', apiKey, {
    entitySecretCiphertext,
  });

  if (res.status !== 200 && res.status !== 201) {
    const msg = res.json?.message || res.raw.slice(0, 300);
    fail(
      `Registration failed (HTTP ${res.status}). Nothing was written to .env.\n` +
      `  ${msg}\n\n` +
      'If this says an entity secret is already registered, a previous attempt got\n' +
      'through. Recover it from the Circle console before trying again.'
    );
  }

  const recoveryFile: string = res.json?.data?.recoveryFile || '';
  if (!recoveryFile) {
    fail(
      'Circle accepted the registration but returned no recovery file.\n' +
      'STOP and check the Circle console before doing anything else.'
    );
  }

  // 3. Recovery file first — if this fails we must not claim success.
  fs.writeFileSync(recoveryPath, recoveryFile, { encoding: 'utf8' });
  console.log(`Recovery file written to: ${recoveryPath}`);

  // 4. Then .env.
  const envText = fs.readFileSync(ENV_PATH, 'utf8');
  const line = `CIRCLE_ENTITY_SECRET=${entitySecret}`;
  const updated = /^CIRCLE_ENTITY_SECRET=.*$/m.test(envText)
    ? envText.replace(/^CIRCLE_ENTITY_SECRET=.*$/m, line)
    : envText.trimEnd() + '\n' + line + '\n';
  fs.writeFileSync(ENV_PATH, updated, { encoding: 'utf8' });
  console.log('CIRCLE_ENTITY_SECRET written to backend/.env (value not printed).');

  console.log('\nDone. Two things to do now, by hand:');
  console.log(`  1. Move ${path.basename(recoveryPath)} into your password manager.`);
  console.log('  2. Confirm backend/.env is still git-ignored:  git check-ignore backend/.env');
  console.log('\nThe secret exists in exactly two places: backend/.env and that recovery file.');
  console.log('Lose both and every wallet created under it is unrecoverable.');
}

main().catch((e) => fail(`Unexpected failure: ${e?.message || e}`));
