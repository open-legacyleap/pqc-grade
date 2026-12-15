import { ImageResponse } from "next/og";

import { OG_ALT, OG_SIZE, renderOgCard } from "@/lib/og-card";

export const dynamic = "force-static";
export const alt = OG_ALT;
export const size = OG_SIZE;
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(renderOgCard(), OG_SIZE);
}
