export type EditorOpType =
  | "text"
  | "textbox"
  | "rect"
  | "line"
  | "highlight"
  | "freehand"
  | "note"
  | "image"
  | "circle"
  | "arrow";

export type EditorOp = {
  id: string;
  type: EditorOpType;
  page: number;
  x: number;
  y: number;
  x2?: number;
  y2?: number;
  width?: number;
  height?: number;
  points?: number[];
  text?: string;
  color?: string;
  fill?: string;
  opacity?: number;
  stroke?: number;
  fontSize?: number;
  fontFamily?: string;
  fontId?: string;
  underline?: boolean;
  strike?: boolean;
  background?: string;
  align?: "left" | "center" | "right";
  lineHeight?: number;
  letterSpacing?: number;
  bold?: boolean;
  italic?: boolean;
  rotation?: number;
  imageIndex?: number;
};

export type EditorTool = "select" | "eraser" | EditorOpType;

export function newId(): string {
  return Math.random().toString(36).slice(2, 10);
}
