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
const REFERENCE_DEF = /^( {0,3}\[[^\]]+\]:[ \t]*)(<[^>\r\n]*>|[^\s]+)(.*)$/;
const HTML_IMG_TAG = /<img\b([^>]*?)\/?>/gi;
const HTML_ATTR = /\b([a-zA-Z_:][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g;
const HTML_IMG_WRAPPER_LINE = /^\s*(?:<(?:p|div|center|figure)\b[^>]*>\s*)+((?:<img\b[^>]*?\/?>\s*)+)(?:<\/(?:p|div|center|figure)>\s*)+\s*$/i;

export type MarkdownFrontmatterEntry = {
  key: string;
  value: string;
};

export type ParsedMarkdownFrontmatter = {
  raw: string;
  body: string;
  entries: MarkdownFrontmatterEntry[];
};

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

function decodeHtmlEntities(value: string) {
  return value
    .replace(/&quot;/gi, "\"")
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&amp;/gi, "&");
}

function htmlImgToMarkdown(attrsRaw: string): string | null {
  const attrs: Record<string, string> = {};
  HTML_ATTR.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = HTML_ATTR.exec(attrsRaw)) !== null) {
    const key = match[1]!.toLowerCase();
    const val = match[2] ?? match[3] ?? match[4] ?? "";
    attrs[key] = decodeHtmlEntities(val);
  }
  const src = attrs.src?.trim();
  if (!src) return null;
  const alt = (attrs.alt ?? "").replace(/[\r\n]+/g, " ").replace(/[\[\]]/g, "\\$&");
  const title = attrs.title ? ` "${attrs.title.replace(/"/g, "\\\"")}"` : "";
  return `![${alt}](${escapeAngleDestination(src)}${title})`;
}

/** Converts raw HTML `<img>` tags (outside inline code) to standard Markdown image syntax. */
function normalizeHtmlImagesInParagraph(text: string): string {
  if (!/<img\b/i.test(text)) return text;
  // Unwrap single-line `<p align="center"><img .../></p>` blocks so md4c doesn't treat the line as an HTML block.
  const unwrapped = text
    .split("\n")
    .map((line) => {
      const m = HTML_IMG_WRAPPER_LINE.exec(line);
      return m ? m[1]!.trim() : line;
    })
    .join("\n");

  const code = codeRanges(unwrapped);
  let out = "";
  let copied = 0;
  HTML_IMG_TAG.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = HTML_IMG_TAG.exec(unwrapped)) !== null) {
    const start = match.index;
    const end = start + match[0].length;
    if (code.some(([cStart, cEnd]) => start >= cStart && start < cEnd)) continue;
    const replacement = htmlImgToMarkdown(match[1] ?? "");
    if (!replacement) continue;
    out += unwrapped.slice(copied, start) + replacement;
    copied = end;
  }
  return copied === 0 ? unwrapped : out + unwrapped.slice(copied);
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
};

function recordWorkspaceImage(ctx: RewriteContext, path: string) {
  if (!ctx.workspaceImagePaths.includes(path)) ctx.workspaceImagePaths.push(path);
}

function recordImageUrl(ctx: RewriteContext, url: string) {
  if (!ctx.imageUrls.includes(url)) ctx.imageUrls.push(url);
}

function rewriteDocumentParagraph(rawText: string, ctx: RewriteContext, asText = false): string {
  const text = normalizeHtmlImagesInParagraph(rawText);
  if (!text.includes("](")) return text;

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

    const rawDest = text.slice(target.start, target.end);
    const unescaped = (rawDest.startsWith("<") ? rawDest.slice(1, -1) : rawDest).replace(ESCAPED_PUNCTUATION, "$1").trim();

    if (isRenderableImageUrl(unescaped)) {
      recordImageUrl(ctx, unescaped);
      continue;
    }

    const workspacePath = resolveDocumentWorkspacePath(unescaped, ctx.basePath);
    if (!workspacePath) continue;

    const isRaster = isRasterImagePath(workspacePath);
    if (isRaster) {
      recordWorkspaceImage(ctx, workspacePath);
      const resolvedUrl = ctx.resolvedImages?.get(workspacePath);
      if (resolvedUrl) {
        recordImageUrl(ctx, resolvedUrl);
        out += `${text.slice(copied, target.start)}${escapeAngleDestination(resolvedUrl)}`;
        copied = target.end;
        open = target.close;
        continue;
      }
    }

    // While a workspace image is still loading (or fails/is non-raster like SVG), render it as a
    // clickable file link instead of letting the native renderer draw an empty broken box.
    const label = rewriteDocumentParagraph(text.slice(open + 1, close), ctx, true);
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

  return out + text.slice(copied);
}

export type PreparedMarkdownDocument = {
  frontmatter: ParsedMarkdownFrontmatter | null;
  markdown: string;
  /** Workspace-relative raster image paths referenced in the document (in order, deduplicated). */
  workspaceImagePaths: string[];
  /** All renderable image URLs currently present in the prepared Markdown (in order, deduplicated). */
  imageUrls: string[];
};

/**
 * Prepares a `.md` file for native preview:
 * - Extracts YAML frontmatter so it renders as metadata rather than a Setext heading.
 * - Normalizes HTML `<img>` tags into Markdown image syntax.
 * - Resolves workspace-relative and `/workspace/...` image paths (both inline and reference-style)
 *   into `workspaceImagePaths`, substituting resolved URLs in-place so images render where they
 *   appear in the document.
 */
export function prepareMarkdownDocument(
  source: string,
  options: { basePath?: string | null; resolvedImages?: ReadonlyMap<string, string> } = {},
): PreparedMarkdownDocument {
  const frontmatter = parseMarkdownFrontmatter(source);
  const body = frontmatter ? frontmatter.body : source;
  const ctx: RewriteContext = {
    basePath: options.basePath ?? null,
    resolvedImages: options.resolvedImages,
    workspaceImagePaths: [],
    imageUrls: [],
  };

  const out: string[] = [];
  let paragraph: string[] = [];
  const flush = () => {
    if (paragraph.length) out.push(rewriteDocumentParagraph(paragraph.join("\n"), ctx));
    paragraph = [];
  };

  let fence: string | null = null;
  let listColumn = 0;
  let previousBlank = true;
  let indentedCode = false;

  for (const line of body.split(/\r?\n/)) {
    const [, marker, rest = ""] = FENCE.exec(line) ?? [];
    if (fence !== null) {
      if (marker && marker[0] === fence[0] && marker.length >= fence.length && !rest.trim()) fence = null;
      out.push(line);
      continue;
    }
    const stripped = line.replace(/^(?: {0,3}>)+ ?/, "");
    if (!stripped.trim()) {
      flush();
      previousBlank = true;
      out.push(line);
      continue;
    }
    const indent = indentWidth(stripped);
    const wasBlank = previousBlank;
    previousBlank = false;
    if ((indentedCode || wasBlank) && indent >= listColumn + 4) {
      flush();
      indentedCode = true;
      out.push(line);
      continue;
    }
    indentedCode = false;
    const item = LIST_ITEM.exec(stripped);
    if (item) listColumn = item[0].length;
    else if (wasBlank && indent < listColumn) listColumn = 0;

    if (marker && !(marker[0] === "`" && rest.includes("`"))) {
      flush();
      fence = marker;
      out.push(line);
      continue;
    }

    // Handle reference-style link/image definitions: `[id]: ./assets/pic.png "title"`
    if (paragraph.length === 0 && !line.trimStart().startsWith(">")) {
      const refMatch = REFERENCE_DEF.exec(line);
      if (refMatch) {
        const [, prefix, rawDest, suffix] = refMatch;
        const unescaped = (rawDest!.startsWith("<") ? rawDest!.slice(1, -1) : rawDest!).replace(ESCAPED_PUNCTUATION, "$1").trim();
        if (isRenderableImageUrl(unescaped)) {
          recordImageUrl(ctx, unescaped);
          out.push(line);
          continue;
        }
        const workspacePath = resolveDocumentWorkspacePath(unescaped, ctx.basePath);
        if (workspacePath && isRasterImagePath(workspacePath)) {
          recordWorkspaceImage(ctx, workspacePath);
          const resolvedUrl = ctx.resolvedImages?.get(workspacePath);
          if (resolvedUrl) {
            recordImageUrl(ctx, resolvedUrl);
            out.push(`${prefix}${escapeAngleDestination(resolvedUrl)}${suffix}`);
            continue;
          }
        }
        out.push(line);
        continue;
      }
    }

    if (item || HEADING.test(stripped)) flush();
    paragraph.push(line);
    if (HEADING.test(stripped)) flush();
  }
  flush();

  return {
    frontmatter,
    markdown: out.join("\n"),
    workspaceImagePaths: ctx.workspaceImagePaths,
    imageUrls: ctx.imageUrls,
  };
}
