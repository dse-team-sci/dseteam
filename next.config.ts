import type { NextConfig } from "next";

const basePath = (process.env.NEXT_PUBLIC_BASE_PATH ?? "/dseteam").replace(/\/+$/, "");
if (basePath && !/^(?:\/[A-Za-z0-9._-]+)+$/.test(basePath)) {
  throw new Error("NEXT_PUBLIC_BASE_PATH 应为 /仓库名 或空字符串");
}

const config: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  env: { NEXT_PUBLIC_BASE_PATH: basePath },
  typescript: { tsconfigPath: "tsconfig.json" },
  poweredByHeader: false,
  devIndicators: false,
};

if (basePath) config.basePath = basePath;

export default config;
