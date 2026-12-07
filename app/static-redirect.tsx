import { sitePath } from "./site-path";

export function StaticRedirect({ path, label }: { path: string; label: string }) {
  const url = sitePath(path);
  return <main className="container">
    <meta httpEquiv="refresh" content={`0;url=${url}`} />
    <p><a href={url}>{label}</a></p>
  </main>;
}
