import { ogImage } from "@/lib/og-image";

export const dynamic = "force-static";

export function GET() {
  return ogImage(
    "Build an agent from files. It asks before it acts.",
    "A TypeScript framework for AI agents.",
  );
}
