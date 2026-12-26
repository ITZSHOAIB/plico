"use client";
import { useSearchContext } from "fumadocs-ui/contexts/search";
import { useTheme } from "fumadocs-ui/provider/base";
import { Moon, Search, Sun } from "lucide-react";
import Link from "next/link";
import { Logo } from "@/lib/logo";
import { REPO } from "../lib/links";
import { PauseAll } from "./pause";

export function Header() {
  const { setOpenSearch } = useSearchContext();
  const { resolvedTheme, setTheme } = useTheme();
  return (
    <header className="pl-header">
      <Link href="/" className="pl-brand">
        <Logo className="pl-logo" />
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
