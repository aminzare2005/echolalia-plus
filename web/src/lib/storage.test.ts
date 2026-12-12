import test from "node:test";
import assert from "node:assert/strict";
import {
  applyDecision,
  createDefaultState,
  pickNextPoem,
  revertDecision,
  sanitizeState,
} from "./storage.ts";
import type { Poem } from "../types/poem.ts";

test("applyDecision and revertDecision update decisions cleanly", () => {
  const state0 = createDefaultState();
  const now = new Date("2026-12-12T10:00:00Z");
  const { nextState: state1, previousEntry } = applyDecision(state0, 42, "love", now);
  assert.equal(state1.decisions["42"].decision, "love");
  assert.equal(state1.decisions["42"].at, "2026-12-12T10:00:00.000Z");

  const state2 = revertDecision(state1, 42, previousEntry);
  assert.equal(state2.decisions["42"], undefined);
});

test("pickNextPoem prefers unread poems", () => {
  const poems: Poem[] = [
    { id: 1, title: "A", poet: "P", url: "u", md: "m", lines: 1 },
    { id: 2, title: "B", poet: "P", url: "u", md: "m", lines: 1 },
  ];
  const next = pickNextPoem(
    poems,
    { "1": { decision: "reads", at: "2026-12-12T00:00:00Z" } },
    new Set(),
    () => 0
  );
  assert.equal(next?.id, 2);
});

test("sanitizeState handles invalid backup payloads gracefully", () => {
  const clean = sanitizeState({
    theme: "dark",
    decisions: {
      bad: null,
      "10": { decision: "skip", at: "2026-12-12T00:00:00Z" },
    },
  });
  assert.equal(clean.theme, "dark");
  assert.deepEqual(clean.decisions, {
    "10": { decision: "reads", at: "2026-12-12T00:00:00Z" },
  });
});
