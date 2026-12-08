import { notFound } from "next/navigation";
import { getSiteContent } from "../../../content";
import { findNewsRedirect, newsRedirects } from "../../../news-routes";
import { redirectPageMetadata } from "../../../public-page-metadata";
import { StaticRedirect } from "../../../static-redirect";

// 旧站地址 /info/1011/<编号>.htm 保留为跳转页，分享出去的链接仍打开同一篇新闻。
type Params = { params: Promise<{ category: string; articleFile: string }> };

export function generateStaticParams() {
  return newsRedirects(getSiteContent()).flatMap(({ from }) => {
    const parts = /^\/info\/(\d+)\/(\d+\.htm)$/.exec(from);
    return parts ? [{ category: parts[1], articleFile: parts[2] }] : [];
  });
}

export default async function LegacyNewsPage({ params }: Params) {
  const { category, articleFile } = await params;
  const redirect = findNewsRedirect(getSiteContent(), `/info/${category}/${articleFile}`);
  if (!redirect) notFound();
  return <StaticRedirect path={redirect.to} label={redirect.title} />;
}

export async function generateMetadata({ params }: Params) {
  const { category, articleFile } = await params;
  const content = getSiteContent();
  const redirect = findNewsRedirect(content, `/info/${category}/${articleFile}`);
  return redirect ? redirectPageMetadata(content, redirect.to, redirect.title) : { robots: { index: false, follow: false } };
}
