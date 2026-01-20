export interface Point {
  x: number;
  y: number;
}

export interface DrawLineProps {
  prevPoint: Point | null;
  currentPoint: Point;
  color: string;
  width: number;
  tool: 'pen' | 'pencil' | 'highlighter' | 'sparkle' | 'eraser' | 'rectangle' | 'circle' | 'triangle' | 'text' | 'line' | 'arrow' | 'star' | 'bucket';
  text?: string;
  userId?: string;
  timestamp?: number;
}

export interface DrawBatch {
  roomId: string;
  actions: DrawLineProps[];
}

export interface CanvasSize {
  width: number;
  height: number;
}

