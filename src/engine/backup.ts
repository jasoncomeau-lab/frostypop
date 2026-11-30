// Backup codes: the whole save as one line of text she can keep in Notes.
// Format: FROSTYPOP.1.<z|j>.<payload>.<check>
//   z = compressed (deflate), j = plain JSON; payload is base64url;
//   check is a short checksum so a typo or a cut-off paste is caught.
// A code is a snapshot: it never changes after it is made.

import { parseSave, type PlayerSave } from './save.ts';

const PREFIX = 'FROSTYPOP';
const FORMAT = '1';

export interface BackupContents {
  madeAt: number;
  save: PlayerSave;
}

export type UnpackResult = ({ ok: true } & BackupContents) | { ok: false; reason: string };

function checksum(text: string): string {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
}

function toBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(text: string): Uint8Array {
  const b64 = text.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((text.length + 3) % 4);
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const out = new Blob([bytes as BlobPart]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(out).arrayBuffer());
}

const canCompress = () => typeof CompressionStream === 'function' && typeof DecompressionStream === 'function';

/** Make a backup code. Compressed where the browser can, plain otherwise. */
export async function packBackup(save: PlayerSave, now: number, compress = canCompress()): Promise<string> {
  const json = JSON.stringify({ madeAt: now, save });
  const raw = new TextEncoder().encode(json);
  const mode = compress ? 'z' : 'j';
  const bytes = compress ? await pipe(raw, new CompressionStream('deflate-raw')) : raw;
  const payload = toBase64Url(bytes);
  return [PREFIX, FORMAT, mode, payload, checksum(payload)].join('.');
}

/** Read a backup code. Spaces and line breaks from Notes are ignored. */
export async function unpackBackup(code: string): Promise<UnpackResult> {
  const clean = code.replace(/\s+/g, '');
  const parts = clean.split('.');
  if (parts[0] !== PREFIX) return { ok: false, reason: 'That doesn’t look like a Frosty Pop backup code' };
  if (parts.length !== 5) return { ok: false, reason: 'Part of the code is missing. Copy the whole code again.' };
  const [, format, mode, payload, check] = parts;
  if (format !== FORMAT) return { ok: false, reason: 'This code is from a newer version of the game' };
  if (checksum(payload) !== check) {
    return { ok: false, reason: 'Part of the code is missing or changed. Copy the whole code again.' };
  }
  try {
    let bytes = fromBase64Url(payload);
    if (mode === 'z') {
      if (!canCompress()) return { ok: false, reason: 'This phone can’t read compressed codes' };
      bytes = await pipe(bytes, new DecompressionStream('deflate-raw'));
    } else if (mode !== 'j') {
      return { ok: false, reason: 'That doesn’t look like a Frosty Pop backup code' };
    }
    const data = JSON.parse(new TextDecoder().decode(bytes)) as { madeAt?: number; save?: unknown };
    if (!data.save || typeof data.save !== 'object') throw new Error('no save');
    const save = parseSave(JSON.stringify(data.save));
    return { ok: true, madeAt: Number(data.madeAt) || 0, save };
  } catch {
    return { ok: false, reason: 'The code couldn’t be read. Copy the whole code again.' };
  }
}

/** A short summary to show before restoring. */
export function describeBackup(s: PlayerSave): string {
  const pops = s.gallery.length;
  return `${s.coins} coins · ${s.completedOrders} order${s.completedOrders === 1 ? '' : 's'} served · ${pops} saved pop${pops === 1 ? '' : 's'}`;
}
