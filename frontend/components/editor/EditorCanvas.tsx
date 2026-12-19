"use client";

import { useEffect, useRef, useState } from "react";
import Konva from "konva";
import { Arrow, Circle, Image as KonvaImage, Layer, Line, Rect, Stage, Text, Transformer } from "react-konva";
import type { EditorOp, EditorTool } from "@/components/editor/types";

type Props = {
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
  pageImage,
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

  const currentOps = operations.filter((operation) => operation.page !== undefined);

  useEffect(() => {
    const transformer = transformerRef.current;
    const stage = stageRef.current;
    if (!transformer || !stage) return;
    const node = selectedId ? stage.findOne(`#op-${selectedId}`) : null;
    transformer.nodes(node ? [node] : []);
    transformer.getLayer()?.batchDraw();
  }, [selectedId, operations, zoom]);

  function pointerPoint(): { x: number; y: number } {
    const position = stageRef.current?.getPointerPosition();
    if (!position) return { x: 0, y: 0 };
    return { x: position.x / zoom, y: position.y / zoom };
  }

  function handleDown() {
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
        text: tool === "text" || tool === "textbox" ? "New text" : tool === "note" ? "Note" : undefined,
        color: "#242424",
        stroke: 2,
        opacity: 1,
        fontSize: 16,
        imageIndex: tool === "image" ? 0 : undefined,
      };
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
      onClick: () => !isDraft && onSelect(operation.id),
      onTap: () => !isDraft && onSelect(operation.id),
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
        return (
          <Text
            {...shared}
            key={operation.id}
            x={operation.x * zoom}
            y={operation.y * zoom}
            text={operation.text || "Text"}
            fontSize={(operation.fontSize || 16) * zoom}
            fontFamily={operation.fontFamily || "Arial"}
            fontStyle={`${operation.bold ? "bold " : ""}${operation.italic ? "italic" : ""}`.trim() || "normal"}
            fill={stroke}
            opacity={opacity}
            width={(operation.width || 200) * zoom}
          />
        );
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

  return (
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
          rotateEnabled
          enabledAnchors={["top-left", "top-center", "top-right", "middle-left", "middle-right", "bottom-left", "bottom-center", "bottom-right"]}
          boundBoxFunc={(oldBox, newBox) =>
            newBox.width < 8 || newBox.height < 8 ? oldBox : newBox
          }
        />
      </Layer>
    </Stage>
  );
}
