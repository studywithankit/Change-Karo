"use client";

import { useId, useState } from "react";
import { AlignCenter, AlignLeft, AlignRight, Bold, Eraser, Italic, Minus, PaintBucket, Plus, RemoveFormatting, Strikethrough, Type, Underline } from "lucide-react";
import { canStyle, changeFamily, defaults, type Formatting } from "@/lib/fonts";
import { translate, type Language, type MessageKey } from "@/lib/i18n";
import FontPicker from "./FontPicker";
import { useEditorFont } from "./useEditorFonts";

const sizes = [6,8,9,10,11,12,14,16,18,20,22,24,26,28,32,36,40,48,56,64,72,96,120,144];

function NumericField({ label, value, min, max, step, list, update }: {
  label: string; value: number; min: number; max: number; step: number; list?: string; update: (value: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  return <input type="number" title={label} aria-label={label} value={draft ?? value}
    list={list} min={min} max={max} step={step}
    onChange={e => {
      setDraft(e.target.value);
      const next = e.target.valueAsNumber;
      if (next >= min && next <= max && next !== value) update(next);
    }}
    onKeyDown={e => { if (e.key === "Enter" || e.key === "Escape") e.currentTarget.blur(); }}
    onBlur={e => {
      const next = Math.min(max, Math.max(min, e.target.valueAsNumber));
      if (Number.isFinite(next) && next !== value) update(next);
      setDraft(null);
    }}/>;
}

export default function TextFormattingToolbar({ style, change, language, panel = false }: {
  style: Formatting; change: (patch: Formatting) => void; language: Language; panel?: boolean;
}) {
  const t = (key: MessageKey) => translate(language, key);
  const value = { ...defaults, ...style };
  const status = useEditorFont(value);
  const id = useId();
  const label = (key: MessageKey) => ({ title: t(key), "aria-label": t(key) });
  function button(key: MessageKey, Icon: typeof Bold, patch: Formatting, pressed?: boolean, disabled = false) {
    return <button key={key} type="button" {...label(key)} aria-pressed={pressed} disabled={disabled}
      onClick={() => change(patch)}><Icon size={17} /></button>;
  }
  function number(key: "fontSize" | "lineHeight" | "letterSpacing", min: number, max: number, step: number) {
    return <NumericField label={t(key)} value={value[key]} min={min} max={max} step={step}
      list={key === "fontSize" ? id : undefined} update={next => change({ [key]: next })}/>;
  }
  return <div role="group" aria-label={t("format")} className={panel ? "format-controls stacked" : "format-controls"}>
    <FontPicker value={value.fontId} language={language} onChange={font => change(changeFamily(font, value))} />
    {status !== "ready" && <span role="status">{t(status)}</span>}
    <div>
      {button("decrease", Minus, { fontSize: Math.max(4, value.fontSize - 1) }, undefined, value.fontSize <= 4)}
      {number("fontSize", 4, 300, 1)}
      <datalist id={id}>{sizes.map(size => <option key={size} value={size}/>)}</datalist>
      {button("increase", Plus, { fontSize: Math.min(300, value.fontSize + 1) }, undefined, value.fontSize >= 300)}
    </div>
    <div>
      {button("bold", Bold, { bold: !value.bold }, value.bold, !canStyle({ ...value, bold: !value.bold }))}
      {button("italic", Italic, { italic: !value.italic }, value.italic, !canStyle({ ...value, italic: !value.italic }))}
      {button("underline", Underline, { underline: !value.underline }, value.underline)}
      {button("strike", Strikethrough, { strike: !value.strike }, value.strike)}
    </div>
    <div>
      <label title={t("textColor")}><Type size={16}/><input type="color" {...label("textColor")} value={value.color} onChange={e => change({ color: e.target.value })}/></label>
      <label title={t("background")}><PaintBucket size={16}/><input type="color" {...label("background")} value={value.background || "#ffffff"} onChange={e => change({ background: e.target.value })}/></label>
      {button("clear", Eraser, { background: "" }, undefined, !value.background)}
    </div>
    <div aria-label={t("align")} role="group">
      {button("left", AlignLeft, { align: "left" }, value.align === "left")}
      {button("center", AlignCenter, { align: "center" }, value.align === "center")}
      {button("right", AlignRight, { align: "right" }, value.align === "right")}
    </div>
    <label>{t("lineHeight")}{number("lineHeight", 1, 4, 0.05)}</label>
    <label>{t("letterSpacing")}{number("letterSpacing", 0, 30, 0.25)}</label>
    <label>{t("opacity")}<input type="range" {...label("opacity")} value={value.opacity} min={0.05} max={1} step={0.05}
      onChange={e => change({ opacity: Number(e.target.value) })}/>{Math.round(value.opacity * 100)}%</label>
    {button("resetStyle", RemoveFormatting, defaults)}
  </div>;
}
