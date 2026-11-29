// Saving progress. Two places, newest wins:
//  1. this browser's storage — instant, works offline;
//  2. the player's private store on claude.ai (when the page runs there),
//     so progress follows them to another device.
// Both are optional: if neither works, the game still plays, it just
// forgets on reload.

import { parseSave, type PlayerSave } from '../engine/index.ts';

const KEY = 'frosty-pop-save-v1';

interface Stored {
  json: string;
  savedAt: number;
}

interface DocRef {
  get(): Promise<{ exists: boolean; data(): Record<string, unknown> | undefined }>;
  set(data: Record<string, unknown>): Promise<void>;
}

let savedAt = 0;
let dirtySinceLoad = false;
let cloud: DocRef | null = null;
let writing = false;
let pending: Stored | null = null;
let cloudTimer = 0;

function readLocal(): Stored | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as Stored;
    return typeof s.json === 'string' ? s : null;
  } catch {
    return null;
  }
}

export function loadSave(): PlayerSave {
  const local = readLocal();
  savedAt = local?.savedAt ?? 0;
  return parseSave(local?.json ?? null);
}

async function pushCloud() {
  if (!cloud || writing) return;
  writing = true;
  while (pending && cloud) {
    const body = pending;
    pending = null;
    try {
      await cloud.set({ json: body.json, savedAt: body.savedAt });
    } catch (e) {
      const code = (e as { code?: string })?.code;
      if (code === 'unavailable' || code === 'resource_exhausted') {
        pending = pending ?? body;
        await new Promise((r) => setTimeout(r, 800 + Math.random() * 600));
      } else {
        cloud = null; // not allowed or gone: keep using this browser only
      }
    }
  }
  writing = false;
}

/** Save now. Coins and the reward record live in one object, so they are always written together. */
export function persist(save: PlayerSave) {
  dirtySinceLoad = true;
  savedAt = Date.now();
  const body: Stored = { json: JSON.stringify(save), savedAt };
  try {
    localStorage.setItem(KEY, JSON.stringify(body));
  } catch {
    /* storage full or blocked */
  }
  pending = body;
  clearTimeout(cloudTimer);
  cloudTimer = window.setTimeout(() => void pushCloud(), 500);
}

/**
 * Connect to the player's private store when the page runs on claude.ai.
 * If it holds a newer save and nothing has been played yet this visit,
 * hand it back so the game can switch to it.
 */
export async function connectCloud(onNewer: (save: PlayerSave) => void) {
  const host = (window as unknown as { claude?: { use(name: string): Promise<unknown> } }).claude;
  if (!host?.use) return;
  try {
    const [db, user] = (await Promise.all([host.use('db'), host.use('user')])) as [
      { doc(path: string): DocRef } | null,
      { id(): Promise<string | null> } | null,
    ];
    if (!db || !user) return;
    const id = await user.id();
    if (!id) return;
    const ref = db.doc(`data/users/${id}/frostypop`);
    const snap = await Promise.race([
      ref.get(),
      new Promise<null>((r) => setTimeout(() => r(null), 10000)),
    ]);
    if (!snap) return;
    cloud = ref;
    const body = snap.exists ? (snap.data() as Partial<Stored> | undefined) : undefined;
    const cloudAt = typeof body?.savedAt === 'number' ? body.savedAt : 0;
    if (body && typeof body.json === 'string' && cloudAt > savedAt && !dirtySinceLoad) {
      savedAt = cloudAt;
      const save = parseSave(body.json);
      try {
        localStorage.setItem(KEY, JSON.stringify({ json: body.json, savedAt: cloudAt }));
      } catch {
        /* ignore */
      }
      onNewer(save);
    } else if (savedAt > cloudAt) {
      const local = readLocal();
      if (local) {
        pending = local;
        void pushCloud();
      }
    }
  } catch {
    cloud = null;
  }
}
