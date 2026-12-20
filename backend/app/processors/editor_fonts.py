"""Document-local, subset TrueType fonts and positioned HarfBuzz runs."""
from __future__ import annotations

from collections import defaultdict
from functools import lru_cache
from io import BytesIO
import json
from math import cos, isfinite, radians, sin
from pathlib import Path
import re
import secrets

import pymupdf as pdf
import uharfbuzz as hb
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parents[3] / "frontend/public/editor-fonts"


@lru_cache(maxsize=1)
def registry():
    try:
        return {f["id"]: f for f in json.loads((ROOT / "registry.json").read_text("utf8"))}
    except (OSError, ValueError) as exc:
        raise ValueError("Font unavailable. Install the editor font registry.") from exc


def number(op, field, default, low, high):
    n = op.get(field, default)
    if type(n) not in (int, float) or not low <= n <= high or not isfinite(n):
        raise ValueError(f"Invalid text formatting ({field}).")
    return n


def color(value):
    if not isinstance(value, str) or not re.fullmatch("#[a-fA-F0-9]{6}", value):
        raise ValueError("Invalid text formatting (color).")
    return " ".join(f"{c / 255:.6f}" for c in bytes.fromhex(value[1:])) + " rg"


def face_key(op):
    font_id = op.get("fontId")
    family = registry().get(font_id) if isinstance(font_id, str) else None
    if not family or op.get("fontFamily", family["name"]) != family["name"]:
        raise ValueError("Font unavailable. Choose a listed font.")
    for flag in ("italic", "bold", "underline", "strike"):
        if type(op.get(flag, False)) is not bool:
            raise ValueError("Invalid text formatting (style).")
    weight = 700 if op.get("bold") else 400
    variant = str(weight) + ("i" if op.get("italic") else "")
    if op.get("fontWeight", weight) != weight or variant not in family["faces"]:
        raise ValueError("Font unavailable for this style.")
    if not isinstance(op.get("text"), str) or len(op["text"]) > 10000:
        raise ValueError("Invalid text formatting (text length).")
    return font_id, variant


@lru_cache(maxsize=16)
def source(font_id, filename):
    path = (ROOT / font_id / filename).resolve()
    if not path.is_relative_to(ROOT.resolve()) or path.suffix != ".ttf":
        raise ValueError("Font unavailable.")
    try:
        return hb.Face(path.read_bytes())
    except OSError as exc:
        raise ValueError("Font unavailable. Install the selected font assets.") from exc


class Face:
    def __init__(self, key, characters):
        font_id, variant = key
        family = registry()[font_id]
        original = source(font_id, family["faces"][variant])
        subset = hb.SubsetInput()
        subset.unicode_set.update(characters)
        weight = int(variant[:3])
        for axis in original.axis_infos:
            value = weight if axis.tag == "wght" else axis.default_value
            if not subset.pin_axis_location(original, axis.tag, value):
                raise ValueError("Font unavailable for this weight.")
        # Subset before shaping so CID values refer to the final glyph order.
        data = subset.subset(original).blob.data
        if original.axis_infos:
            # HarfBuzz pins outlines but can retain the variable font's default name.
            tt = TTFont(BytesIO(data))
            style = ("Bold" if weight == 700 else "") + ("Italic" if variant.endswith("i") else "") or "Regular"
            names = {1: family["name"], 2: style, 4: family["name"] + " " + style,
                     6: family["name"].replace(" ", "") + "-" + style, 16: family["name"], 17: style}
            for record in tt["name"].names:
                if record.nameID in names:
                    record.string = names[record.nameID].encode(record.getEncoding(), errors="replace")
            tt["OS/2"].usWeightClass = weight
            out = BytesIO()
            tt.save(out)
            data = out.getvalue()
        self.data = data
        self.font = hb.Font(hb.Face(data))
        self.baseline = family["baseline"]
        self.resource = "CK" + secrets.token_hex(6)
        self.pdf_name = "".join(secrets.choice("ABCDEFGHIJKLMNOPQRSTUVWXYZ") for _ in range(6)) + "+" + (
            self.font.face.get_name(6) or font_id
        )
        self.pages = set()
        self.codes = {}
        self.references = set()

    def finalize(self, document):
        """Map CIDs to both shaped glyphs and their logical source text.

        The same glyph may represent different Unicode sequences in different
        clusters, so the glyph index alone is not a sufficient character code.
        """
        if not self.codes:
            return
        cmap = ["/CIDInit /ProcSet findresource begin 12 dict begin begincmap",
                "/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def",
                "/CMapName /CKUnicode def /CMapType 2 def",
                "1 begincodespacerange <0000> <FFFF> endcodespacerange"]
        glyph_map = bytearray(b"\0\0")
        widths, mappings = [], []
        for (gid, text), cid in self.codes.items():
            glyph_map.extend(gid.to_bytes(2, "big"))
            widths.append(str(round(self.font.get_glyph_h_advance(gid)*1000/self.font.face.upem)))
            mappings.append(f"<{cid:04x}> <{text.encode('utf-16-be').hex()}>")
        for i in range(0, len(mappings), 100):
            batch = mappings[i:i+100]
            cmap.extend([f"{len(batch)} beginbfchar", *batch, "endbfchar"])
        cmap.append("endcmap CMapName currentdict /CMap defineresource pop end end")

        def stream(data):
            ref = document.get_new_xref()
            document.update_object(ref, "<<>>")
            document.update_stream(ref, data)
            return f"{ref} 0 R"

        glyph_ref = stream(bytes(glyph_map))
        unicode_ref = stream("\n".join(cmap).encode("ascii"))
        for ref in self.references:
            descendant = int(re.search(r"\d+", document.xref_get_key(ref, "DescendantFonts")[1])[0])
            descriptor = int(document.xref_get_key(descendant, "FontDescriptor")[1].split()[0])
            document.xref_set_key(descriptor, "FontName", "/" + self.pdf_name)
            for font in (ref, descendant):
                document.xref_set_key(font, "BaseFont", "/" + self.pdf_name)
            document.xref_set_key(descendant, "CIDToGIDMap", glyph_ref)
            document.xref_set_key(descendant, "W", "[1 [" + " ".join(widths) + "]]")
            document.xref_set_key(ref, "ToUnicode", unicode_ref)


    def shape(self, text, size, spacing):
        glyphs, advance = [], 0
        scale = size / self.font.face.upem
        # Guess the script per word so a Latin prefix never disables Indic shaping.
        for word in re.findall(r"[\u0900-\u0d7f\u200c\u200d]+|[^\u0900-\u0d7f\u200c\u200d\s]+|\s+", text):
            buf = hb.Buffer()
            buf.add_str(word)
            buf.guess_segment_properties()
            hb.shape(self.font, buf, {"liga": False, "clig": False} if spacing else {})
            starts = sorted({g.cluster for g in buf.glyph_infos})
            ends = dict(zip(starts, starts[1:] + [len(word)]))
            previous = None
            infos = buf.glyph_infos
            for j, (info, pos) in enumerate(zip(infos, buf.glyph_positions)):
                if not info.codepoint:
                    raise ValueError("Unsupported characters. Choose a font for this language.")
                if previous is not None and info.cluster != previous:
                    advance += spacing
                if previous != info.cluster:
                    remaining = word[info.cluster:ends[info.cluster]]
                last = j == len(infos) - 1 or infos[j+1].cluster != info.cluster
                logical = remaining if last else remaining[:1]
                remaining = remaining[len(logical):]
                previous = info.cluster
                glyphs.append((info.codepoint, advance + pos.x_offset * scale, -pos.y_offset * scale, logical))
                advance += pos.x_advance * scale
            advance += spacing
        return glyphs, advance

    def draw(self, page, op):
        size = number(op, "size", 16, 4, 300)
        spacing = number(op, "letterSpacing", 0, 0, 30)
        step = number(op, "lineHeight", 1.35, 1, 4) * size
        opacity = number(op, "opacity", 1, 0, 1)
        x = number(op, "x", 0, -100000, 100000)
        y = number(op, "y", 0, -100000, 100000)
        width = number(op, "width", 200, 1, 100000)
        angle = radians(number(op, "rotation", 0, -36000, 36000))
        align = op.get("align", "left")
        if align not in ("left", "center", "right"):
            raise ValueError("Invalid text formatting (alignment).")
        # The editor transmits exact soft breaks. Other API clients can
        # omit them and get word wrapping measured with the embedded face.
        lines = op.get("lines")
        if lines is None:
            lines = []
            for paragraph in op["text"].split("\n"):
                row, used = "", 0
                for token in re.findall(r"\S+\s*|\s+", paragraph):
                    length = self.shape(token.rstrip(), size, spacing)[1]
                    if row and used + length > width:
                        lines.append(row)
                        row, used = "", 0
                    row += token
                    used += self.shape(token, size, spacing)[1]
                lines.append(row)
        if (not isinstance(lines, list) or len(lines) > 10001 or
                any(not isinstance(row, str) or "\n" in row for row in lines) or
                "".join(lines) != op["text"].replace("\n", "")):
            raise ValueError("Invalid text formatting (lines).")
        height = max(number(op, "height", 1, 1, 1000000), step * len(lines))
        # Convert visual top-left coordinates (including /Rotate and /CropBox)
        # into PDF user space once. Place text upright in the local y-down frame.
        rotation = page.rotation
        derotate = page.derotation_matrix
        if rotation:
            page.set_rotation(0)
        try:
            matrix = pdf.Matrix(cos(angle), sin(angle), -sin(angle), cos(angle), x, y)
            matrix = matrix * derotate * ~page.transformation_matrix
        finally:
            if rotation:
                page.set_rotation(rotation)
        commands = ["q", " ".join(f"{v:.8f}" for v in matrix) + " cm"]
        if opacity < 1:
            state = page._set_opacity(CA=opacity, ca=opacity)
            commands.append(f"/{state} gs")
        if op.get("background", "") != "":
            commands += [color(op["background"]), f"0 0 {width:.5f} {height:.5f} re f"]
        commands.append(color(op.get("color", "#242424")))
        if page.xref not in self.pages:
            self.references.add(page.insert_font(fontname=self.resource, fontbuffer=self.data))
            self.pages.add(page.xref)
        for i, row in enumerate(lines):
            text = row.rstrip()
            if not text:
                continue
            glyphs, length = self.shape(text, size, spacing)
            left = (width - length) * {"left": 0, "center": .5, "right": 1}[align]
            baseline = step * (i + .5) + self.baseline * size
            commands.append(f"BT /{self.resource} {size:.5f} Tf")
            for gid, dx, dy, logical in glyphs:
                cid = self.codes.setdefault((gid, logical or "\u200b"), len(self.codes) + 1)
                if cid > 65535:
                    raise ValueError("Invalid text formatting (too many character codes).")
                if not logical:
                    commands.append("/Span << /ActualText <> >> BDC")
                commands.append(f"1 0 0 -1 {left + dx:.5f} {baseline + dy:.5f} Tm <{cid:04x}> Tj")
                if not logical:
                    commands.append("EMC")
            commands.append("ET")
            for flag, offset in (("underline", .1), ("strike", -.3)):
                if op.get(flag):
                    commands.append(f"{left:.5f} {baseline + size*offset:.5f} {length:.5f} {size*.055:.5f} re f")
        commands.append("Q")
        page.wrap_contents()
        pdf.TOOLS._insert_contents(page, ("\n" + "\n".join(commands) + "\n").encode("ascii"), True)


def prepare(operations):
    chars = defaultdict(set)
    for op in operations:
        if isinstance(op, dict) and op.get("type") in ("text", "textbox") and "fontId" in op:
            key = face_key(op)
            chars[key].update(map(ord, op["text"]))
    return {key: Face(key, codes) for key, codes in chars.items()}
