import type {
  Decision,
  DecisionEntry,
  Poem,
  ThemeMode,
  UserProgressState,
} from "../types/poem.ts";

const STORAGE_KEY = "echolalia-plus:v1";
const LEGACY_STORAGE_KEY = "poetshit:v1";

export function createDefaultState(): UserProgressState {
  return {
    decisions: {},
    theme: "light",
  };
}

export function applyDecision(
  state: UserProgressState,
  poemId: number,
  decision: Decision,
  now: Date = new Date()
): { nextState: UserProgressState; previousEntry: DecisionEntry | null } {
  const key = String(poemId);
  const previousEntry = state.decisions[key] ?? null;

  return {
    nextState: {
      ...state,
      decisions: {
        ...state.decisions,
        [key]: {
          decision,
          at: now.toISOString(),
        },
      },
    },
    previousEntry,
  };
}

export function revertDecision(
  state: UserProgressState,
  poemId: number,
  previousEntry: DecisionEntry | null
): UserProgressState {
  const key = String(poemId);
  const nextDecisions = { ...state.decisions };

  if (previousEntry) {
    nextDecisions[key] = previousEntry;
  } else {
    delete nextDecisions[key];
  }

  return {
    ...state,
    decisions: nextDecisions,
  };
}

export function setThemeMode(
  state: UserProgressState,
  theme: ThemeMode
): UserProgressState {
  return {
    ...state,
    theme,
  };
}

export function pickNextPoem(
  poems: Poem[],
  decisions: Record<string, DecisionEntry>,
  excludeIds: Set<number> = new Set(),
  rng: () => number = Math.random
): Poem | null {
  const unread = poems.filter(
    (p) => !decisions[String(p.id)] && !excludeIds.has(p.id)
  );
  if (unread.length > 0) {
    const idx = Math.floor(rng() * unread.length);
    return unread[idx] ?? unread[0];
  }

  // Fallback if all poems have been seen: pick from already-read poems
  const reads = poems.filter(
    (p) => decisions[String(p.id)]?.decision === "reads" && !excludeIds.has(p.id)
  );
  if (reads.length > 0) {
    const idx = Math.floor(rng() * reads.length);
    return reads[idx] ?? reads[0];
  }

  return poems[0] ?? null;
}

export function loadState(): UserProgressState {
  if (typeof window === "undefined") {
    return createDefaultState();
  }
  try {
    const raw =
      window.localStorage.getItem(STORAGE_KEY) ??
      window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return createDefaultState();
    return sanitizeState(JSON.parse(raw));
  } catch {
    return createDefaultState();
  }
}

export function saveState(state: UserProgressState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors
  }
}

export function sanitizeState(input: unknown): UserProgressState {
  const base = createDefaultState();
  if (!input || typeof input !== "object") return base;
  const obj = input as Record<string, unknown>;

  const decisions: Record<string, DecisionEntry> = {};
  if (obj.decisions && typeof obj.decisions === "object") {
    for (const [k, v] of Object.entries(obj.decisions as Record<string, unknown>)) {
      if (!v || typeof v !== "object") continue;
      const entry = v as Record<string, unknown>;
      const normalizedDecision =
        entry.decision === "skip" ? "reads" : entry.decision;
      if (
        (normalizedDecision === "love" || normalizedDecision === "reads") &&
        typeof entry.at === "string"
      ) {
        decisions[k] = {
          decision: normalizedDecision,
          at: entry.at,
        };
      }
    }
  }

  const theme: ThemeMode = obj.theme === "dark" ? "dark" : "light";

  return { decisions, theme };
}

export function toPersianDigits(value: number | string): string {
  const digits = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];
  return String(value).replace(/\d/g, (d) => digits[Number(d)] ?? d);
}
