import registry from "@/public/editor-fonts/registry.json";
import type { EditorOp } from "@/components/editor/types";

export const categories = ["sans", "serif", "mono", "script", "display", "indic"] as const;
export type Family = {
  id: string; name: string; category: typeof categories[number]; language: string;
  sample: string; browserFormat?: string; opticalSize?: number; baseline: number; faces: Record<string, string>; license: string;
};
export const fonts = registry as Family[];
export const byId = new Map(fonts.map(font => [font.id, font]));
export const defaultFont = byId.get("inter")!;
export type Formatting = Pick<EditorOp, "fontId" | "fontFamily" | "fontSize" | "bold" | "italic" |
  "underline" | "strike" | "color" | "background" | "align" | "letterSpacing" | "lineHeight" | "opacity">;

export const defaults: Required<Formatting> = {
  fontId: defaultFont.id, fontFamily: defaultFont.name, fontSize: 16, bold: false, italic: false,
  underline: false, strike: false, color: "#242424", background: "", align: "left",
  letterSpacing: 0, lineHeight: 1.35, opacity: 1,
};
export const variant = (bold = false, italic = false) => (bold ? "700" : "400") + (italic ? "i" : "");
export const familyFor = (style: Formatting) => byId.get(style.fontId ?? "inter") ?? defaultFont;
export const canStyle = (style: Formatting) => !!familyFor(style).faces[variant(style.bold, style.italic)];
export function changeFamily(font: Family, style: Formatting): Formatting {
  const bold = !!style.bold && !!font.faces["700"];
  return { fontId: font.id, fontFamily: font.name, bold, italic: !!style.italic && !!font.faces[variant(bold, true)] };
}

export function fontSpec(style: Formatting) {
  const family = familyFor(style);
  const face = variant(style.bold, style.italic);
  const name = `CK_${family.id}_${face}`;
  const fallback = family.category === "mono" ? "monospace" : family.category === "serif" ? "serif" : "sans-serif";
  const css = { fontFamily: `${name}, ${fallback}`, fontWeight: style.bold ? 700 : 400, fontStyle: style.italic ? "italic" : "normal" };
  return { name, face, family, css };
}

const pending = new Map<string, Promise<FontFace>>();
export function loadFont(style: Formatting) {
  const { name, family, face, css } = fontSpec(style);
  const file = family.faces[face];
  if (!file || (style.fontId && family.id !== style.fontId)) return Promise.reject(new Error("Font unavailable"));
  let request = pending.get(name);
  if (!request) {
    const browserFile = family.browserFormat === "ttf" ? file : file.replace(".ttf", ".woff2");
    const url = `/editor-fonts/${family.id}/${browserFile}`;
    // Pin optical sizing just as the PDF subsetter does. Otherwise the
    // browser changes advance widths with point size for variable faces.
    const descriptors = {
      weight: String(css.fontWeight), style: css.fontStyle,
      variationSettings: family.opticalSize ? `"opsz" ${family.opticalSize}` : "normal",
    };
    request = new FontFace(name, `url("${url}")`, descriptors)
      .load().then(loaded => { document.fonts.add(loaded); return loaded; })
      .catch(error => { pending.delete(name); throw error; });
    pending.set(name, request);
  }
  return request;
}
