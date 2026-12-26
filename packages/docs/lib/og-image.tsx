import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { Logo } from "./logo";
import { appName } from "./shared";

const size = { width: 1200, height: 630 };
const font = readFile(join(process.cwd(), "lib/archivo-700.ttf"));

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
        color: "#effaf8",
        backgroundColor: "#020406",
        backgroundImage:
          "radial-gradient(circle at 100% 0%, rgba(255,83,19,0.34), rgba(255,83,19,0) 42%), radial-gradient(circle at 0% 100%, rgba(125,255,224,0.16), rgba(125,255,224,0) 50%)",
        fontFamily: "Archivo",
        letterSpacing: "-0.03em",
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
            color: "#a7b8b7",
            fontSize: 34,
            letterSpacing: "-0.015em",
            lineHeight: 1.3,
          }}
        >
          {description}
        </div>
      ) : null}
      <div style={{ display: "flex", marginTop: 38, fontSize: 28, color: "#7dffe0" }}>
        plico.sohab.dev
      </div>
    </div>,
    { ...size, fonts: [{ name: "Archivo", data: await font, weight: 700, style: "normal" }] },
  );
}
