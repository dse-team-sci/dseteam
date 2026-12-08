import { sitePagePath } from "./site-path";

/**
 * GitHub Pages 不能返回 301，旧地址生成立即跳转页：meta refresh 0 秒（搜索引擎按永久跳转处理）、
 * 保留 #锚点的脚本跳转，以及 canonical 指向新地址（由页面 metadata 提供）。
 */
export function StaticRedirect({ path, label }: { path: string; label: string }) {
  const url = sitePagePath(path);
  return <main className="container">
    <meta httpEquiv="refresh" content={`0;url=${url}`} />
    <script dangerouslySetInnerHTML={{ __html: `location.replace(${JSON.stringify(url)}+location.hash)` }} />
    <p>本页已迁移到新地址：<a href={url}>{label}</a></p>
  </main>;
}
