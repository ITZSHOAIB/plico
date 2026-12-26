import { ImageResponse } from "next/og";
import { Logo } from "@/lib/logo";

export const dynamic = "force-static";

export function GET() {
  return new ImageResponse(<Logo size={180} square />, { width: 180, height: 180 });
}
