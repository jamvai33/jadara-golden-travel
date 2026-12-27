const encoder = new TextEncoder();

export function bytesToB64(bytes) {
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
}
export function b64ToBytes(value) {
  const binary = atob(value);
  return Uint8Array.from(binary, c => c.charCodeAt(0));
}
export function randomHex(size = 32) {
  const bytes = crypto.getRandomValues(new Uint8Array(size));
  return [...bytes].map(b => b.toString(16).padStart(2, '0')).join('');
}
export async function sha256(value) {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(value));
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('');
}
export async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: 210000, hash: 'SHA-256' }, key, 256);
  return `pbkdf2$210000$${bytesToB64(salt)}$${bytesToB64(new Uint8Array(bits))}`;
}
export async function verifyPassword(password, stored) {
  try {
    const [kind, roundsText, saltText, expectedText] = stored.split('$');
    if (kind !== 'pbkdf2') return false;
    const rounds = Number(roundsText);
    if (!Number.isInteger(rounds) || rounds < 100000 || rounds > 1000000) return false;
    const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: b64ToBytes(saltText), iterations: rounds, hash: 'SHA-256' }, key, 256);
    const actual = new Uint8Array(bits), expected = b64ToBytes(expectedText);
    if (actual.length !== expected.length) return false;
    let diff = 0; for (let i = 0; i < actual.length; i++) diff |= actual[i] ^ expected[i];
    return diff === 0;
  } catch { return false; }
}

function base32ToBytes(value) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const clean = value.toUpperCase().replace(/=+$/g, '').replace(/[^A-Z2-7]/g, '');
  let bits = '';
  for (const ch of clean) bits += alphabet.indexOf(ch).toString(2).padStart(5, '0');
  const out = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) out.push(parseInt(bits.slice(i, i + 8), 2));
  return new Uint8Array(out);
}
export function randomBase32(size = 20) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const bytes = crypto.getRandomValues(new Uint8Array(size));
  let bits = ''; for (const b of bytes) bits += b.toString(2).padStart(8, '0');
  let out = ''; for (let i = 0; i + 5 <= bits.length; i += 5) out += alphabet[parseInt(bits.slice(i, i + 5), 2)];
  return out;
}
export async function verifyTotp(secret, code) {
  if (!/^\d{6}$/.test(String(code || ''))) return false;
  const key = await crypto.subtle.importKey('raw', base32ToBytes(secret), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
  const counter = Math.floor(Date.now() / 30000);
  for (let drift = -1; drift <= 1; drift++) {
    const buf = new ArrayBuffer(8); new DataView(buf).setUint32(4, counter + drift);
    const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, buf));
    const offset = mac[mac.length - 1] & 15;
    const binary = ((mac[offset] & 127) << 24) | ((mac[offset + 1] & 255) << 16) | ((mac[offset + 2] & 255) << 8) | (mac[offset + 3] & 255);
    const expected = String(binary % 1000000).padStart(6, '0');
    if (expected === String(code)) return true;
  }
  return false;
}
export async function encryptSecret(secret, env) {
  if (!env.TOTP_ENCRYPTION_KEY) throw new Error('TOTP_ENCRYPTION_KEY is not configured.');
  const raw = b64ToBytes(env.TOTP_ENCRYPTION_KEY);
  if (raw.length !== 32) throw new Error('TOTP_ENCRYPTION_KEY must be base64 for exactly 32 random bytes.');
  const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoder.encode(secret));
  return `${bytesToB64(iv)}.${bytesToB64(new Uint8Array(cipher))}`;
}
export async function decryptSecret(encrypted, env) {
  const raw = b64ToBytes(env.TOTP_ENCRYPTION_KEY || '');
  if (raw.length !== 32) throw new Error('TOTP_ENCRYPTION_KEY is not configured correctly.');
  const [ivText, cipherText] = encrypted.split('.');
  const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64ToBytes(ivText) }, key, b64ToBytes(cipherText));
  return new TextDecoder().decode(plain);
}
