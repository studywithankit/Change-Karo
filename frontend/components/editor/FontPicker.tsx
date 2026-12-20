"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Loader2, Search, Star, X } from "lucide-react";
import { byId, categories, fonts, fontSpec, type Family } from "@/lib/fonts";
import { translate, type Language, type MessageKey } from "@/lib/i18n";
import { useEditorFont } from "./useEditorFonts";

type Props = { value: string; onChange: (font: Family) => void; language?: Language; initialCategory?: MessageKey };
const storageKey = (recent: boolean) => recent ? "changekaro-recent-fonts" : "changekaro-favorite-fonts";
function stored(recent: boolean): string[] {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(storageKey(recent)) || "[]");
    if (Array.isArray(data)) return [...new Set(data.filter(id => byId.has(id)))].slice(0, recent ? 9 : fonts.length);
  } catch { /* Ignore corrupt preferences */ }
  return [];
}
function save(ids: string[], recent: boolean) {
  try { localStorage.setItem(storageKey(recent), JSON.stringify(ids)); } catch { /* private browsing */ }
}

function Preview({ font, language }: { font: Family; language: Language }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setVisible(true); observer.disconnect(); }
    });
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, []);
  const style = { fontId: font.id };
  const status = useEditorFont(style, visible);
  return <span ref={ref} className="block truncate text-base" style={fontSpec(style).css}>
    {status === "ready" ? font.sample : status === "unavailable" ? translate(language, status) :
      <Loader2 size={16} className="my-1 animate-spin" aria-label={translate(language, status)} />}
  </span>;
}

export default function FontPicker({ value, onChange, language = "en", initialCategory = "allFonts" }: Props) {
  const t = (key: MessageKey) => translate(language, key);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<MessageKey>(initialCategory);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [recent, setRecent] = useState<string[]>([]);
  const trigger = useRef<HTMLButtonElement>(null);
  const modal = useRef<HTMLDialogElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const choices: MessageKey[] = ["allFonts", "recent", "favorites", ...categories];
  const pool = category === "recent" ? recent.map(id => byId.get(id)!) :
    fonts.filter(f => category === "allFonts" || f.category === category || (category === "favorites" && favorites.includes(f.id)));
  const matches = pool.filter(f => [f.name, f.language, f.sample, t(f.category), translate("en", f.category),
    f.category === "indic" ? "India Indian languages Latin English" : "", f.language.includes("Hindi") ? "हिंदी हिन्दी मराठी नेपाली" : ""].join(" ").toLowerCase().includes(query.trim().toLowerCase()));

  useEffect(() => {
    if (!open) return;
    const dialog = modal.current!;
    const opener = trigger.current;
    const position = () => {
      const box = trigger.current!.getBoundingClientRect();
      const small = window.innerWidth < 640;
      const viewHeight = window.visualViewport?.height ?? innerHeight;
      dialog.style.maxHeight = Math.max(180, viewHeight - 16) + "px";
      dialog.style.left = (small ? 8 : Math.max(8, Math.min(box.left, innerWidth - dialog.offsetWidth - 8))) + "px";
      dialog.style.top = Math.max(8, Math.min(small ? viewHeight : box.bottom + 5, viewHeight - dialog.offsetHeight - 8)) + "px";
    };
    dialog.showModal();
    position();
    search.current?.focus();
    window.addEventListener("resize", position);
    window.visualViewport?.addEventListener("resize", position);
    return () => {
      window.removeEventListener("resize", position);
      window.visualViewport?.removeEventListener("resize", position);
      dialog.close();
      opener?.focus({ preventScroll: true });
    };
  }, [open]);
  function choose(font: Family) {
    const ids = [font.id, ...recent.filter(id => id !== font.id)].slice(0, 9);
    save(ids, true);
    setRecent(ids);
    onChange(font);
    setOpen(false);
  }

  return <>
    <button type="button" ref={trigger} aria-haspopup="dialog" aria-expanded={open} title={t("font")}
      aria-label={t("font") + " · " + byId.get(value)?.name} className="font-trigger flex min-w-0 items-center justify-between gap-1 rounded-lg border border-[color:var(--editor-border)] px-2 py-2 text-sm"
      onClick={() => {
        setFavorites(stored(false)); setRecent(stored(true)); setQuery(""); setCategory(initialCategory); setOpen(true);
      }}>
      <span className="truncate">{byId.get(value)?.name || t("unavailable")}</span><ChevronDown size={14} className="shrink-0"/>
    </button>
    {open && createPortal(
      <dialog ref={modal} aria-label={t("font")} className="font-dialog"
        onCancel={e => { e.preventDefault(); setOpen(false); }}
        onPointerDown={e => { if (e.target === modal.current) setOpen(false); }}
        onKeyDown={e => {
          e.stopPropagation();
          if (e.target instanceof HTMLSelectElement) return;
          const rows = Array.from(list.current!.querySelectorAll<HTMLButtonElement>("[data-family]"));
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            const index = rows.indexOf(document.activeElement as HTMLButtonElement);
            const next = index < 0 ? (e.key === "ArrowDown" ? 0 : rows.length - 1) : index + (e.key === "ArrowDown" ? 1 : -1);
            if (next < 0) search.current?.focus();
            else rows[next]?.focus();
          }
          if (e.target === search.current && e.key === "Enter" && !e.nativeEvent.isComposing) rows[0]?.click();
        }}>
        <div className="flex h-full flex-col gap-2 p-3">
          <div className="flex items-center gap-2">
            <Search size={17} /><input type="search" ref={search} placeholder={t("searchFonts")} aria-label={t("searchFonts")}
              className="min-w-0 flex-1 rounded-md p-2 text-base" value={query}
              onChange={e => { setQuery(e.target.value); list.current!.scrollTop = 0; }} />
            {query && <button type="button" className="p-2 text-sm" onClick={() => { setQuery(""); search.current?.focus(); }}>{t("clear")}</button>}
            <button type="button" className="p-2" aria-label={t("close")} onClick={() => setOpen(false)}><X size={18}/></button>
          </div>
          <select aria-label={t("allFonts")} className="w-full rounded-lg border border-[color:var(--editor-border)] p-2 text-sm"
            value={category} onChange={e => { setCategory(e.target.value as MessageKey); list.current!.scrollTop = 0; }}>
            {choices.map(key => <option key={key} value={key}>{t(key)}</option>)}
          </select>
          <div ref={list} className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-1">
            {!matches.length && <p role="status" className="p-4 text-center text-sm">{t("emptyFonts")}</p>}
            {matches.map(font => {
              const starred = favorites.includes(font.id);
              return <div key={font.id} className="flex items-center rounded-lg hover:bg-[var(--editor-hover)]">
                <button type="button" data-family={font.id} aria-pressed={value === font.id} onClick={() => choose(font)}
                  className="min-w-0 flex-1 rounded-lg px-2 py-1.5 text-left aria-pressed:bg-[var(--editor-active)]">
                  <span className="flex items-center gap-1 text-sm font-semibold">{value === font.id && <Check size={15}/>}{font.name}</span>
                  <span className="block text-xs text-[color:var(--editor-muted)]">{t(font.category)} · {font.language}</span>
                  <Preview font={font} language={language}/>
                </button>
                <button type="button" aria-label={t("favorite") + " · " + font.name} aria-pressed={starred}
                  onClick={() => {
                    const next = starred ? favorites.filter(id => id !== font.id) : [...favorites, font.id];
                    setFavorites(next); save(next, false);
                  }} className="p-3 aria-pressed:text-[color:var(--editor-accent-text)]">
                  <Star size={17} fill={starred ? "currentColor" : "none"}/>
                </button>
              </div>;
            })}
          </div>
        </div>
      </dialog>, document.body)}
  </>;
}
