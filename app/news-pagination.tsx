"use client";

import type { ReactNode } from "react";
import { useStaticQuery } from "./use-static-query";

export function NewsPagination({ pages }: { pages: ReactNode[] }) {
  const value = useStaticQuery().get("page") ?? "";
  const page = /^\d+$/.test(value) ? Number(value) : 1;
  const index = Number.isSafeInteger(page) ? Math.max(1, Math.min(pages.length, page)) - 1 : 0;
  return pages[index];
}
