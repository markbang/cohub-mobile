import { resolveMessageLink, type ResolvedMessageLink } from "./message-links";

const SCHEME = /^[a-z][a-z\d+.-]*:/i;
const IMAGE_EXTENSIONS = new Set(["png", "jpg", "jpeg", "gif", "webp", "bmp", "avif", "heic", "heif"]);
const ESCAPED_PUNCTUATION = /\\([!-/:-@[-`{-~])/g;
// A fence may sit inside list items and block quotes, so container markers may precede it.
const FENCE = /^(?:[ \t>]|[-*+][ \t]|\d{1,9}[.)][ \t])*(`{3,}|~{3,})(.*)$/;
const LIST_ITEM = /^ *(?:[-*+]|\d{1,9}[.)])(?: +|$)/;
const HEADING = /^ {0,3}#{1,6}(?:[ \t]|$)/;
const FRONTMATTER_OPEN = /^---[ \t]*(?:\r?\n|$)/;
const FRONTMATTER_CLOSE = /^(?:---|\.\.\.)[ \t]*$/;
const FRONTMATTER_KEY_VALUE = /^([A-Za-z0-9_.-]+):(?:\s*(.*))?$/;
const FRONTMATTER_ARRAY_ITEM = /^\s*-\s+(.*)$/;
const REFERENCE_DEF = /^( {0,3}\[([^\]]+)\]:[ \t]*)(<[^>\r\n]*>|[^\s]+)(.*)$/;
const HTML_IMG_TAG = /<img\b([^>]*?)\/?>/gi;
const HTML_ANCHOR_IMG = /<a\b([^>]*?)>\s*(<img\b[^>]*?\/?>)\s*<\/a>/gi;
const HTML_ATTR = /\b([a-zA-Z_:][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g;
const HTML_OPEN_ALIGN = /<(?:p|div|figure)\b[^>]*\balign\s*=\s*(?:"(left|center|right)"|'(left|center|right)'|(left|center|right))/i;
const HTML_CENTER_TAG = /<center\b/i;
const HTML_WRAPPER_TAG = /^\s*<\/?(?:p|div|center|figure|picture|source|figcaption)\b[^>]*>\s*$/i;
const HTML_IMG_WRAPPER_LINE = /^\s*(?:<(?:p|div|center|figure|picture)\b[^>]*>\s*)+((?:(?:<a\b[^>]*>\s*)?<img\b[^>]*?\/?>(?:\s*<\/a>)?\s*)+)(?:<\/(?:p|div|center|figure|picture)>\s*)+\s*$/i;
const STANDALONE_REF_IMAGE = /^!\[([^\]]*)\](?:\[([^\]]*)\])?$/;
const SVG_TAG = /<svg\b([^>]*)>/i;
const SVG_BADGE_HOSTS = new Set(["img.shields.io", "badgen.net", "flat.badgen.net", "badge.fury.io"]);

export type MarkdownFrontmatterEntry = {
  key: string;
  value: string;
};

export type ParsedMarkdownFrontmatter = {
  raw: string;
  body: string;
  entries: MarkdownFrontmatterEntry[];
};

export type DocumentImageAlign = "left" | "center" | "right";

export type DocumentImageItem = {
  uri: string;
  alt: string;
  linkUrl?: string;
  width?: number;
  height?: number;
  widthPercent?: number;
  isSvg?: boolean;
};

export type MarkdownDocumentSegment =
  | { kind: "markdown"; markdown: string }
  | { kind: "image-group"; align?: DocumentImageAlign; items: DocumentImageItem[] };

function unquoteScalar(value: string) {
  const trimmed = value.trim();
  if (trimmed.length < 2) return trimmed;
  const first = trimmed[0];
  const last = trimmed[trimmed.length - 1];
  if ((first === "\"" && last === "\"") || (first === "'" && last === "'")) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

function formatInlineArray(value: string) {
  const trimmed = value.trim();
  if (!trimmed.startsWith("[") || !trimmed.endsWith("]")) return null;
  return trimmed
    .slice(1, -1)
    .split(",")
    .map((item) => unquoteScalar(item))
    .filter(Boolean)
    .join(", ");
}

function parseFrontmatterEntries(raw: string): MarkdownFrontmatterEntry[] {
  const lines = raw.split(/\r?\n/);
  const entries: MarkdownFrontmatterEntry[] = [];
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i] ?? "";
    if (!line.trim() || line.trimStart().startsWith("#")) continue;
    const match = FRONTMATTER_KEY_VALUE.exec(line);
    if (!match) continue;
    const key = match[1]!;
    const rawValue = match[2] ?? "";
    const inlineArray = formatInlineArray(rawValue);
    if (inlineArray !== null) {
      entries.push({ key, value: inlineArray || "—" });
      continue;
    }
    const scalar = unquoteScalar(rawValue);
    if (scalar) {
      entries.push({ key, value: scalar });
      continue;
    }
    const items: string[] = [];
    let cursor = i + 1;
    while (cursor < lines.length) {
      const itemMatch = FRONTMATTER_ARRAY_ITEM.exec(lines[cursor] ?? "");
      if (!itemMatch) break;
      items.push(unquoteScalar(itemMatch[1] ?? ""));
      cursor += 1;
    }
    if (items.length > 0) {
      entries.push({ key, value: items.filter(Boolean).join(", ") });
      i = cursor - 1;
    } else {
      entries.push({ key, value: "—" });
    }
  }
  return entries;
}

/** Extracts standard YAML frontmatter (`--- ... ---`) at the start of a Markdown document. */
export function parseMarkdownFrontmatter(source: string): ParsedMarkdownFrontmatter | null {
  if (!FRONTMATTER_OPEN.test(source)) return null;
  const lines = source.match(/.*(?:\r?\n|$)/g)?.filter((line) => line.length > 0) ?? [];
  if (lines.length < 2 || lines[0]!.replace(/\r?\n$/, "").trim() !== "---") return null;

  let closingIndex = -1;
  for (let i = 1; i < lines.length; i += 1) {
    if (FRONTMATTER_CLOSE.test(lines[i]!.replace(/\r?\n$/, ""))) {
      closingIndex = i;
      break;
    }
  }
  if (closingIndex === -1) return null;

  const raw = lines.slice(1, closingIndex).join("").replace(/\r?\n$/, "");
  const body = lines.slice(closingIndex + 1).join("").trimStart();
  return { raw, body, entries: parseFrontmatterEntries(raw) };
}

function stripQueryAndHash(value: string) {
  const q = value.indexOf("?");
  const h = value.indexOf("#");
  const cut = q >= 0 && h >= 0 ? Math.min(q, h) : Math.max(q, h);
  return cut >= 0 ? value.slice(0, cut) : value;
}

function safeDecodeUri(value: string) {
  try {
    return decodeURI(value);
  } catch {
    return value;
  }
}

function hasControlOrBackslash(value: string) {
  for (const char of value) {
    const code = char.charCodeAt(0);
    if (char === "\\" || code <= 0x1f || code === 0x7f) return true;
  }
  return false;
}

function normalizeRelativeSegments(path: string): string | null {
  if (!path || hasControlOrBackslash(path)) return null;
  const parts: string[] = [];
  for (const segment of path.split("/")) {
    if (!segment || segment === ".") continue;
    if (segment === "..") {
      if (!parts.pop()) return null;
      continue;
    }
    parts.push(segment);
  }
  return parts.length ? parts.join("/") : null;
}

function dirnameOf(path: string | null | undefined): string {
  if (!path) return "";
  const normalized = normalizeRelativeSegments(path.replace(/^\/?workspace\/+/, ""));
  if (!normalized || !normalized.includes("/")) return "";
  return normalized.slice(0, normalized.lastIndexOf("/"));
}

function stripLineSuffix(value: string) {
  const match = /:(\d+)(?::(\d+))?$/.exec(value);
  if (!match) return value;
  const prefix = value.slice(0, match.index);
  // Only a path-like prefix (has directory or extension) can carry `:line(:col)`.
  if (!prefix.includes("/") && !prefix.includes(".")) return value;
  return prefix;
}

/**
 * Resolves a local path inside a Markdown document (relative to `basePath` or under `/workspace/`),
 * stripping query/hash and optional `:line(:col)` suffix. Rejects URLs, anchors, and traversal.
 */
export function resolveDocumentWorkspacePath(url: string, basePath?: string | null): string | null {
  const raw = url.trim();
  if (!raw || raw.startsWith("#") || raw.startsWith("//")) return null;
  const withoutQuery = stripQueryAndHash(raw).trim();
  if (!withoutQuery) return null;
  const decoded = safeDecodeUri(withoutQuery).trim();
  if (!decoded || decoded.startsWith("#") || decoded.startsWith("//") || decoded.startsWith("~")) return null;
  if (hasControlOrBackslash(decoded)) return null;

  const target = stripLineSuffix(decoded);
  if (!target || SCHEME.test(target)) return null;
  const first = target.split("/", 1)[0]!;
  if (/^www\./i.test(first) || first.includes("@")) return null;

  const workspacePrefix = /^\/?workspace\/+/.exec(target)?.[0];
  if (workspacePrefix) {
    return normalizeRelativeSegments(target.slice(workspacePrefix.length));
  }
  if (target === "/workspace" || target === "workspace" || target.startsWith("/")) return null;

  const baseDir = dirnameOf(basePath);
  return normalizeRelativeSegments(baseDir ? `${baseDir}/${target}` : target);
}

/**
 * Resolves a link pressed inside a Markdown document preview. Supports every Cohub/external
 * message link plus workspace-relative file links (e.g. `./guide.md`, `../src/index.ts`).
 */
export function resolveDocumentLink(url: string, basePath?: string | null): ResolvedMessageLink | null {
  const standard = resolveMessageLink(url);
  if (standard) return standard;
  const path = resolveDocumentWorkspacePath(url, basePath);
  return path ? { kind: "file", path } : null;
}

/** Identifies SVG image URLs (`.svg`, `data:image/svg+xml`, and common SVG badge hosts). */
export function isSvgImageUrl(url: string): boolean {
  const trimmed = url.trim();
  if (/^data:image\/svg\+xml/i.test(trimmed)) return true;
  try {
    const parsed = new URL(trimmed);
    const pathname = parsed.pathname.toLowerCase();
    if (pathname.endsWith(".svg")) return true;
    return SVG_BADGE_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return stripQueryAndHash(trimmed).toLowerCase().endsWith(".svg");
  }
}

/** Extracts intrinsic width & height from an SVG document's root `<svg>` attributes or `viewBox`. */
export function parseSvgDimensions(xml: string): { width: number; height: number } | null {
  const match = SVG_TAG.exec(xml);
  if (!match) return null;
  const attrs = parseHtmlAttrs(match[1] ?? "");
  const parsePx = (value: string | undefined) => {
    if (!value || value.includes("%")) return null;
    const n = Number.parseFloat(value);
    return Number.isFinite(n) && n > 0 ? n : null;
  };
  const width = parsePx(attrs.width);
  const height = parsePx(attrs.height);
  if (width && height) return { width, height };
  const viewBox = attrs.viewbox;
  if (viewBox) {
    const parts = viewBox.trim().split(/[\s,]+/).map(Number);
    if (parts.length === 4 && Number.isFinite(parts[2]) && Number.isFinite(parts[3]) && parts[2]! > 0 && parts[3]! > 0) {
      return { width: width ?? parts[2]!, height: height ?? parts[3]! };
    }
  }
  return null;
}

function isRasterImagePath(path: string) {
  const name = path.slice(path.lastIndexOf("/") + 1);
  const dot = name.lastIndexOf(".");
  return dot > 0 && IMAGE_EXTENSIONS.has(name.slice(dot + 1).toLowerCase());
}

function isRenderableImageUrl(url: string) {
  const trimmed = url.trim();
  return /^https?:\/\//i.test(trimmed) || /^data:image\//i.test(trimmed);
}

function escapeAngleDestination(url: string) {
  return `<${url.replace(/[<>\\]/g, "\\$&")}>`;
}

function escapeLinkLabel(text: string) {
  return text.replace(/[[\]\\`]/g, "\\$&");
}

function normalizeRefLabel(label: string) {
  return label.trim().replace(/\s+/g, " ").toLowerCase();
}

function decodeHtmlEntities(value: string) {
  return value
    .replace(/&quot;/gi, "\"")
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&amp;/gi, "&");
}

function parseHtmlAttrs(attrsRaw: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  HTML_ATTR.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = HTML_ATTR.exec(attrsRaw)) !== null) {
    const key = match[1]!.toLowerCase();
    const val = match[2] ?? match[3] ?? match[4] ?? "";
    attrs[key] = decodeHtmlEntities(val);
  }
  return attrs;
}

function parseDimensionAttr(raw: string | undefined): { px?: number; percent?: number } {
  if (!raw) return {};
  const trimmed = raw.trim();
  if (trimmed.endsWith("%")) {
    const pct = Number.parseFloat(trimmed.slice(0, -1));
    return Number.isFinite(pct) && pct > 0 && pct <= 100 ? { percent: pct } : {};
  }
  const px = Number.parseFloat(trimmed);
  return Number.isFinite(px) && px > 0 ? { px } : {};
}

type HtmlImageHints = {
  width?: number;
  height?: number;
  widthPercent?: number;
};

function extractParagraphAlignment(text: string): DocumentImageAlign | undefined {
  if (HTML_CENTER_TAG.test(text)) return "center";
  const match = HTML_OPEN_ALIGN.exec(text);
  const value = (match?.[1] ?? match?.[2] ?? match?.[3])?.toLowerCase();
  if (value === "left" || value === "center" || value === "right") return value;
  return undefined;
}

function htmlImgToMarkdown(attrsRaw: string, hints: Map<string, HtmlImageHints>): string | null {
  const attrs = parseHtmlAttrs(attrsRaw);
  const src = attrs.src?.trim();
  if (!src) return null;
  const w = parseDimensionAttr(attrs.width);
  const h = parseDimensionAttr(attrs.height);
  if (w.px || h.px || w.percent) {
    hints.set(src, {
      ...(w.px ? { width: w.px } : null),
      ...(h.px ? { height: h.px } : null),
      ...(w.percent ? { widthPercent: w.percent } : null),
    });
  }
  const alt = (attrs.alt ?? "").replace(/[\r\n]+/g, " ").replace(/[[\]]/g, "\\$&");
  const title = attrs.title ? ` "${attrs.title.replace(/"/g, "\\\"")}"` : "";
  return `![${alt}](${escapeAngleDestination(src)}${title})`;
}

/** Converts raw HTML `<img>` tags (including multi-line wrappers and `<a href><img/></a>`) to Markdown. */
function normalizeHtmlImagesInParagraph(
  text: string,
  hints: Map<string, HtmlImageHints>,
): { text: string; align?: DocumentImageAlign } {
  if (!/<img\b/i.test(text)) return { text };

  const align = extractParagraphAlignment(text);
  // Collapse multi-line `<img\n  src="..."\n/>` into a single line so line-based processing works.
  const collapsed = text.replace(/<img\b[^>]*?\/?>/gi, (tag) => tag.replace(/\s*\r?\n\s*/g, " "));

  const lines = collapsed.split("\n");
  const cleanedLines: string[] = [];
  for (const line of lines) {
    // Drop pure HTML container wrapper lines (`<p align="center">`, `</p>`, `<figure>`, etc.)
    // surrounding images, otherwise md4c parses the whole block as MD_BLOCK_HTML and drops it.
    if (HTML_WRAPPER_TAG.test(line)) continue;
    const wrapped = HTML_IMG_WRAPPER_LINE.exec(line);
    cleanedLines.push(wrapped ? wrapped[1]!.trim() : line);
  }
  const unwrapped = cleanedLines.join("\n");

  const code = codeRanges(unwrapped);
  const inCode = (pos: number) => code.some(([cStart, cEnd]) => pos >= cStart && pos < cEnd);

  // First replace `<a href="..."><img .../></a>` with `[![alt](<src>)](<href>)`.
  let linked = "";
  let copied = 0;
  HTML_ANCHOR_IMG.lastIndex = 0;
  let aMatch: RegExpExecArray | null;
  while ((aMatch = HTML_ANCHOR_IMG.exec(unwrapped)) !== null) {
    const start = aMatch.index;
    const end = start + aMatch[0].length;
    if (inCode(start)) continue;
    const href = parseHtmlAttrs(aMatch[1] ?? "").href?.trim();
    const imgMatch = /<img\b([^>]*?)\/?>/i.exec(aMatch[2] ?? "");
    const imgMd = imgMatch ? htmlImgToMarkdown(imgMatch[1] ?? "", hints) : null;
    if (!imgMd) continue;
    linked += unwrapped.slice(copied, start) + (href ? `[${imgMd}](${escapeAngleDestination(href)})` : imgMd);
    copied = end;
  }
  const afterAnchors = copied === 0 ? unwrapped : linked + unwrapped.slice(copied);

  // Then replace remaining standalone/inline `<img .../>` tags.
  const code2 = codeRanges(afterAnchors);
  let out = "";
  let copied2 = 0;
  HTML_IMG_TAG.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = HTML_IMG_TAG.exec(afterAnchors)) !== null) {
    const start = match.index;
    const end = start + match[0].length;
    if (code2.some(([cStart, cEnd]) => start >= cStart && start < cEnd)) continue;
    const replacement = htmlImgToMarkdown(match[1] ?? "", hints);
    if (!replacement) continue;
    out += afterAnchors.slice(copied2, start) + replacement;
    copied2 = end;
  }
  return { text: copied2 === 0 ? afterAnchors : out + afterAnchors.slice(copied2), align };
}

/** End of an inline link destination starting at `from` (CommonMark: `<…>`, or balanced parentheses), or -1. */
function destinationEnd(text: string, from: number) {
  if (text[from] === "<") {
    for (let i = from + 1; i < text.length; i += 1) {
      if (text[i] === "\n" || text[i] === "<") return -1;
      if (text[i] === "\\") i += 1;
      else if (text[i] === ">") return i + 1;
    }
    return -1;
  }
  let depth = 0;
  for (let i = from; i < text.length; i += 1) {
    const char = text[i]!;
    if (char === "\\") {
      i += 1;
      continue;
    }
    if (char === " " || char === "\t" || char === "\n" || char === "\r") return depth === 0 ? i : -1;
    if (char === "(") depth += 1;
    else if (char === ")") {
      if (depth === 0) return i;
      depth -= 1;
    }
  }
  return -1;
}

/** Inline link target starting at `openParen` (`(`), or null if malformed. */
function inlineTarget(text: string, openParen: number): { start: number; end: number; close: number } | null {
  let start = openParen + 1;
  while (text[start] === " " || text[start] === "\t") start += 1;
  if (start >= text.length || text[start] === ")") return null;
  const end = destinationEnd(text, start);
  if (end <= start) return null;
  let cursor = end;
  let spaced = false;
  while (text[cursor] === " " || text[cursor] === "\t") {
    cursor += 1;
    spaced = true;
  }
  if (text[cursor] === ")") return { start, end, close: cursor };
  if (!spaced) return null;
  const quote = text[cursor];
  if (quote !== "\"" && quote !== "'" && quote !== "(") return null;
  const closing = quote === "(" ? ")" : quote;
  for (cursor += 1; cursor < text.length; cursor += 1) {
    if (text[cursor] === "\\") cursor += 1;
    else if (text[cursor] === closing) {
      cursor += 1;
      while (text[cursor] === " " || text[cursor] === "\t") cursor += 1;
      return text[cursor] === ")" ? { start, end, close: cursor } : null;
    }
  }
  return null;
}

function escaped(text: string, index: number) {
  let slashes = 0;
  for (let i = index - 1; i >= 0 && text[i] === "\\"; i -= 1) slashes += 1;
  return slashes % 2 === 1;
}

function codeRanges(text: string): [number, number][] {
  const ranges: [number, number][] = [];
  for (let i = 0; i < text.length; i += 1) {
    if (text[i] !== "`" || escaped(text, i)) continue;
    let ticks = 1;
    while (text[i + ticks] === "`") ticks += 1;
    let close = i + ticks;
    while (close < text.length) {
      if (text[close] !== "`") {
        close += 1;
        continue;
      }
      let run = 1;
      while (text[close + run] === "`") run += 1;
      if (run === ticks) break;
      close += run;
    }
    if (close < text.length) {
      ranges.push([i, close + ticks]);
      i = close + ticks - 1;
    } else {
      i += ticks - 1;
    }
  }
  return ranges;
}

function indentWidth(line: string) {
  let width = 0;
  for (const char of line) {
    if (char === " ") width += 1;
    else if (char === "\t") width += 4 - (width % 4);
    else break;
  }
  return width;
}

type RewriteContext = {
  basePath: string | null;
  resolvedImages?: ReadonlyMap<string, string>;
  workspaceImagePaths: string[];
  imageUrls: string[];
  refDefs: Map<string, string>;
  htmlHints: Map<string, HtmlImageHints>;
};

function recordWorkspaceImage(ctx: RewriteContext, path: string) {
  if (!ctx.workspaceImagePaths.includes(path)) ctx.workspaceImagePaths.push(path);
}

function recordImageUrl(ctx: RewriteContext, url: string) {
  if (!ctx.imageUrls.includes(url)) ctx.imageUrls.push(url);
}

function unescapeDestination(rawDest: string) {
  return (rawDest.startsWith("<") ? rawDest.slice(1, -1) : rawDest).replace(ESCAPED_PUNCTUATION, "$1").trim();
}

type ParsedStandaloneImage = { alt: string; dest: string; linkUrl?: string };

/** Parses a standalone inline image (`![alt](dest)`) or linked image (`[![alt](dest)](href)`). */
function parseStandaloneInlineImage(line: string): ParsedStandaloneImage | null {
  const trimmed = line.trim();
  if (!trimmed) return null;

  // Linked image: `[![alt](dest)](href)`
  if (trimmed.startsWith("[![")) {
    let depth = 0;
    let closeOuter = -1;
    for (let i = 1; i < trimmed.length; i += 1) {
      if (escaped(trimmed, i)) continue;
      if (trimmed[i] === "[") depth += 1;
      else if (trimmed[i] === "]") {
        if (depth === 0) {
          closeOuter = i;
          break;
        }
        depth -= 1;
      }
    }
    if (closeOuter > 1 && trimmed[closeOuter + 1] === "(") {
      const outerTarget = inlineTarget(trimmed, closeOuter + 1);
      if (outerTarget && outerTarget.close === trimmed.length - 1) {
        const inner = parseStandaloneInlineImage(trimmed.slice(1, closeOuter));
        if (inner && !inner.linkUrl) {
          return {
            ...inner,
            linkUrl: unescapeDestination(trimmed.slice(outerTarget.start, outerTarget.end)),
          };
        }
      }
    }
  }

  // Plain image: `![alt](dest "title")`
  if (!trimmed.startsWith("![")) return null;
  let depth = 0;
  let closeAlt = -1;
  for (let i = 2; i < trimmed.length; i += 1) {
    if (escaped(trimmed, i)) continue;
    if (trimmed[i] === "[") depth += 1;
    else if (trimmed[i] === "]") {
      if (depth === 0) {
        closeAlt = i;
        break;
      }
      depth -= 1;
    }
  }
  if (closeAlt < 0 || trimmed[closeAlt + 1] !== "(") return null;
  const target = inlineTarget(trimmed, closeAlt + 1);
  if (!target || target.close !== trimmed.length - 1) return null;
  const alt = trimmed.slice(2, closeAlt).replace(ESCAPED_PUNCTUATION, "$1").trim();
  const dest = unescapeDestination(trimmed.slice(target.start, target.end));
  return dest ? { alt, dest } : null;
}

/** Parses a standalone reference image (`![alt][id]` or `![alt][]` or `![alt]`) against `refDefs`. */
function parseStandaloneRefImage(line: string, refDefs: ReadonlyMap<string, string>): ParsedStandaloneImage | null {
  const trimmed = line.trim();
  const match = STANDALONE_REF_IMAGE.exec(trimmed);
  if (!match) return null;
  const alt = (match[1] ?? "").replace(ESCAPED_PUNCTUATION, "$1").trim();
  const rawRef = match[2] || match[1] || "";
  const dest = refDefs.get(normalizeRefLabel(rawRef));
  return dest ? { alt, dest } : null;
}

/** Parses a line consisting solely of one or more whitespace-separated images (e.g. a row of badges). */
function parseImageLine(line: string, refDefs: ReadonlyMap<string, string>): ParsedStandaloneImage[] | null {
  const trimmed = line.trim();
  if (!trimmed) return null;
  const single = parseStandaloneInlineImage(trimmed) ?? parseStandaloneRefImage(trimmed, refDefs);
  if (single) return [single];

  // Try splitting multiple images on the same line (e.g. `[![a](u1)](l1) [![b](u2)](l2)`).
  const items: ParsedStandaloneImage[] = [];
  let cursor = 0;
  while (cursor < trimmed.length) {
    while (cursor < trimmed.length && /\s/.test(trimmed[cursor]!)) cursor += 1;
    if (cursor >= trimmed.length) break;
    if (trimmed.startsWith("[![", cursor) || trimmed.startsWith("![", cursor)) {
      let depth = 0;
      let closeBracket = -1;
      const startBracket = trimmed[cursor] === "[" ? cursor : cursor + 1;
      for (let i = startBracket + 1; i < trimmed.length; i += 1) {
        if (escaped(trimmed, i)) continue;
        if (trimmed[i] === "[") depth += 1;
        else if (trimmed[i] === "]") {
          if (depth === 0) {
            closeBracket = i;
            break;
          }
          depth -= 1;
        }
      }
      if (closeBracket < 0 || trimmed[closeBracket + 1] !== "(") return null;
      const target = inlineTarget(trimmed, closeBracket + 1);
      if (!target) return null;
      const token = trimmed.slice(cursor, target.close + 1);
      const parsed = parseStandaloneInlineImage(token);
      if (!parsed) return null;
      items.push(parsed);
      cursor = target.close + 1;
      continue;
    }
    return null;
  }
  return items.length > 0 ? items : null;
}

function rewriteDocumentParagraph(
  rawText: string,
  ctx: RewriteContext,
  asText = false,
): { text: string; align?: DocumentImageAlign } {
  const { text, align } = normalizeHtmlImagesInParagraph(rawText, ctx.htmlHints);
  if (!text.includes("](")) return { text, align };

  const code = codeRanges(text);
  const inCode = (index: number) => code.some(([start, end]) => index >= start && index < end);
  const structural = (index: number) => !escaped(text, index) && !inCode(index);
  const matchingClose = (from: number) => {
    let depth = 0;
    for (let i = from + 1; i < text.length; i += 1) {
      if (!structural(i)) continue;
      if (text[i] === "[") depth += 1;
      else if (text[i] === "]") {
        if (depth === 0) return i;
        depth -= 1;
      }
    }
    return -1;
  };

  let out = "";
  let copied = 0;
  const targets: [number, number][] = [];
  const linkTexts: [number, number][] = [];

  for (let open = 0; open < text.length; open += 1) {
    if (text[open] !== "[" || !structural(open)) continue;
    const close = matchingClose(open);
    if (close < 0 || text[close + 1] !== "(") continue;
    const target = inlineTarget(text, close + 1);
    if (!target) continue;
    if (targets.some(([start, end]) => open >= start && open <= end)) continue;
    if (code.some(([start, end]) => start > close + 1 && start < target.close && end > target.close)) continue;
    targets.push([close + 1, target.close]);

    const bang = open - 1;
    const isImage = text[bang] === "!" && structural(bang);
    if (!isImage) {
      linkTexts.push([open, close]);
      continue;
    }

    const unescaped = unescapeDestination(text.slice(target.start, target.end));
    if (isRenderableImageUrl(unescaped)) {
      if (!isSvgImageUrl(unescaped)) recordImageUrl(ctx, unescaped);
      continue;
    }

    const workspacePath = resolveDocumentWorkspacePath(unescaped, ctx.basePath);
    if (!workspacePath) continue;

    const isRaster = isRasterImagePath(workspacePath);
    if (isRaster) {
      recordWorkspaceImage(ctx, workspacePath);
      const resolvedUrl = ctx.resolvedImages?.get(workspacePath);
      if (resolvedUrl) {
        const hint = ctx.htmlHints.get(unescaped);
        if (hint) ctx.htmlHints.set(resolvedUrl, hint);
        recordImageUrl(ctx, resolvedUrl);
        out += `${text.slice(copied, target.start)}${escapeAngleDestination(resolvedUrl)}`;
        copied = target.end;
        open = target.close;
        continue;
      }
    }

    // While a workspace image is still loading (or fails/is non-raster like SVG), render it as a
    // clickable file link instead of letting the native renderer draw an empty broken box.
    const label = rewriteDocumentParagraph(text.slice(open + 1, close), ctx, true).text;
    const name = label.trim() || escapeLinkLabel(workspacePath.slice(workspacePath.lastIndexOf("/") + 1));
    const destination = escapeAngleDestination(`/workspace/${workspacePath}`);
    if (asText || linkTexts.some(([start, end]) => bang > start && bang < end)) {
      out += `${text.slice(copied, bang)}${name}`;
      copied = target.close + 1;
    } else {
      out += `${text.slice(copied, bang)}[${name}](${destination}${text.slice(target.end, target.close + 1)}`;
      copied = target.close + 1;
    }
    open = target.close;
  }

  return { text: out + text.slice(copied), align };
}

/** Collects `[ref]: destination` definitions outside fenced code blocks so reference images can resolve. */
function collectReferenceDefinitions(lines: readonly string[]): Map<string, string> {
  const defs = new Map<string, string>();
  let fence: string | null = null;
  for (const line of lines) {
    const [, marker, rest = ""] = FENCE.exec(line) ?? [];
    if (fence !== null) {
      if (marker && marker[0] === fence[0] && marker.length >= fence.length && !rest.trim()) fence = null;
      continue;
    }
    if (marker && !(marker[0] === "`" && rest.includes("`"))) {
      fence = marker;
      continue;
    }
    const refMatch = REFERENCE_DEF.exec(line);
    if (!refMatch) continue;
    const key = normalizeRefLabel(refMatch[2]!);
    if (!defs.has(key)) defs.set(key, unescapeDestination(refMatch[3]!));
  }
  return defs;
}

export type PreparedMarkdownDocument = {
  frontmatter: ParsedMarkdownFrontmatter | null;
  markdown: string;
  /** Interleaved Markdown and image-group segments so raster images and SVG badges render natively with layout. */
  segments: MarkdownDocumentSegment[];
  /** Workspace-relative raster image paths referenced in the document (in order, deduplicated). */
  workspaceImagePaths: string[];
  /** All raster image URLs in the prepared document for full-screen viewer swiping (in order, deduplicated). */
  imageUrls: string[];
};

/**
 * Prepares a `.md` file for native preview:
 * - Extracts YAML frontmatter so it renders as metadata rather than a Setext heading.
 * - Normalizes single- and multi-line HTML `<img>` tags while preserving `width`, `height`, and `align`.
 * - Resolves workspace-relative and `/workspace/...` image paths (inline and reference-style).
 * - Groups consecutive images in the same paragraph (e.g. README badge rows) into `image-group`
 *   segments so raster images render via React Native `<Image>` and SVG badges render via `<SvgXml>`.
 */
export function prepareMarkdownDocument(
  source: string,
  options: { basePath?: string | null; resolvedImages?: ReadonlyMap<string, string> } = {},
): PreparedMarkdownDocument {
  const frontmatter = parseMarkdownFrontmatter(source);
  const body = frontmatter ? frontmatter.body : source;
  const lines = body.split(/\r?\n/);
  const ctx: RewriteContext = {
    basePath: options.basePath ?? null,
    resolvedImages: options.resolvedImages,
    workspaceImagePaths: [],
    imageUrls: [],
    refDefs: collectReferenceDefinitions(lines),
    htmlHints: new Map(),
  };

  const out: string[] = [];
  const rawSegments: MarkdownDocumentSegment[] = [];
  const refDefLines: string[] = [];
  let markdownChunk: string[] = [];
  const flushMarkdownChunk = () => {
    const joined = markdownChunk.join("\n").trim();
    if (joined) rawSegments.push({ kind: "markdown", markdown: joined });
    markdownChunk = [];
  };

  let paragraph: string[] = [];
  const flushParagraph = () => {
    if (!paragraph.length) return;
    const { text: rewritten, align } = rewriteDocumentParagraph(paragraph.join("\n"), ctx);
    paragraph = [];
    out.push(rewritten);

    let pendingImages: DocumentImageItem[] = [];
    const flushImages = () => {
      if (!pendingImages.length) return;
      flushMarkdownChunk();
      rawSegments.push({
        kind: "image-group",
        ...(align ? { align } : null),
        items: pendingImages,
      });
      pendingImages = [];
    };

    for (const partLine of rewritten.split("\n")) {
      // Only promote top-level standalone images (not indented list/blockquote content).
      if (!partLine.trimStart().startsWith(">") && !LIST_ITEM.test(partLine)) {
        const parsedList = parseImageLine(partLine, ctx.refDefs);
        if (parsedList) {
          const resolvedItems: DocumentImageItem[] = [];
          for (const parsed of parsedList) {
            let resolvedUri: string | null = null;
            if (isRenderableImageUrl(parsed.dest)) {
              resolvedUri = parsed.dest;
            } else {
              const wsPath = resolveDocumentWorkspacePath(parsed.dest, ctx.basePath);
              if (wsPath && isRasterImagePath(wsPath)) {
                recordWorkspaceImage(ctx, wsPath);
                resolvedUri = ctx.resolvedImages?.get(wsPath) ?? null;
              }
            }
            if (!resolvedUri) break;
            const isSvg = isSvgImageUrl(resolvedUri);
            if (!isSvg && !parsed.linkUrl) recordImageUrl(ctx, resolvedUri);
            const hint = ctx.htmlHints.get(resolvedUri) ?? ctx.htmlHints.get(parsed.dest);
            resolvedItems.push({
              uri: resolvedUri,
              alt: parsed.alt,
              ...(parsed.linkUrl ? { linkUrl: parsed.linkUrl } : null),
              ...(hint?.width ? { width: hint.width } : null),
              ...(hint?.height ? { height: hint.height } : null),
              ...(hint?.widthPercent ? { widthPercent: hint.widthPercent } : null),
              ...(isSvg ? { isSvg: true } : null),
            });
          }
          if (resolvedItems.length === parsedList.length) {
            pendingImages.push(...resolvedItems);
            continue;
          }
        }
      }
      flushImages();
      markdownChunk.push(partLine);
    }
    flushImages();
  };

  let fence: string | null = null;
  let listColumn = 0;
  let previousBlank = true;
  let indentedCode = false;

  for (const line of lines) {
    const [, marker, rest = ""] = FENCE.exec(line) ?? [];
    if (fence !== null) {
      if (marker && marker[0] === fence[0] && marker.length >= fence.length && !rest.trim()) fence = null;
      out.push(line);
      markdownChunk.push(line);
      continue;
    }
    const stripped = line.replace(/^(?: {0,3}>)+ ?/, "");
    if (!stripped.trim()) {
      flushParagraph();
      previousBlank = true;
      out.push(line);
      markdownChunk.push(line);
      continue;
    }
    const indent = indentWidth(stripped);
    const wasBlank = previousBlank;
    previousBlank = false;
    if ((indentedCode || wasBlank) && indent >= listColumn + 4) {
      flushParagraph();
      indentedCode = true;
      out.push(line);
      markdownChunk.push(line);
      continue;
    }
    indentedCode = false;
    const item = LIST_ITEM.exec(stripped);
    if (item) listColumn = item[0].length;
    else if (wasBlank && indent < listColumn) listColumn = 0;

    if (marker && !(marker[0] === "`" && rest.includes("`"))) {
      flushParagraph();
      fence = marker;
      out.push(line);
      markdownChunk.push(line);
      continue;
    }

    // Handle reference-style link/image definitions: `[id]: ./assets/pic.png "title"`
    if (paragraph.length === 0 && !line.trimStart().startsWith(">")) {
      const refMatch = REFERENCE_DEF.exec(line);
      if (refMatch) {
        const [, prefix, , rawDest, suffix] = refMatch;
        const unescaped = unescapeDestination(rawDest!);
        if (isRenderableImageUrl(unescaped)) {
          if (!isSvgImageUrl(unescaped)) recordImageUrl(ctx, unescaped);
          out.push(line);
          refDefLines.push(line);
          continue;
        }
        const workspacePath = resolveDocumentWorkspacePath(unescaped, ctx.basePath);
        if (workspacePath && isRasterImagePath(workspacePath)) {
          recordWorkspaceImage(ctx, workspacePath);
          const resolvedUrl = ctx.resolvedImages?.get(workspacePath);
          if (resolvedUrl) {
            recordImageUrl(ctx, resolvedUrl);
            const updated = `${prefix}${escapeAngleDestination(resolvedUrl)}${suffix}`;
            out.push(updated);
            refDefLines.push(updated);
            continue;
          }
        }
        out.push(line);
        refDefLines.push(line);
        continue;
      }
    }

    if (item || HEADING.test(stripped)) flushParagraph();
    paragraph.push(line);
    if (HEADING.test(stripped)) flushParagraph();
  }
  flushParagraph();
  flushMarkdownChunk();

  // Keep reference link definitions available to every split Markdown chunk without rendering empty trailing blocks.
  const refBlock = refDefLines.length > 0 ? `\n\n${refDefLines.join("\n")}` : "";
  const segments = refBlock
    ? rawSegments.map((seg) => (seg.kind === "markdown" ? { ...seg, markdown: `${seg.markdown}${refBlock}` } : seg))
    : rawSegments;

  return {
    frontmatter,
    markdown: out.join("\n"),
    segments,
    workspaceImagePaths: ctx.workspaceImagePaths,
    imageUrls: ctx.imageUrls,
  };
}
