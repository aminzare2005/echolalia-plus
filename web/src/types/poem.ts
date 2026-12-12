export interface Poem {
  id: number;
  title: string;
  poet: string;
  url: string;
  md: string;
  lines: number;
}

export type Decision = "love" | "reads";

export interface DecisionEntry {
  decision: Decision;
  at: string; // ISO timestamp
}

export type ThemeMode = "light" | "dark";

export interface UserProgressState {
  decisions: Record<string, DecisionEntry>;
  theme: ThemeMode;
}
