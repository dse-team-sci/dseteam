import { Lexer, type Token, type Tokens } from "marked";
import type { NewsArticle } from "./content";
import { imageSettings, type ImageSettings } from "./image-settings";
import { resolveSiteChromeImage } from "./site-chrome";

type HtmlState = { hiddenTag: string | null };
const htmlTag = /<!--[\s\S]*?(?:-->|$)|<![^>]*>|<\/?([a-z][\w:-]*)(?:\s(?:[^"'<>]|"[^"]*"|'[^']*')*)?\s*\/?>/gi;
const omittedHtml = new Set(["script", "style", "pre", "code", "table", "svg", "math", "iframe", "object", "template", "noscript", "h1", "h2", "h3", "h4", "h5", "h6"]);
const blockHtml = new Set(["p", "div", "br", "hr", "li", "ul", "ol", "blockquote", "section", "article"]);

function htmlText(source: string, state: HtmlState) {
  let text = "";
  let cursor = 0;
  for (const match of source.matchAll(htmlTag)) {
    const position = match.index ?? 0;
    if (!state.hiddenTag) text += source.slice(cursor, position);
    const name = match[1]?.toLowerCase();
    const closing = match[0].startsWith("</");
    if (state.hiddenTag) {
      if (closing && name === state.hiddenTag) state.hiddenTag = null;
    } else if (name && omittedHtml.has(name) && !closing && !match[0].endsWith("/>")) {
      state.hiddenTag = name;
    } else if (name && blockHtml.has(name)) text += " ";
    cursor = position + match[0].length;
  }
  if (!state.hiddenTag) text += source.slice(cursor);
  return text;
}

function decodeEntities(source: string) {
  const named: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
  return source.replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (entity, code: string) => {
    if (!code.startsWith("#")) return named[code.toLowerCase()] ?? entity;
    const point = code[1].toLowerCase() === "x" ? Number.parseInt(code.slice(2), 16) : Number.parseInt(code.slice(1), 10);
    return point > 0 && point <= 0x10ffff && !(point >= 0xd800 && point <= 0xdfff) ? String.fromCodePoint(point) : entity;
  });
}

function withoutMath(source: string) {
  return source.replace(/(?<!\\)\$\$[\s\S]*?(?<!\\)\$\$|(?<!\\)\$[^\n$]+?(?<!\\)\$|\\\[[\s\S]*?\\\]|\\\([^\n]*?\\\)/g, " ");
}

function readableText(tokens: Token[], state: HtmlState): string {
  return tokens.map((token) => {
    if (token.type === "html") return htmlText((token as Tokens.HTML).text, state);
    if (state.hiddenTag) return "";
    switch (token.type) {
      case "paragraph":
      case "blockquote":
        return readableText((token as Tokens.Paragraph | Tokens.Blockquote).tokens, state) + " ";
      case "list":
        return (token as Tokens.List).items.map((item) => readableText(item.tokens, state) + " ").join("");
      case "strong":
      case "em":
      case "del":
      case "link":
        return readableText((token as Tokens.Strong | Tokens.Em | Tokens.Del | Tokens.Link).tokens, state);
      case "text": {
        const text = token as Tokens.Text;
        return text.tokens ? readableText(text.tokens, state) : text.text;
      }
      case "escape": return (token as Tokens.Escape).text;
      case "space":
      case "br": return " ";
      default: return "";
    }
  }).join("");
}

/** 列表文字始终从正文生成，跳过图片、公式及其他非叙述内容。 */
export function newsArticleExcerpt(article: Pick<NewsArticle, "body">, limit = 220): string {
  const source = withoutMath(article.body || "");
  const text = htmlText(decodeEntities(readableText(Lexer.lex(source, { gfm: true, breaks: true }), { hiddenTag: null })), { hiddenTag: null })
    .replace(/https?:\/\/[^\s<>]+/gi, " ").replace(/\/api\/(?:media|news-file)\/[^\s<>]+/gi, " ")
    .replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/gu, " ").trim();
  const maximum = Number.isFinite(limit) ? Math.max(0, Math.floor(limit)) : 220;
  if (!maximum) return "";
  const characters = Array.from(text);
  return characters.length > maximum ? characters.slice(0, maximum - 1).join("") + "…" : text;
}

function firstMarkdownImage(tokens: Token[], state: HtmlState): string | null {
  for (const token of tokens) {
    if (token.type === "html") { htmlText((token as Tokens.HTML).text, state); continue; }
    if (state.hiddenTag || token.type === "code" || token.type === "codespan") continue;
    if (token.type === "image") {
      const source = resolveSiteChromeImage((token as Tokens.Image).href);
      if (source) return source;
    }
    let children: Token[] = [];
    if (token.type === "list") children = (token as Tokens.List).items.flatMap((item) => item.tokens);
    else if (token.type === "table") {
      const table = token as Tokens.Table;
      children = [table.header, ...table.rows].flatMap((row) => row.flatMap((cell) => cell.tokens));
    } else if ("tokens" in token && Array.isArray(token.tokens)) children = token.tokens;
    const source = firstMarkdownImage(children, state);
    if (source) return source;
  }
  return null;
}

export function newsArticlePreviewImage(article: NewsArticle): { src: string; field: string; settings?: ImageSettings } | null {
  const thumbnail = resolveSiteChromeImage(article.thumbnail || "");
  if (thumbnail) return { src: thumbnail, field: "thumbnail", ...(imageSettings(article, "thumbnail") ? { settings: imageSettings(article, "thumbnail") } : {}) };
  for (const [index, image] of (article.images || []).entries()) {
    const source = resolveSiteChromeImage(image.image || "");
    if (source) return { src: source, field: `images.${index}.image`, ...(imageSettings(image) ? { settings: imageSettings(image) } : {}) };
  }
  const source = firstMarkdownImage(Lexer.lex(article.body || "", { gfm: true, breaks: true }), { hiddenTag: null });
  return source ? { src: source, field: "body" } : null;
}
