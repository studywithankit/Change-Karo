import { useEffect, useState } from "react";
import { fontSpec, loadFont, type Formatting } from "@/lib/fonts";

export function useEditorFont(style: Formatting, enabled = true) {
  const { fontId, bold, italic } = style;
  const { name } = fontSpec(style);
  const [loaded, setLoaded] = useState("");
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    loadFont({ fontId, bold, italic }).then(
      () => { if (active) setLoaded(name); },
      () => { if (active) setLoaded("!" + name); },
    );
    return () => { active = false; };
  }, [name, enabled, fontId, bold, italic]);
  return loaded === name ? "ready" : loaded === "!" + name ? "unavailable" : "loadingFont";
}
