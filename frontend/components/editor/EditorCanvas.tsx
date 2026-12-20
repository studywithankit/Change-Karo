"use client";

import { useEffect, useRef, useState } from "react";
import Konva from "konva";
import { Arrow, Circle, Image as KonvaImage, Layer, Line, Rect, Stage, Shape, Transformer } from "react-konva";
import type { EditorOp, EditorTool } from "@/components/editor/types";

import { textLayout } from "@/lib/textLayout";
import { fontSpec, loadFont, type Formatting } from "@/lib/fonts";
import { translate, type Language } from "@/lib/i18n";

type Props = {
  language: Language;
  defaultsForText: Formatting;
  pageImage: HTMLImageElement | null;
  pageWidth: number;
  pageHeight: number;
  zoom: number;
  operations: EditorOp[];
  selectedId: string | null;
  tool: EditorTool;
  images: HTMLImageElement[];
  onSelect: (id: string | null) => void;
  onChange: (operation: EditorOp) => void;
  onAdd: (operation: EditorOp) => void;
  onDelete: (id: string) => void;
};

export default function EditorCanvas({
  language, defaultsForText, pageImage,
  pageWidth,
  pageHeight,
  zoom,
  operations,
  selectedId,
  tool,
  images,
  onSelect,
  onChange,
  onAdd,
  onDelete,
}: Props) {
  const stageRef = useRef<Konva.Stage | null>(null);
  const transformerRef = useRef<Konva.Transformer | null>(null);
  const [draft, setDraft] = useState<EditorOp | null>(null);

  const [editing, setEditing] = useState<string | null>(null);
  useEffect(() => { if (editing !== selectedId) setEditing(null); }, [editing, selectedId]);
  const [fontRevision, refreshFonts] = useState(0);
  const [failed, setFailed] = useState(false);
  const textOps = operations.filter(op => op.type === "text" || op.type === "textbox");
  const editingOp = textOps.find(op => op.id === editing && op.id === selectedId);
  const faceKey = [...new Set(textOps.map(op => fontSpec(op).name))].sort().join(",");
  useEffect(() => {
    let active = true;
    setFailed(false);
    const styles = new Map(textOps.map(op => [fontSpec(op).name, op]));
    for (const style of styles.values()) {
      loadFont(style).then(() => { if (active) refreshFonts(n => n + 1); },
        () => { if (active) setFailed(true); });
    }
    return () => { active = false; };
  }, [faceKey]);

  const currentOps = operations.filter((operation) => operation.page !== undefined);

  useEffect(() => {
    const transformer = transformerRef.current;
    const stage = stageRef.current;
    if (!transformer || !stage) return;
    const node = selectedId ? stage.findOne(`#op-${selectedId}`) : null;
    transformer.nodes(node && !editingOp ? [node] : []);
    transformer.forceUpdate();
    transformer.getLayer()?.batchDraw();
  }, [selectedId, operations, zoom, fontRevision, editingOp]);

  function pointerPoint(): { x: number; y: number } {
    const position = stageRef.current?.getPointerPosition();
    if (!position) return { x: 0, y: 0 };
    return { x: position.x / zoom, y: position.y / zoom };
  }

  function handleDown(event: Konva.KonvaEventObject<Event>) {
    if (event.target !== stageRef.current && tool !== "eraser") {
      const id = event.target.id();
      if (id.startsWith("op-") && ["select", "text", "textbox"].includes(tool)) onSelect(id.slice(3));
      if ((id && ["select", "text", "textbox"].includes(tool)) || event.target.getParent() instanceof Konva.Transformer) return;
    }
    const point = pointerPoint();
    if (tool === "eraser") {
      const position = stageRef.current?.getPointerPosition();
      const hit = position ? stageRef.current?.getIntersection(position) : null;
      const id = hit?.id()?.replace(/^op-/, "");
      if (id) onDelete(id);
      return;
    }
    if (tool === "select") {
      onSelect(null);
      return;
    }
    if (tool === "text" || tool === "textbox" || tool === "note" || tool === "image") {
      const operation: EditorOp = {
        id: `${tool}-${Date.now().toString(36)}`,
        type: tool,
        page: 1,
        x: point.x,
        y: point.y,
        width: tool === "image" ? 180 : tool === "textbox" ? 200 : 160,
        height: tool === "image" ? 120 : tool === "textbox" ? 60 : 30,
        text: tool === "note" ? "Note" : undefined,
        color: "#242424",
        stroke: 2,
        opacity: 1,
        fontSize: 16,
        imageIndex: tool === "image" ? 0 : undefined,
      };
      if (tool === "text" || tool === "textbox") {
        Object.assign(operation, defaultsForText);
        operation.text = language === "hi" && fontSpec(operation).family.language.includes("Hindi")
          ? translate(language, "newText") : "New text";
        operation.width = Math.min(Math.max(operation.width!, operation.fontSize! * 5), Math.max(20, pageWidth - point.x));
      }
      onAdd(operation);
      onSelect(operation.id);
      return;
    }
    setDraft({
      id: `draft-${Date.now().toString(36)}`,
      type: tool,
      page: 1,
      x: point.x,
      y: point.y,
      x2: point.x,
      y2: point.y,
      points: tool === "freehand" ? [point.x, point.y] : undefined,
      color: "#E63946",
      stroke: 3,
      opacity: 1,
    });
  }

  function handleMove() {
    if (!draft) return;
    const point = pointerPoint();
    setDraft((current) =>
      current
        ? {
            ...current,
            x2: point.x,
            y2: point.y,
            points: current.points ? [...current.points, point.x, point.y] : undefined,
          }
        : null,
    );
  }

  function handleUp() {
    if (!draft) return;
    const width = Math.abs((draft.x2 ?? draft.x) - draft.x);
    const height = Math.abs((draft.y2 ?? draft.y) - draft.y);
    const meaningful = draft.type === "freehand" ? (draft.points?.length ?? 0) > 3 : width > 2 || height > 2;
    if (meaningful) {
      const operation: EditorOp = {
        ...draft,
        id: `${draft.type}-${Date.now().toString(36)}`,
        x: Math.min(draft.x, draft.x2 ?? draft.x),
        y: Math.min(draft.y, draft.y2 ?? draft.y),
        width,
        height,
      };
      onAdd(operation);
      onSelect(operation.id);
    }
    setDraft(null);
  }

  function drawOperation(operation: EditorOp, isDraft: boolean) {
    const shared = {
      id: isDraft ? undefined : `op-${operation.id}`,
      draggable: !isDraft && tool === "select",
      onClick: () => !isDraft && tool === "select" && onSelect(operation.id),
      onTap: () => !isDraft && tool === "select" && onSelect(operation.id),
      onDragEnd: (event: { target: Konva.Node }) => {
        onChange({
          ...operation,
          x: event.target.x() / zoom,
          y: event.target.y() / zoom,
        });
      },
      onTransformEnd: (event: { target: Konva.Node }) => {
        const node = event.target;
        onChange({
          ...operation,
          x: node.x() / zoom,
          y: node.y() / zoom,
          width: Math.max(10, (node.width() * node.scaleX()) / zoom),
          height: Math.max(10, (node.height() * node.scaleY()) / zoom),
          rotation: node.rotation(),
        });
        node.scaleX(1);
        node.scaleY(1);
      },
    };

    const stroke = operation.color || "#E63946";
    const strokeWidth = operation.stroke || 2;
    const opacity = operation.opacity ?? 1;
    const x2 = operation.x2 ?? operation.x + (operation.width ?? 100);
    const y2 = operation.y2 ?? operation.y + (operation.height ?? 40);

    switch (operation.type) {
      case "text":
      case "textbox":
      {
        const { rows, font, width, height, style } = textLayout(operation);
        const edit = () => { onSelect(operation.id); setEditing(operation.id); };
        return <Shape {...shared} key={operation.id} onDblClick={edit} onDblTap={edit}
          visible={operation.id !== editingOp?.id}
          x={operation.x * zoom} y={operation.y * zoom} width={width * zoom} height={height * zoom}
          rotation={operation.rotation || 0} opacity={opacity} fill={style.color}
          hitFunc={(context, node) => {
            context.beginPath();
            context.rect(0, 0, node.width(), node.height());
            context.fillStrokeShape(node);
          }}
          sceneFunc={context => {
            // Shape entire runs in the browser, including Indic conjuncts.
            const ctx = context._context;
            ctx.save();
            ctx.scale(zoom, zoom);
            if (style.background) {
              ctx.fillStyle = style.background;
              ctx.fillRect(0, 0, width, height);
            }
            ctx.font = font;
            ctx.letterSpacing = style.letterSpacing + "px";
            ctx.textBaseline = "alphabetic";
            ctx.fillStyle = style.color;
            for (const { text, left, length, y } of rows) {
              ctx.fillText(text, left, y);
              const size = style.fontSize;
              if (style.underline) ctx.fillRect(left, y + size * .1, length, size * .055);
              if (style.strike) ctx.fillRect(left, y - size * .3, length, size * .055);
            }
            ctx.restore();
          }}
        />;
      }
      case "note":
        return (
          <Rect
            {...shared}
            key={operation.id}
            x={operation.x * zoom}
            y={operation.y * zoom}
            width={(operation.width || 40) * zoom}
            height={(operation.height || 40) * zoom}
            fill="#FFE9A8"
            stroke="#C9A227"
            strokeWidth={1}
            cornerRadius={4}
          />
        );
      case "rect":
        return (
          <Rect
            {...shared}
            key={operation.id}
            x={Math.min(operation.x, x2) * zoom}
            y={Math.min(operation.y, y2) * zoom}
            width={Math.abs(x2 - operation.x) * zoom}
            height={Math.abs(y2 - operation.y) * zoom}
            stroke={stroke}
            strokeWidth={strokeWidth}
            opacity={opacity}
            dash={isDraft ? [5, 4] : undefined}
          />
        );
      case "highlight":
        return (
          <Rect
            {...shared}
            key={operation.id}
            x={Math.min(operation.x, x2) * zoom}
            y={Math.min(operation.y, y2) * zoom}
            width={Math.abs(x2 - operation.x) * zoom}
            height={Math.abs(y2 - operation.y) * zoom}
            fill="#FFE066"
            opacity={0.45}
          />
        );
      case "line":
        return (
          <Line
            {...shared}
            key={operation.id}
            points={[operation.x * zoom, operation.y * zoom, x2 * zoom, y2 * zoom]}
            stroke={stroke}
            strokeWidth={strokeWidth}
            opacity={opacity}
          />
        );
      case "arrow":
        return (
          <Arrow
            {...shared}
            key={operation.id}
            points={[operation.x * zoom, operation.y * zoom, x2 * zoom, y2 * zoom]}
            stroke={stroke}
            fill={stroke}
            strokeWidth={strokeWidth}
            pointerLength={10 * zoom}
            pointerWidth={10 * zoom}
            opacity={opacity}
          />
        );
      case "circle":
        return (
          <Circle
            {...shared}
            key={operation.id}
            x={Math.min(operation.x, x2) * zoom}
            y={Math.min(operation.y, y2) * zoom}
            radius={Math.max(4, Math.abs(x2 - operation.x) * zoom / 2)}
            stroke={stroke}
            strokeWidth={strokeWidth}
            opacity={opacity}
          />
        );
      case "freehand":
        return (
          <Line
            {...shared}
            key={operation.id}
            points={(operation.points || []).map((value) => value * zoom)}
            stroke={stroke}
            strokeWidth={strokeWidth}
            tension={0.4}
            lineCap="round"
            opacity={opacity}
          />
        );
      case "image": {
        const image = images[operation.imageIndex ?? 0] ?? null;
        if (!image) return null;
        return (
          <KonvaImage
            {...shared}
            key={operation.id}
            image={image}
            x={operation.x * zoom}
            y={operation.y * zoom}
            width={(operation.width || 180) * zoom}
            height={(operation.height || 120) * zoom}
            rotation={operation.rotation || 0}
            opacity={opacity}
          />
        );
      }
      default:
        return null;
    }
  }

  const inline = editingOp && textLayout(editingOp);
  const ink = inline?.style.color || "#242424";
  const lightInk = [1, 3, 5].reduce((sum, i, j) => sum + parseInt(ink.slice(i, i+2), 16)*[.299,.587,.114][j],0) > 145;
  return (
    <div className="relative">
    <Stage
      ref={stageRef}
      width={pageWidth * zoom}
      height={pageHeight * zoom}
      onMouseDown={handleDown}
      onTouchStart={handleDown}
      onMouseMove={handleMove}
      onTouchMove={handleMove}
      onMouseUp={handleUp}
      onTouchEnd={handleUp}
      style={{ cursor: tool === "select" ? "default" : "crosshair" }}
    >
      <Layer listening={false}>
        {pageImage && (
          <KonvaImage image={pageImage} x={0} y={0} width={pageWidth * zoom} height={pageHeight * zoom} />
        )}
      </Layer>
      <Layer>
        {currentOps.map((operation) => drawOperation(operation, false))}
        {draft && drawOperation({ ...draft, page: 1 }, true)}
        <Transformer
          ref={transformerRef}
          flipEnabled={false} borderStroke="#2563eb" anchorStroke="#2563eb" anchorSize={11}
          rotateEnabled
          enabledAnchors={["top-left", "top-center", "top-right", "middle-left", "middle-right", "bottom-left", "bottom-center", "bottom-right"]}
          boundBoxFunc={(oldBox, newBox) =>
            newBox.width < 8 || newBox.height < 8 ? oldBox : newBox
          }
        />
      </Layer>
    </Stage>
    {failed && <span className="absolute left-0 top-0 bg-danger p-1 text-white" role="alert">{translate(language, "unavailable")}</span>}
    {editingOp && inline && <textarea data-edit-text autoFocus aria-label={translate(language, "text")}
      value={editingOp.text ?? ""} onFocus={event => event.target.select()} maxLength={10000}
      onChange={event => onChange({ ...editingOp, text: event.target.value })}
      onBlur={() => setEditing(null)}
      onKeyDown={event => {
        if (event.key === "Escape" && !event.nativeEvent.isComposing) { event.stopPropagation(); setEditing(null); }
      }}
      style={{ ...inline.css, position: "absolute", left: editingOp.x * zoom, top: editingOp.y * zoom,
        transformOrigin: "top left", transform: `scale(${zoom}) rotate(${editingOp.rotation ?? 0}deg)`,
        width: inline.width, height: inline.height + 3, padding: 0, margin: 0, border: 0, resize: "none",
        fontSize: inline.style.fontSize, lineHeight: inline.style.lineHeight, letterSpacing: inline.style.letterSpacing,
        textAlign: inline.style.align, color: ink, background: lightInk ? "#191b20" : "#fff",
        textDecoration: [inline.style.underline && "underline", inline.style.strike && "line-through"].filter(Boolean).join(" "),
        overflowWrap: "anywhere", outline: "2px solid #2563eb", fontOpticalSizing: "none" }} />}
    </div>
  );
}
