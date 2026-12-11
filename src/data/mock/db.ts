import { buildSeed, MOCK_DB_VERSION, type MockDbState } from './seed';

const STORAGE_KEY = 'bladi.mock.db.v1';
const SESSION_KEY = 'bladi.mock.user';

let memoryDb: MockDbState | null = null;

function defaultSeedNumber(): number {
  const envSeed = Number(import.meta.env.VITE_MOCK_SEED ?? 2026);
  return Number.isFinite(envSeed) && envSeed > 0 ? envSeed : 2026;
}

export function loadDb(): MockDbState {
  if (memoryDb) return memoryDb;

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as MockDbState;
      if (parsed && parsed.version === MOCK_DB_VERSION && Array.isArray(parsed.tickets)) {
        memoryDb = parsed;
        return memoryDb;
      }
    }
  } catch {
    // fallback to fresh seed
  }

  memoryDb = buildSeed(defaultSeedNumber());
  try {
    const savedUser = localStorage.getItem(SESSION_KEY);
    if (savedUser) memoryDb.currentUserId = savedUser;
  } catch {
    // ignore
  }
  saveDb(memoryDb);
  return memoryDb;
}

export function saveDb(db: MockDbState): void {
  memoryDb = db;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    if (db.currentUserId) {
      localStorage.setItem(SESSION_KEY, db.currentUserId);
    } else {
      localStorage.removeItem(SESSION_KEY);
    }
  } catch {
    // ignore quota errors
  }
}

export function resetDb(seed?: number): MockDbState {
  const currentUserId = memoryDb?.currentUserId ?? null;
  const fresh = buildSeed(seed ?? defaultSeedNumber());
  fresh.currentUserId = currentUserId;
  saveDb(fresh);
  return fresh;
}

export function getMockNowIso(db: MockDbState): string {
  const baseMs = Date.parse(db.baseNowIso);
  return new Date(baseMs + db.timeOffsetHours * 3600 * 1000).toISOString();
}
