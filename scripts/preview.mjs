import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { createServer } from "node:http";
import path from "node:path";
import { pipeline } from "node:stream/promises";

const out = path.resolve(import.meta.dirname, "../out");
const basePath = (process.env.NEXT_PUBLIC_BASE_PATH ?? "/dseteam").replace(/\/+$/, "");
const host = process.env.HOST || "127.0.0.1";
const port = Number(process.env.PORT || 4173);
const mimeTypes = {
  ".htm": "text/html; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".ico": "image/x-icon",
  ".pdf": "application/pdf",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
};

async function fileInfo(name) {
  try {
    return await stat(name);
  } catch (error) {
    if (error.code === "ENOENT" || error.code === "ENOTDIR") return null;
    throw error;
  }
}

async function sendFile(request, response, file, info, status) {
  const contentType = mimeTypes[path.extname(file).toLowerCase()] ?? "application/octet-stream";
  response.writeHead(status, {
    "Content-Type": contentType,
    "Content-Length": info.size,
  });
  if (request.method === "HEAD") response.end();
  else await pipeline(createReadStream(file), response);
}

async function notFound(request, response) {
  for (const filename of ["404.html", "404/index.html"]) {
    const page = path.join(out, filename);
    const info = await fileInfo(page);
    if (info?.isFile()) return sendFile(request, response, page, info, 404);
  }
  response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
  response.end(request.method === "HEAD" ? undefined : "未找到页面");
}

function redirect(response, location) {
  response.writeHead(308, { Location: location });
  response.end();
}

async function handle(request, response) {
  if (!["GET", "HEAD"].includes(request.method)) {
    response.writeHead(405, { Allow: "GET, HEAD" });
    response.end();
    return;
  }

  let url;
  let pathname;
  try {
    url = new URL(request.url, "http://localhost");
    pathname = decodeURIComponent(url.pathname);
  } catch {
    response.writeHead(400).end();
    return;
  }
  if (pathname === basePath && basePath) return redirect(response, basePath + "/" + url.search);
  if (!pathname.startsWith(basePath + "/") || /[\0\\]/.test(pathname)) {
    return notFound(request, response);
  }

  const relative = pathname.slice(basePath.length + 1);
  let file = path.resolve(out, relative);
  if (file !== out && !file.startsWith(out + path.sep)) return notFound(request, response);
  let info = await fileInfo(file);
  if (info?.isDirectory()) {
    file = path.join(file, "index.html");
    info = await fileInfo(file);
    if (info?.isFile() && !url.pathname.endsWith("/")) {
      return redirect(response, url.pathname + "/" + url.search);
    }
  }
  if (!info?.isFile()) return notFound(request, response);
  return sendFile(request, response, file, info, 200);
}

if (!(await fileInfo(path.join(out, "index.html")))?.isFile()) {
  throw new Error("请先运行 npm run build 生成 out/");
}

const server = createServer((request, response) => {
  handle(request, response).catch(error => {
    if (response.destroyed) return;
    if (response.headersSent) response.destroy(error);
    else {
      console.error(error);
      response.writeHead(500).end();
    }
  });
});
server.listen(port, host, () => {
  const address = host.includes(":") ? "[" + host + "]" : host;
  console.log(`预览地址 http://${address}:${server.address().port}${basePath}/`);
});
