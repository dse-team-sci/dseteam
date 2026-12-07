export const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "/dseteam";

export function sitePath<T extends string | null | undefined>(value: T): T;
export function sitePath(value: string | null | undefined) {
  if (!basePath || !value || !value.startsWith("/") || value.startsWith("//")) return value;
  const pathname = value.split(/[?#]/, 1)[0];
  if (pathname === basePath || pathname.startsWith(`${basePath}/`)) return value;
  return `${basePath}${value}`;
}

export function sitePagePath(path: string) {
  return sitePath(path.endsWith("/") || /\.[a-z0-9]+$/i.test(path) ? path : `${path}/`);
}
