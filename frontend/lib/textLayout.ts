import type { EditorOp } from "@/components/editor/types";
import { defaults, fontSpec } from "./fonts";

const segmenter = typeof Intl.Segmenter === "function" ? new Intl.Segmenter(undefined, { granularity: "grapheme" }) : null;
let measure: CanvasRenderingContext2D | null;
export function textLayout(op: EditorOp) {
  const style = { ...defaults, ...op };
  const { css, family } = fontSpec(style);
  const { fontSize, letterSpacing, align } = style;
  const width = op.width ?? 200;
  const line = style.lineHeight * fontSize;
  const font = `${css.fontStyle} ${css.fontWeight} ${fontSize}px ${css.fontFamily}`;
  const ctx = measure ??= document.createElement("canvas").getContext("2d")!;
  ctx.font = font;
  ctx.letterSpacing = letterSpacing + "px";
  const size = (s: string) => ctx.measureText(s).width;
  const lines: string[] = [];
  for (const paragraph of (op.text ?? "").split("\n")) {
    let row = "";
    for (const word of paragraph.match(/\S+\s*|\s+/gu) ?? []) {
      if (row && size((row + word).trimEnd()) > width) {
        lines.push(row);
        row = "";
      }
      if (size(word.trimEnd()) <= width) row += word;
      else {
        const chars = segmenter ? Array.from(segmenter.segment(word), s => s.segment) : Array.from(word);
        for (const char of chars) {
          if (row && size(row + char) > width) { lines.push(row); row = ""; }
          row += char;
        }
      }
    }
    lines.push(row);
  }
  const height = Math.max(op.height || 0, lines.length * line);
  const baseline = line / 2 + family.baseline * fontSize;
  const rows = lines.map((text, i) => {
    const visible = text.trimEnd();
    const length = size(visible);
    const left = (width - length) * (align === "left" ? 0 : align === "center" ? 0.5 : 1);
    return { text: visible, left, length, y: baseline + line * i };
  });
  return { font, css, rows, lines, width, height, style };
}

export function textOperation(op: EditorOp) {
  const { lines, width, height, style } = textLayout(op);
  return { ...style, type: op.type, size: style.fontSize, fontWeight: style.bold ? 700 : 400,
    width, height, lines, rotation: op.rotation ?? 0 };
}
