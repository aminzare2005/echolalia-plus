"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { Decision, DecisionEntry, Poem, UserProgressState } from "@/types/poem";
import {
  applyDecision,
  createDefaultState,
  loadState,
  revertDecision,
  sanitizeState,
  saveState,
  setThemeMode,
} from "@/lib/storage";

interface PoetshitContextValue {
  poems: Poem[];
  loading: boolean;
  error: string | null;
  state: UserProgressState;
  hydrated: boolean;
  lovedPoems: Poem[];
  decidePoem: (poemId: number, decision: Decision) => DecisionEntry | null;
  undoDecision: (poemId: number, previousEntry: DecisionEntry | null) => void;
  unlovePoem: (poemId: number) => void;
  toggleTheme: () => void;
  importState: (rawJson: string) => boolean;
}

const PoetshitContext = createContext<PoetshitContextValue | null>(null);

export function PoetshitProvider({ children }: { children: React.ReactNode }) {
  const [poems, setPoems] = useState<Poem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [state, setState] = useState<UserProgressState>(createDefaultState);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const loaded = loadState();
    setState(loaded);
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveState(state);
    const root = document.documentElement;
    if (state.theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
  }, [state, hydrated]);

  useEffect(() => {
    let cancelled = false;
    fetch("/data/poems.json")
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<Poem[]>;
      })
      .then((data) => {
        if (!cancelled) {
          setPoems(data);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "خطا در بارگذاری اشعار");
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const lovedPoems = useMemo(() => {
    const byId = new Map(poems.map((p) => [String(p.id), p]));
    return Object.entries(state.decisions)
      .filter(([, entry]) => entry.decision === "love")
      .sort((a, b) => b[1].at.localeCompare(a[1].at))
      .map(([id]) => byId.get(id))
      .filter((p): p is Poem => Boolean(p));
  }, [poems, state.decisions]);

  const decidePoem = useCallback((poemId: number, decision: Decision) => {
    let capturedPrev: DecisionEntry | null = null;
    setState((prev) => {
      const res = applyDecision(prev, poemId, decision);
      capturedPrev = res.previousEntry;
      return res.nextState;
    });
    return capturedPrev;
  }, []);

  const undoDecision = useCallback((poemId: number, previousEntry: DecisionEntry | null) => {
    setState((prev) => revertDecision(prev, poemId, previousEntry));
  }, []);

  const unlovePoem = useCallback((poemId: number) => {
    setState((prev) => {
      const key = String(poemId);
      const existing = prev.decisions[key];
      if (!existing) return prev;
      return {
        ...prev,
        decisions: {
          ...prev.decisions,
          [key]: { ...existing, decision: "reads" },
        },
      };
    });
  }, []);

  const toggleTheme = useCallback(() => {
    setState((prev) => setThemeMode(prev, prev.theme === "dark" ? "light" : "dark"));
  }, []);

  const importState = useCallback((rawJson: string): boolean => {
    try {
      const parsed = JSON.parse(rawJson);
      setState(sanitizeState(parsed));
      return true;
    } catch {
      return false;
    }
  }, []);

  const value = useMemo<PoetshitContextValue>(
    () => ({
      poems,
      loading,
      error,
      state,
      hydrated,
      lovedPoems,
      decidePoem,
      undoDecision,
      unlovePoem,
      toggleTheme,
      importState,
    }),
    [
      poems,
      loading,
      error,
      state,
      hydrated,
      lovedPoems,
      decidePoem,
      undoDecision,
      unlovePoem,
      toggleTheme,
      importState,
    ]
  );

  return <PoetshitContext.Provider value={value}>{children}</PoetshitContext.Provider>;
}

export function usePoetshit(): PoetshitContextValue {
  const ctx = useContext(PoetshitContext);
  if (!ctx) throw new Error("usePoetshit must be used inside PoetshitProvider");
  return ctx;
}
