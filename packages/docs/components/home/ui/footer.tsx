import Link from "next/link";
import { Logo } from "@/lib/logo";
import { REPO } from "../lib/links";

export function Footer() {
  return (
    <footer className="pl-footer">
      <p>
        <Logo className="pl-logo" />
        Plico is open source under Apache-2.0, made by <a href="https://sohab.dev">Sohab Sk</a>.
      </p>
      <nav aria-label="More">
        <Link href="/docs">Docs</Link>
        <a href={REPO}>GitHub</a>
        <a href="https://www.npmjs.com/package/@plico-ai/cli">npm</a>
        <a href={`${REPO}/milestones`}>Roadmap</a>
        <a href="/llms.txt">llms.txt</a>
      </nav>
    </footer>
  );
}
