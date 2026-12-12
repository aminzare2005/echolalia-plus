"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import { ChevronDown, Download, ExternalLink, HeartOff, Upload } from "lucide-react";
import { PoemMarkdown } from "@/components/PoemMarkdown";
import { usePoetshit } from "@/components/PoetshitProvider";
import { trackVirtualPageView } from "@/lib/analytics";
import { toPersianDigits } from "@/lib/storage";

export default function LovedPage() {
  const { state, lovedPoems, loading, hydrated, unlovePoem, importState } = usePoetshit();
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [importFeedback, setImportFeedback] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleExport = () => {
    trackVirtualPageView("export-clicked");
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `echolalia-plus-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    trackVirtualPageView("import-clicked");
    const reader = new FileReader();
    reader.onload = () => {
      const ok = importState(String(reader.result ?? ""));
      setImportFeedback(ok ? "بکاپ بازیابی شد." : "فایل معتبر نیست.");
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  if (loading || !hydrated) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center text-sm text-[var(--text-muted)]">
        در حال بارگذاری…
      </div>
    );
  }

  return (
    <main className="mx-auto max-w-2xl px-4 py-8 sm:px-6 sm:py-12">
      <div className="mb-6 flex items-baseline justify-between">
        <h1 className="text-lg font-semibold">پسندیده‌ها</h1>
        <span className="text-xs text-[var(--text-muted)]">
          {toPersianDigits(lovedPoems.length)} شعر
        </span>
      </div>

      {lovedPoems.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] px-6 py-14 text-center">
          <p className="text-sm text-[var(--text-muted)]">هنوز شعری را نپسندیده‌اید.</p>
          <Link
            href="/"
            className="mt-4 inline-block rounded-lg border border-[var(--border-hairline)] px-4 py-2 text-xs text-[var(--text-ink)] transition hover:bg-[var(--bg-subtle)]"
          >
            رفتن به صفحه مطالعه
          </Link>
        </div>
      ) : (
        <ul className="space-y-3">
          {lovedPoems.map((poem) => {
            const isOpen = expandedId === poem.id;
            return (
              <li
                key={poem.id}
                className="overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)]"
              >
                <button
                  type="button"
                  onClick={() => setExpandedId(isOpen ? null : poem.id)}
                  className="flex w-full items-center justify-between px-5 py-4 text-start transition hover:bg-[var(--bg-subtle)]/50"
                >
                  <div>
                    <div className="font-medium">{poem.title}</div>
                    {poem.poet && (
                      <div className="mt-0.5 text-xs text-[var(--text-muted)]">{poem.poet}</div>
                    )}
                  </div>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-[var(--text-muted)] transition-transform ${
                      isOpen ? "rotate-180" : ""
                    }`}
                    strokeWidth={1.5}
                  />
                </button>

                {isOpen && (
                  <div className="border-t border-[var(--border-hairline)] px-5 py-6">
                    <PoemMarkdown
                      content={poem.md}
                      className="text-[15.5px] leading-[2]"
                    />
                    <div className="mt-6 flex items-center justify-between border-t border-[var(--border-hairline)] pt-4 text-xs text-[var(--text-muted)]">
                      <button
                        type="button"
                        onClick={() => unlovePoem(poem.id)}
                        className="inline-flex items-center gap-1.5 text-[var(--text-muted)] transition hover:text-[var(--accent-love)]"
                      >
                        <HeartOff className="h-3.5 w-3.5" strokeWidth={1.5} />
                        <span>حذف از پسندیده‌ها</span>
                      </button>
                      <a
                        href={poem.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 transition hover:text-[var(--text-ink)]"
                      >
                        <span>منبع در اکولالیا</span>
                        <ExternalLink className="h-3 w-3" strokeWidth={1.5} />
                      </a>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <div className="mt-6 border-t border-[var(--border-hairline)] pt-5">
        <div className="flex items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 py-2.5 text-xs text-[var(--text-ink)] transition hover:bg-[var(--bg-subtle)]"
          >
            <Download className="h-3.5 w-3.5" strokeWidth={1.5} />
            خروجی بکاپ
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 py-2.5 text-xs text-[var(--text-ink)] transition hover:bg-[var(--bg-subtle)]"
          >
            <Upload className="h-3.5 w-3.5" strokeWidth={1.5} />
            بازیابی بکاپ
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleImportFile}
            className="hidden"
          />
        </div>
        {importFeedback && (
          <p className="mt-2.5 text-center text-xs text-[var(--text-muted)]">{importFeedback}</p>
        )}
      </div>
    </main>
  );
}
