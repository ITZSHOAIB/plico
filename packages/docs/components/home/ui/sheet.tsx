import type { ReactNode } from "react";

/** One file of the agent, with what it is for in plain words */
export function Sheet({
  name,
  what,
  file,
  lit,
  children,
  ...on
}: {
  name: string;
  what?: string;
  file?: number;
  lit?: boolean;
  children: ReactNode;
  onPointerEnter?: () => void;
  onPointerLeave?: () => void;
}) {
  return (
    <article className="pl-sheet" data-file={file} data-lit={lit || undefined} {...on}>
      <header>
        <svg viewBox="0 0 20 24" aria-hidden="true">
          <path d="M2 3a2 2 0 0 1 2-2h8l6 6v14a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2Z" />
          <path d="M12 1v4a2 2 0 0 0 2 2h4" />
        </svg>
        <code>{name}</code>
        {what && <small>{what}</small>}
      </header>
      {children}
    </article>
  );
}
