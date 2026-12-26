"use client";
import { useSearchContext } from "fumadocs-ui/contexts/search";
import { useTheme } from "fumadocs-ui/provider/base";
import { Moon, Search, Sun } from "lucide-react";
import Link from "next/link";
import { gitConfig } from "@/lib/shared";
import { PauseAll } from "./pause";

export const CREATE = "npm create plico@latest my-agent";
export const REPO = `https://github.com/${gitConfig.user}/${gitConfig.repo}`;

export function Mark() {
  return (
    <svg viewBox="0 0 104 104" aria-hidden="true" className="pl-logo">
      <rect width="104" height="104" rx="24" fill="#0f6e5c" />
      <path d="M67 11 93 37H73a6 6 0 0 1-6-6Z" fill="#62bfa8" />
      <path
        d="M31 76V30h19c11 0 18 6 18 15.500S61 61 50 61h-9v15Zm10-24h8c6 0 9-2.500 9-6.500S55 39 49 39h-8Z"
        fill="#fff"
      />
    </svg>
  );
}

export function Header() {
  const { setOpenSearch } = useSearchContext();
  const { resolvedTheme, setTheme } = useTheme();
  return (
    <header className="pl-header">
      <Link href="/" className="pl-brand">
        <Mark />
        Plico
      </Link>
      <nav aria-label="Main">
        <Link href="/docs">Docs</Link>
        <Link href="/docs/quickstart" className="pl-from-tablet">
          Quickstart
        </Link>
        <a href={REPO} className="pl-from-phone">
          GitHub
        </a>
      </nav>
      <button type="button" aria-label="Search the docs" onClick={() => setOpenSearch(true)}>
        <Search aria-hidden="true" />
      </button>
      <button
        type="button"
        aria-label="Switch between light and dark"
        onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
      >
        <Sun aria-hidden="true" className="pl-when-dark" />
        <Moon aria-hidden="true" className="pl-when-light" />
      </button>
      <PauseAll />
    </header>
  );
}
