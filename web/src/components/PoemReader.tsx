"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ExternalLink, Heart, RotateCcw } from "lucide-react";
import { PoemMarkdown } from "@/components/PoemMarkdown";
import { usePoetshit } from "@/components/PoetshitProvider";
import { trackVirtualPageView } from "@/lib/analytics";
import { pickNextPoem, toPersianDigits } from "@/lib/storage";
import type { Decision, DecisionEntry, Poem } from "@/types/poem";

interface LastAction {
  poem: Poem;
  previousEntry: DecisionEntry | null;
}

export function PoemReader() {
  const { poems, loading, error, state, hydrated, decidePoem, undoDecision } =
    usePoetshit();

  const [currentPoem, setCurrentPoem] = useState<Poem | null>(null);
  const [lastAction, setLastAction] = useState<LastAction | null>(null);
  const recentIdsRef = useRef<number[]>([]);

  useEffect(() => {
    if (!hydrated || poems.length === 0 || currentPoem) return;
    setCurrentPoem(pickNextPoem(poems, state.decisions));
  }, [hydrated, poems, state.decisions, currentPoem]);

  const handleAction = useCallback(
    (decision: Decision) => {
      if (!currentPoem) return;
      trackVirtualPageView(decision === "love" ? "love-clicked" : "skip-clicked");
      const previousEntry = decidePoem(currentPoem.id, decision);
      setLastAction({ poem: currentPoem, previousEntry });

      const nextRecent = [...recentIdsRef.current, currentPoem.id].slice(-25);
      recentIdsRef.current = nextRecent;

      const nextDecisions = {
        ...state.decisions,
        [String(currentPoem.id)]: { decision, at: new Date().toISOString() },
      };
      setCurrentPoem(pickNextPoem(poems, nextDecisions, new Set(nextRecent)));
    },
    [currentPoem, decidePoem, poems, state.decisions]
  );

  const handleUndo = useCallback(() => {
    if (!lastAction) return;
    undoDecision(lastAction.poem.id, lastAction.previousEntry);
    setCurrentPoem(lastAction.poem);
    setLastAction(null);
  }, [lastAction, undoDecision]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey
      ) {
        return;
      }
      if (
        e.code === "KeyL" ||
        e.key === "l" ||
        e.key === "L" ||
        e.key === "م" ||
        e.key === "ArrowRight"
      ) {
        e.preventDefault();
        handleAction("love");
      } else if (
        e.code === "KeyS" ||
        e.key === "s" ||
        e.key === "S" ||
        e.key === "س" ||
        e.key === "ArrowLeft"
      ) {
        e.preventDefault();
        handleAction("reads");
      } else if (
        (e.code === "KeyZ" || e.key === "z" || e.key === "Z" || e.key === "ظ") &&
        lastAction
      ) {
        e.preventDefault();
        handleUndo();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleAction, handleUndo, lastAction]);

  if (loading || !hydrated) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center text-sm text-[var(--text-muted)]">
        در حال آماده‌سازی اکولالیا پلاس…
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center text-sm text-[var(--accent-love)]">
        خطا در دریافت اشعار: {error}
      </div>
    );
  }

  if (!currentPoem) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center text-sm text-[var(--text-muted)]">
        شعری برای نمایش یافت نشد.
      </div>
    );
  }

  return (
    <main className="mx-auto max-w-2xl px-4 py-8 sm:px-6 sm:py-12">
      <article className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] px-6 py-8 shadow-[0_1px_2px_rgba(0,0,0,0.03)] sm:px-10 sm:py-11">
        <header className="mb-7 border-b border-[var(--border-hairline)] pb-5">
          {currentPoem.poet && (
            <p className="mb-1.5 text-xs font-medium text-[var(--text-muted)]">
              {currentPoem.poet}
            </p>
          )}
          <h1 className="text-xl font-semibold leading-snug sm:text-2xl">
            {currentPoem.title}
          </h1>
        </header>

        <PoemMarkdown
          content={currentPoem.md}
          className="text-[16px] leading-[2.05] sm:text-[17px]"
        />

        <footer className="mt-8 flex items-center justify-between border-t border-[var(--border-hairline)] pt-4 text-xs text-[var(--text-muted)]">
          <span>{toPersianDigits(currentPoem.lines)} سطر</span>
          <a
            href={currentPoem.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 transition hover:text-[var(--text-ink)]"
          >
            <span>منبع در اکولالیا</span>
            <ExternalLink className="h-3 w-3" strokeWidth={1.5} />
          </a>
        </footer>
      </article>

      <div className="mt-6 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => handleAction("reads")}
          className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] px-5 py-3.5 text-sm font-medium text-[var(--text-muted)] transition hover:bg-[var(--bg-subtle)] hover:text-[var(--text-ink)] active:scale-[0.99]"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
          <span>بعدی</span>
        </button>

        <button
          type="button"
          onClick={() => handleAction("love")}
          className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-[var(--accent-love)]/30 bg-[var(--accent-love-soft)] px-5 py-3.5 text-sm font-medium text-[var(--accent-love)] transition hover:border-[var(--accent-love)]/60 active:scale-[0.99]"
        >
          <Heart className="h-4 w-4" strokeWidth={1.75} />
          <span>پسندیدم</span>
        </button>
      </div>

      <div
        className={`mt-4 items-center justify-between text-[11px] text-[var(--text-muted)] ${
          lastAction ? "flex" : "hidden sm:flex"
        }`}
      >
        <span className="hidden sm:inline">میانبرها: L پسندیدن · S بعدی</span>
        {lastAction && (
          <button
            type="button"
            onClick={handleUndo}
            className="inline-flex items-center gap-1 text-[var(--text-ink)] transition hover:opacity-75"
          >
            <RotateCcw className="h-3 w-3" strokeWidth={1.5} />
            <span>بازگشت به شعر قبلی</span>
          </button>
        )}
      </div>
    </main>
  );
}
