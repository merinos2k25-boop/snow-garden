// Persistent account and progress storage using localStorage.
// Points are stored in hundredths (integers) to avoid floating point drift.

const STORAGE_KEY = "kar_bahcesi_accounts_v1";
const ACTIVE_KEY = "kar_bahcesi_active_user_v1";

export const DEFAULT_CAMERA = {
  pitch: 50, // 15..90
  yaw: 0,    // -30..30
  zoom: 100, // 78..135
};

export function createDefaultState(username = "Misafir") {
  return {
    username,
    level: 1,
    pointsH: 0, // 100 = 1.00 point
    snow: 0,    // 0..200 (Kış)
    stones: 0,  // 0..200 (Yaz)
    season: "winter", // "winter" | "summer"
    camera: { ...DEFAULT_CAMERA },
    snowSpeed: 100,  // unlocked at level 50
    snowAmount: 100, // unlocked at level 100
    soundEnabled: true,
    dockOpen: true,
    snowmen: [],
    stoneTowers: [],
    puddles: [],
    updatedAt: Date.now(),
  };
}

export function requiredPointsHForLevel(level) {
  // Level 1 -> 10, Level 2 -> 20, Level 3 -> 30, ... (N * 10)
  return Math.max(1, Math.floor(level)) * 1000;
}

export function normalizeUsername(raw) {
  const cleaned = String(raw || "").trim().replace(/\s+/g, " ");
  if (!cleaned) return "";
  return cleaned.slice(0, 20);
}

function accountId(name) {
  return normalizeUsername(name).toLocaleLowerCase("tr-TR");
}

function readAll() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeAll(map) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors gracefully
  }
}

export function listAccounts() {
  const map = readAll();
  return Object.values(map)
    .filter((acc) => acc && acc.username)
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
    .map((acc) => ({
      id: accountId(acc.username),
      username: acc.username,
      level: acc.level || 1,
    }));
}

export function getActiveUsername() {
  try {
    const saved = localStorage.getItem(ACTIVE_KEY);
    const clean = normalizeUsername(saved);
    return clean || "Misafir";
  } catch {
    return "Misafir";
  }
}

export function setActiveUsername(name) {
  const clean = normalizeUsername(name) || "Misafir";
  try {
    localStorage.setItem(ACTIVE_KEY, clean);
  } catch {
    // ignore
  }
  return clean;
}

export function loadAccount(username) {
  const clean = normalizeUsername(username) || "Misafir";
  const id = accountId(clean);
  const map = readAll();
  const saved = map[id];
  if (!saved) {
    const fresh = createDefaultState(clean);
    map[id] = fresh;
    writeAll(map);
    setActiveUsername(clean);
    return fresh;
  }
  const merged = createDefaultState(saved.username || clean);
  merged.level = Math.max(1, Math.floor(saved.level || 1));
  merged.pointsH = Math.max(0, Math.round(saved.pointsH || 0));
  merged.snow = Math.max(0, Math.min(200, Math.round(saved.snow || 0)));
  merged.stones = Math.max(0, Math.min(200, Math.round(saved.stones || 0)));
  merged.season = saved.season === "summer" ? "summer" : "winter";
  merged.camera = {
    pitch: clamp(Number(saved.camera?.pitch ?? DEFAULT_CAMERA.pitch), 15, 90),
    yaw: clamp(Number(saved.camera?.yaw ?? DEFAULT_CAMERA.yaw), -30, 30),
    zoom: clamp(Number(saved.camera?.zoom ?? DEFAULT_CAMERA.zoom), 78, 135),
  };
  merged.snowSpeed = clamp(Number(saved.snowSpeed ?? 100), 30, 240);
  merged.snowAmount = clamp(Number(saved.snowAmount ?? 100), 20, 240);
  merged.soundEnabled = saved.soundEnabled !== false;
  merged.dockOpen = saved.dockOpen !== false;

  // Load multiple snowmen (and migrate legacy single `snowman` if present)
  if (Array.isArray(saved.snowmen)) {
    merged.snowmen = saved.snowmen
      .filter((sm) => sm && typeof sm === "object")
      .map((sm, idx) => ({
        id: sm.id || idx + 1,
        x: clamp(Number(sm.x ?? 0.3), -0.95, 0.95),
        z: clamp(Number(sm.z ?? 0.4), 0.2, 0.86),
        hp: clamp(Number(sm.hp ?? 100), 1, 100),
        maxHp: 100,
        scarf: Boolean(sm.scarf),
        carrot: Boolean(sm.carrot),
        lights: Boolean(sm.lights),
      }));
  } else if (saved.snowman && saved.snowman.exists) {
    merged.snowmen = [
      {
        id: 1,
        x: clamp(Number(saved.snowman.x ?? 0.34), -0.95, 0.95),
        z: clamp(Number(saved.snowman.z ?? 0.38), 0.2, 0.86),
        hp: clamp(Number(saved.snowman.hp ?? 100), 1, 100),
        maxHp: 100,
        scarf: Boolean(saved.snowman.scarf),
        carrot: Boolean(saved.snowman.carrot),
        lights: Boolean(saved.snowman.lights),
      },
    ];
  }

  if (Array.isArray(saved.stoneTowers)) {
    merged.stoneTowers = saved.stoneTowers
      .filter((tw) => tw && typeof tw === "object")
      .map((tw, idx) => ({
        id: tw.id || idx + 1,
        x: clamp(Number(tw.x ?? 0.3), -0.95, 0.95),
        z: clamp(Number(tw.z ?? 0.4), 0.2, 0.86),
        hp: clamp(Number(tw.hp ?? 100), 1, 100),
        maxHp: 100,
      }));
  }

  if (Array.isArray(saved.puddles)) {
    merged.puddles = saved.puddles
      .filter((pd) => pd && typeof pd === "object")
      .map((pd) => ({
        x: clamp(Number(pd.x ?? 0.3), -0.95, 0.95),
        z: clamp(Number(pd.z ?? 0.4), 0.2, 0.86),
        alpha: clamp(Number(pd.alpha ?? 1), 0, 1),
      }));
  } else if (saved.snowman && saved.snowman.hasPuddle) {
    merged.puddles = [
      {
        x: clamp(Number(saved.snowman.puddleX ?? 0.34), -0.95, 0.95),
        z: clamp(Number(saved.snowman.puddleZ ?? 0.38), 0.2, 0.86),
        alpha: clamp(Number(saved.snowman.puddleAlpha ?? 1), 0, 1),
      },
    ];
  }
  setActiveUsername(merged.username);
  return merged;
}

export function saveAccount(state) {
  if (!state || !state.username) return;
  const clean = normalizeUsername(state.username) || "Misafir";
  const id = accountId(clean);
  const map = readAll();
  map[id] = {
    ...state,
    username: clean,
    updatedAt: Date.now(),
  };
  writeAll(map);
  setActiveUsername(clean);
}

export function resetAccount(username) {
  const clean = normalizeUsername(username) || "Misafir";
  const fresh = createDefaultState(clean);
  saveAccount(fresh);
  return fresh;
}

function clamp(v, min, max) {
  if (!Number.isFinite(v)) return min;
  return Math.max(min, Math.min(max, v));
}
