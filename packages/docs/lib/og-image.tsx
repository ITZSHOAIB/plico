import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { Logo } from "./logo";
import { appName } from "./shared";

const size = { width: 1200, height: 630 };
const font = readFile(join(process.cwd(), "lib/host-grotesk-640.ttf"));

/** The 1200x630 social card of every docs page. The homepage has `public/media/share.png` */
export async function ogImage(title: string, description?: string): Promise<ImageResponse> {
  const long = title.length > 28;
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        width: "100%",
        height: "100%",
        padding: "56px 64px",
        color: "#ffffff",
        backgroundColor: "#0b1412",
        fontFamily: "Host Grotesk",
        letterSpacing: "-0.045em",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 18, fontSize: 42 }}>
        <Logo size={62} />
        {appName}
      </div>
      <div style={{ display: "flex", marginTop: "auto", fontSize: long ? 76 : 100, lineHeight: 1 }}>
        {title}
      </div>
      {description ? (
        <div
          style={{
            display: "flex",
            marginTop: 26,
            color: "#a3b5ae",
            fontSize: 34,
            letterSpacing: "-0.015em",
            lineHeight: 1.3,
          }}
        >
          {description}
        </div>
      ) : null}
      <div
        style={{
          display: "flex",
          marginTop: 38,
          fontSize: 28,
          color: "#7fdcc4",
          letterSpacing: "-0.02em",
        }}
      >
        plico.sohab.dev
      </div>
    </div>,
    { ...size, fonts: [{ name: "Host Grotesk", data: await font, weight: 600, style: "normal" }] },
  );
}
