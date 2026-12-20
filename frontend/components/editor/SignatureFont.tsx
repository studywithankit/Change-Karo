import FontPicker from "./FontPicker";
import { fontSpec } from "@/lib/fonts";
import { useEditorFont } from "./useEditorFonts";
import { translate } from "@/lib/i18n";

export default function SignatureFont({ id, text, onChange }: { id: string; text: string; onChange: (id: string) => void }) {
  const style = { fontId: id };
  const status = useEditorFont(style);
  return <div className="min-w-0 space-y-2">
    <FontPicker value={id} onChange={font => onChange(font.id)} initialCategory="script" />
    {status === "ready" ? <div className="break-words text-2xl" style={fontSpec(style).css}>{text}</div> :
      <span role="status">{translate("en", status)}</span>}
  </div>;
}