"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Moon, Sun } from "lucide-react";
import { usePoetshit } from "@/components/PoetshitProvider";
import { toPersianDigits } from "@/lib/storage";

export function Header() {
  const pathname = usePathname();
  const { state, hydrated, lovedPoems, toggleTheme } = usePoetshit();

  return (
    <header className="border-b border-[var(--border-hairline)] bg-[var(--bg-paper)]/90 backdrop-blur-sm">
      <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3.5 sm:px-6">
        <div className="flex items-center gap-5">
          <Link
            href="/"
            className="flex items-center gap-2 text-base font-semibold tracking-tight"
          >
            <Image
              src="/images/echolalia-logo.png"
              alt="اکولالیا پلاس"
              width={26}
              height={26}
              className="h-6 w-6 rounded-md border border-[var(--border-hairline)] object-cover"
            />
            <span>اکولالیا پلاس</span>
          </Link>
          <nav className="flex items-center gap-1 text-sm">
            <Link
              href="/loved"
              className={`rounded-lg px-2.5 py-1 transition ${
                pathname === "/loved"
                  ? "bg-[var(--bg-subtle)] font-medium text-[var(--text-ink)]"
                  : "text-[var(--text-muted)] hover:text-[var(--text-ink)]"
              }`}
            >
              پسندیده‌ها
              {hydrated && lovedPoems.length > 0 && (
                <span className="ms-1.5 text-xs text-[var(--text-muted)]">
                  ({toPersianDigits(lovedPoems.length)})
                </span>
              )}
            </Link>
            <Link
              href="/about"
              className={`rounded-lg px-2.5 py-1 transition ${
                pathname === "/about"
                  ? "bg-[var(--bg-subtle)] font-medium text-[var(--text-ink)]"
                  : "text-[var(--text-muted)] hover:text-[var(--text-ink)]"
              }`}
            >
              درباره
            </Link>
          </nav>
        </div>

        <button
          type="button"
          onClick={toggleTheme}
          className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-card)] p-2 text-[var(--text-muted)] transition hover:bg-[var(--bg-subtle)] hover:text-[var(--text-ink)]"
          aria-label="تغییر تم"
          title="تغییر تم"
        >
          {hydrated && state.theme === "dark" ? (
            <Sun className="h-3.5 w-3.5" strokeWidth={1.5} />
          ) : (
            <Moon className="h-3.5 w-3.5" strokeWidth={1.5} />
          )}
        </button>
      </div>
    </header>
  );
}
