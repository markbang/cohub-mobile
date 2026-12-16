export type PreviewSize = { fontSize: number; lineHeight: number };

export function previewWords(text: string, chinese: boolean): string[] {
  return chinese ? text.match(/.[，。；：！？、]*/gu) ?? [] : text.split(/\s+/);
}

/** Each line is one turn of a continuous strip. The extra margin lets a word leave
 * through the right fade while its other end is already coming in on the left. */
export function previewLayout(words: string[], widths: number[], space: number, width: number, sizes: PreviewSize[]) {
  const stride = width + 2 * PREVIEW_EDGE;
  const starts = new Set([0]);
  const largest = sizes[sizes.length - 1].fontSize;
  const layouts = sizes.map(({ fontSize }) => {
    const scale = fontSize / largest;
    let line = 0;
    let x = 0;
    const offsets = widths.map((advance, index) => {
      if (x > 0 && x + advance * scale > width) {
        starts.add(index);
        line++;
        x = 0;
      }
      const offset = line * stride + x;
      x += (advance + space) * scale;
      return offset;
    });
    return { offsets, lines: line + 1 };
  });

  // Neighbours that stay together at every stop can share a single native text layer.
  const breaks = [...starts].sort((a, b) => a - b);
  const runs = breaks.map((start, index) => ({
    text: words.slice(start, breaks[index + 1]).join(space ? " " : ""),
    offsets: layouts.map(({ offsets }) => offsets[start]),
  }));
  return { stride, runs, lines: layouts.map((layout) => layout.lines) };
}

export const PREVIEW_EDGE = 12;

export function previewPosition(offsets: number[], stride: number, progress: number, copy: number) {
  "worklet";
  const from = Math.min(Math.floor(progress), offsets.length - 2);
  const offset = offsets[from] + (offsets[from + 1] - offsets[from]) * (progress - from);
  const line = Math.floor(offset / stride);
  return { x: offset - line * stride - copy * stride, line };
}
