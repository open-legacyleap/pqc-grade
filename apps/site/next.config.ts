import type { NextConfig } from "next";

import { SITE_BASE_PATH } from "./lib/base-path";

// Static export (design D3): the artifact is a directory of HTML and assets
// with no Node process behind it. trailingSlash makes Next emit
// .../index.html plus matching trailing-slash links, the shape a static host
// serves natively. basePath/assetPrefix come from the single deployment value
// in lib/base-path.ts.
const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  basePath: SITE_BASE_PATH,
  assetPrefix: SITE_BASE_PATH || undefined,
};

export default nextConfig;
