import { notFound } from "next/navigation";
import { getSiteContent } from "../../../content";
import { findNewsRedirect, newsRedirects } from "../../../news-routes";
import { redirectPageMetadata } from "../../../public-page-metadata";
import { StaticRedirect } from "../../../static-redirect";

// 动态站时期的 /archive/<栏目>/<稿件标识> 地址，直接跳到 /news/<slug>，不经过 .htm 中转。
type Params = { params: Promise<{ slug: string; articleId: string }> };

function legacyPath(slug: string, articleId: string) {
  return `/archive/${encodeURIComponent(slug)}/${encodeURIComponent(articleId)}`;
}

export function generateStaticParams() {
  return newsRedirects(getSiteContent()).flatMap(({ from }) => {
    const parts = /^\/archive\/([^/]+)\/([^/]+)$/.exec(from);
    return parts ? [{ slug: decodeURIComponent(parts[1]), articleId: decodeURIComponent(parts[2]) }] : [];
  });
}

export default async function LegacyArchiveNewsPage({ params }: Params) {
  const { slug, articleId } = await params;
  const redirect = findNewsRedirect(getSiteContent(), legacyPath(slug, articleId));
  if (!redirect) notFound();
  return <StaticRedirect path={redirect.to} label={redirect.title} />;
}

export async function generateMetadata({ params }: Params) {
  const { slug, articleId } = await params;
  const content = getSiteContent();
  const redirect = findNewsRedirect(content, legacyPath(slug, articleId));
  return redirect ? redirectPageMetadata(content, redirect.to, redirect.title) : { robots: { index: false, follow: false } };
}
