import { ChevronRight } from "lucide-react";
import { useId, useState } from "react";
import { Markdown } from "../../ui/Markdown";

/** Where compaction replaced the thread's earlier messages; opens to show the summary sent instead. */
export function CompactionDivider({ summary }: { summary: string }) {
  const [open, setOpen] = useState(false);
  const summaryId = useId();
  return (
    <div className="flex flex-col gap-3">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={open ? summaryId : undefined}
        onClick={() => setOpen(!open)}
        className="group flex w-full cursor-pointer items-center gap-3 border-0 bg-transparent p-0 text-caption text-faint transition-colors hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <span aria-hidden="true" className="h-px flex-1 bg-line" />
        <span className="inline-flex items-center gap-1">
          <ChevronRight
            size={12}
            aria-hidden="true"
            className="transition-transform group-aria-expanded:rotate-90"
          />
          Earlier messages summarized
        </span>
        <span aria-hidden="true" className="h-px flex-1 bg-line" />
      </button>
      {open && (
        <div
          id={summaryId}
          className="rounded-panel border border-line bg-surface px-4 py-3 text-small text-muted"
        >
          <Markdown text={summary} />
        </div>
      )}
    </div>
  );
}
