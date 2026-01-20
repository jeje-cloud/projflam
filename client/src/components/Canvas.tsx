import React, { useEffect, useRef, useState } from 'react';
import { useSocket } from '../context/SocketContext';
import { DrawLineProps, Point, DrawBatch } from '../types';

interface CanvasProps {
  width: number;
  height: number;
  roomId: string;
  strokeColor: string;
  strokeWidth: number;
  tool: 'pen' | 'pencil' | 'highlighter' | 'sparkle' | 'eraser' | 'rectangle' | 'circle' | 'triangle' | 'text' | 'line' | 'arrow' | 'star' | 'bucket';
  onResize?: (width: number, height: number) => void;
  textToInsert?: string;
  userId: string;
}

export const Canvas: React.FC<CanvasProps> = ({
  width,
  height,
  roomId,
  strokeColor,
  strokeWidth,
  tool,
  onResize,
  textToInsert,
  userId
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const tempCanvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [startPoint, setStartPoint] = useState<Point | null>(null);
  
  // Text Box State
  const [textBox, setTextBox] = useState<{ x: number, y: number, value: string, visible: boolean }>({
      x: 0, y: 0, value: '', visible: false
  });

  // Batching Refs
  const batchBuffer = useRef<DrawLineProps[]>([]);
  const batchTimeout = useRef<number | null>(null);

  const socket = useSocket();

  const flushBuffer = () => {
    if (batchBuffer.current.length > 0 && socket && roomId) {
      console.log('Flushing batch', batchBuffer.current.length);
      socket.emit('draw-batch', { roomId, actions: batchBuffer.current });
      batchBuffer.current = [];
    }
    if (batchTimeout.current) {
      clearTimeout(batchTimeout.current);
      batchTimeout.current = null;
    }
  };

  // Helper: Hex to RGBA
  const hexToRgb = (hex: string) => {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result ? {
      r: parseInt(result[1], 16),
      g: parseInt(result[2], 16),
      b: parseInt(result[3], 16)
    } : { r: 0, g: 0, b: 0 };
  }

  // Flood Fill Algorithm
  const floodFill = (ctx: CanvasRenderingContext2D, startX: number, startY: number, fillColor: string) => {
    const imageData = ctx.getImageData(0, 0, width, height);
    const data = imageData.data;
    const { r: fr, g: fg, b: fb } = hexToRgb(fillColor);
    
    const stack = [[Math.round(startX), Math.round(startY)]];
    const startPos = (Math.round(startY) * width + Math.round(startX)) * 4;
    const startR = data[startPos];
    const startG = data[startPos + 1];
    const startB = data[startPos + 2];
    const startA = data[startPos + 3];

    // If color is same, return
    if (startR === fr && startG === fg && startB === fb && startA === 255) return;

    const matchStartColor = (pos: number) => {
      return data[pos] === startR && data[pos + 1] === startG && data[pos + 2] === startB && data[pos + 3] === startA;
    };

    const colorPixel = (pos: number) => {
      data[pos] = fr;
      data[pos + 1] = fg;
      data[pos + 2] = fb;
      data[pos + 3] = 255; // Alpha
    };

    while (stack.length) {
      let [x, y] = stack.pop()!;
      let pos = (y * width + x) * 4;

      if (x < 0 || x >= width || y < 0 || y >= height) continue;
      
      while (y >= 0 && matchStartColor(pos)) {
        y--;
        pos -= width * 4;
      }
      pos += width * 4;
      y++;

      let reachLeft = false;
      let reachRight = false;

      while (y < height && matchStartColor(pos)) {
        colorPixel(pos);

        if (x > 0) {
          if (matchStartColor(pos - 4)) {
            if (!reachLeft) {
              stack.push([x - 1, y]);
              reachLeft = true;
            }
          } else if (reachLeft) {
            reachLeft = false;
          }
        }

        if (x < width - 1) {
          if (matchStartColor(pos + 4)) {
            if (!reachRight) {
              stack.push([x + 1, y]);
              reachRight = true;
            }
          } else if (reachRight) {
            reachRight = false;
          }
        }

        y++;
        pos += width * 4;
      }
    }
    ctx.putImageData(imageData, 0, 0);
  };

  // Handle external text insertion (e.g. from sidebar emoji)
  useEffect(() => {
      if (textToInsert && textBox.visible) {
          const text = textToInsert.split('-')[0]; // remove timestamp
          setTextBox(prev => ({ ...prev, value: prev.value + text }));
      }
  }, [textToInsert]);

  useEffect(() => {
    if (!socket || !roomId) return;

    const ctx = canvasRef.current?.getContext('2d');
    const tempCtx = tempCanvasRef.current?.getContext('2d');

    if (ctx) ctx.clearRect(0, 0, width, height);
    if (tempCtx) tempCtx.clearRect(0, 0, width, height);

    const handleJoin = () => {
      console.log(`Joining room ${roomId}`);
      socket.emit('join-room', roomId);
    };

    handleJoin();
    socket.on('connect', handleJoin);

    socket.on('init-room', ({ history, size }: { history: DrawLineProps[], size: { width: number, height: number } }) => {
        if (onResize && (size.width !== width || size.height !== height)) {
            onResize(size.width, size.height);
        }
        if (ctx) {
             ctx.clearRect(0, 0, size.width, size.height);
             history.forEach((action) => drawAction(ctx, action));
        }
    });

    socket.on('canvas-state', (history: DrawLineProps[]) => {
      if (!ctx) return;
      ctx.clearRect(0, 0, width, height);
      history.forEach((action) => drawAction(ctx, action));
    });

    socket.on('draw-line', (data: DrawLineProps) => {
      if (!ctx) return;
      drawAction(ctx, data);
    });

    socket.on('draw-batch', (actions: DrawLineProps[]) => {
      console.log('Received batch', actions.length);
      if (!ctx) return;
      actions.forEach(action => drawAction(ctx, action));
    });

    socket.on('clear-canvas', () => {
      if (!ctx) return;
      ctx.clearRect(0, 0, width, height);
    });
    
    socket.on('resize-canvas', ({ width: newW, height: newH }) => {
        if (onResize) onResize(newW, newH);
    });

    return () => {
      socket.off('connect', handleJoin);
      socket.off('init-room');
      socket.off('canvas-state');
      socket.off('draw-line');
      socket.off('clear-canvas');
      socket.off('resize-canvas');
      socket.emit('leave-room', roomId);
    };
  }, [socket, roomId, width, height]);

  const commitText = () => {
      if (!textBox.value.trim()) {
          setTextBox({ ...textBox, visible: false });
          return;
      }

      const ctx = canvasRef.current?.getContext('2d');
      if (ctx) {
          const action: DrawLineProps = {
             prevPoint: { x: textBox.x, y: textBox.y }, 
             currentPoint: { x: textBox.x, y: textBox.y }, 
             color: strokeColor, 
             width: strokeWidth, 
             tool: 'text', 
             text: textBox.value,
             userId
          };
          drawAction(ctx, action);
          batchBuffer.current.push(action);
          flushBuffer();
      }
      setTextBox({ ...textBox, visible: false, value: '' });
  };

  const drawAction = (ctx: CanvasRenderingContext2D, action: DrawLineProps) => {
    const { prevPoint, currentPoint, color, width: strokeW, tool, text } = action;
    const start = prevPoint ?? currentPoint;
    const end = currentPoint;

    if (tool === 'bucket') {
        floodFill(ctx, end.x, end.y, color);
        return;
    }

    ctx.beginPath();
    ctx.lineWidth = strokeW;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.globalAlpha = 1.0;

    if (tool === 'eraser') {
      ctx.strokeStyle = '#FFFFFF';
    } else if (tool === 'highlighter') {
      ctx.globalAlpha = 0.3;
      ctx.lineCap = 'square';
    }

    switch (tool) {
      case 'line':
        ctx.moveTo(start.x, start.y);
        ctx.lineTo(end.x, end.y);
        ctx.stroke();
        break;
      case 'arrow': {
        const angle = Math.atan2(end.y - start.y, end.x - start.x);
        const headLen = strokeW * 3;
        ctx.moveTo(start.x, start.y);
        ctx.lineTo(end.x, end.y);
        ctx.stroke();
        
        ctx.beginPath();
        ctx.moveTo(end.x, end.y);
        ctx.lineTo(end.x - headLen * Math.cos(angle - Math.PI / 6), end.y - headLen * Math.sin(angle - Math.PI / 6));
        ctx.lineTo(end.x - headLen * Math.cos(angle + Math.PI / 6), end.y - headLen * Math.sin(angle + Math.PI / 6));
        ctx.closePath();
        ctx.fill();
        break;
      }
      case 'rectangle':
        ctx.strokeRect(start.x, start.y, end.x - start.x, end.y - start.y);
        break;
      case 'circle': {
        const radius = Math.sqrt(Math.pow(end.x - start.x, 2) + Math.pow(end.y - start.y, 2));
        ctx.beginPath();
        ctx.arc(start.x, start.y, radius, 0, 2 * Math.PI);
        ctx.stroke();
        break;
      }
      case 'triangle':
        ctx.beginPath();
        ctx.moveTo(start.x + (end.x - start.x) / 2, start.y); 
        ctx.lineTo(start.x, end.y); 
        ctx.lineTo(end.x, end.y); 
        ctx.closePath();
        ctx.stroke();
        break;
      case 'star': {
        const outerRadius = Math.sqrt(Math.pow(end.x - start.x, 2) + Math.pow(end.y - start.y, 2));
        const innerRadius = outerRadius / 2;
        const cx = start.x;
        const cy = start.y;
        const spikes = 5;
        
        ctx.beginPath();
        for(let i=0; i<spikes*2; i++){
            const r = (i%2 === 0) ? outerRadius : innerRadius;
            const currX = cx + Math.cos(i*Math.PI/spikes - Math.PI/2) * r;
            const currY = cy + Math.sin(i*Math.PI/spikes - Math.PI/2) * r;
            if(i===0) ctx.moveTo(currX, currY);
            else ctx.lineTo(currX, currY);
        }
        ctx.closePath();
        ctx.stroke();
        break;
      }
      case 'text':
        if (text) {
          ctx.font = `${strokeW * 2}px Arial`;
          ctx.textBaseline = 'top';
          ctx.fillText(text, end.x, end.y);
        }
        break;
      case 'sparkle':
        ctx.globalAlpha = 0.1;
        ctx.moveTo(start.x, start.y);
        ctx.lineTo(end.x, end.y);
        ctx.stroke();
        
        ctx.globalAlpha = 1.0;
        for (let i = 0; i < 3; i++) {
          const x = end.x + (Math.random() - 0.5) * strokeW * 2;
          const y = end.y + (Math.random() - 0.5) * strokeW * 2;
          const size = Math.random() * (strokeW / 2);
          ctx.fillStyle = `hsl(${Math.random() * 360}, 100%, 50%)`;
          ctx.beginPath();
          ctx.arc(x, y, size, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      default: // pen, pencil, eraser, highlighter
        ctx.moveTo(start.x, start.y);
        ctx.lineTo(end.x, end.y);
        ctx.stroke();
        break;
    }
    
    ctx.globalAlpha = 1.0;
  };

  const getPointFromEvent = (e: React.MouseEvent | React.TouchEvent): Point | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;

    const rect = canvas.getBoundingClientRect();
    let clientX, clientY;

    if ('touches' in e) {
      if (e.touches.length === 0) return null;
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    } else {
      clientX = (e as React.MouseEvent).clientX;
      clientY = (e as React.MouseEvent).clientY;
    }

    return {
      x: clientX - rect.left,
      y: clientY - rect.top,
    };
  };

  const getCursor = () => {
    switch (tool) {
      case 'eraser': return 'url("data:image/svg+xml;utf8,<svg xmlns=\'http://www.w3.org/2000/svg\' width=\'32\' height=\'32\' style=\'font-size: 24px\'><text y=\'20\'>🧼</text></svg>") 12 12, auto';
      case 'pencil': return 'url("data:image/svg+xml;utf8,<svg xmlns=\'http://www.w3.org/2000/svg\' width=\'32\' height=\'32\' style=\'font-size: 24px\'><text y=\'20\'>✏️</text></svg>") 0 20, auto';
      case 'pen': return 'url("data:image/svg+xml;utf8,<svg xmlns=\'http://www.w3.org/2000/svg\' width=\'32\' height=\'32\' style=\'font-size: 24px\'><text y=\'20\'>🖊️</text></svg>") 0 20, auto';
      case 'highlighter': return 'url("data:image/svg+xml;utf8,<svg xmlns=\'http://www.w3.org/2000/svg\' width=\'32\' height=\'32\' style=\'font-size: 24px\'><text y=\'20\'>🖍️</text></svg>") 0 20, auto';
      case 'sparkle': return 'url("data:image/svg+xml;utf8,<svg xmlns=\'http://www.w3.org/2000/svg\' width=\'32\' height=\'32\' style=\'font-size: 24px\'><text y=\'20\'>✨</text></svg>") 12 12, auto';
      case 'bucket': return 'url("data:image/svg+xml;utf8,<svg xmlns=\'http://www.w3.org/2000/svg\' width=\'32\' height=\'32\' style=\'font-size: 24px\'><text y=\'20\'>🪣</text></svg>") 0 20, auto';
      case 'text': return 'text';
      case 'rectangle':
      case 'circle':
      case 'triangle':
      case 'line':
      case 'arrow':
      case 'star':
        return 'crosshair';
      default: return 'default';
    }
  };

  const startDrawing = (e: React.MouseEvent | React.TouchEvent) => {
    const point = getPointFromEvent(e);
    if (!point) return;

    // Handle Text Tool Start
    if (tool === 'text') {
        // If box is already open, commit it first
        if (textBox.visible) {
            commitText();
            return;
        }
        setTextBox({ x: point.x, y: point.y, value: '', visible: true });
        return;
    }

    if (tool === 'bucket') {
        const ctx = canvasRef.current?.getContext('2d');
        if (ctx) {
            floodFill(ctx, point.x, point.y, strokeColor);
            const action: DrawLineProps = {
                prevPoint: point,
                currentPoint: point,
                color: strokeColor,
                width: 0,
                tool,
                userId
            };
            batchBuffer.current.push(action);
            flushBuffer();
        }
        return;
    }

    setIsDrawing(true);
    setStartPoint(point);
  };

  const draw = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawing || !startPoint) return; 
    
    const currentPoint = getPointFromEvent(e);
    if (!currentPoint) return;

    const ctx = canvasRef.current?.getContext('2d');
    const tempCtx = tempCanvasRef.current?.getContext('2d');
    
    if (!ctx || !tempCtx) return;

    const isShape = ['rectangle', 'circle', 'triangle', 'line', 'arrow', 'star'].includes(tool);

    if (isShape) {
      tempCtx.clearRect(0, 0, width, height);
      drawAction(tempCtx, {
        prevPoint: startPoint,
        currentPoint,
        color: strokeColor,
        width: strokeWidth,
        tool
      });
    } else {
      const action: DrawLineProps = {
        prevPoint: startPoint, 
        currentPoint,
        color: strokeColor,
        width: strokeWidth,
        tool,
        userId
      };
      
      drawAction(ctx, action);

      // Batching for network optimization
      batchBuffer.current.push(action);
      if (!batchTimeout.current) {
          batchTimeout.current = window.setTimeout(flushBuffer, 30);
      }
      
      setStartPoint(currentPoint);
    }
  };

  const stopDrawing = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawing || !startPoint) return;
    setIsDrawing(false);
    
    const currentPoint = getPointFromEvent(e) || startPoint;
    const isShape = ['rectangle', 'circle', 'triangle', 'line', 'arrow', 'star'].includes(tool);

    if (isShape) {
       const ctx = canvasRef.current?.getContext('2d');
       const tempCtx = tempCanvasRef.current?.getContext('2d');
       
       if (ctx && tempCtx) {
         tempCtx.clearRect(0, 0, width, height); 
         
         const action: DrawLineProps = {
            prevPoint: startPoint,
            currentPoint,
            color: strokeColor,
            width: strokeWidth,
            tool,
            userId
         };

         drawAction(ctx, action);
         batchBuffer.current.push(action);
         flushBuffer();
       }
    } else {
        // Ensure any pending points from mousemove are sent
        flushBuffer();
    }

    setStartPoint(null);
  };

  return (
    <div style={{ position: 'relative', width, height, border: '1px solid black', backgroundColor: 'white', overflow: 'hidden' }}>
      <canvas
        ref={canvasRef}
        width={width}
        height={height}
        style={{ position: 'absolute', top: 0, left: 0, zIndex: 1 }}
      />
      <canvas
        ref={tempCanvasRef}
        width={width}
        height={height}
        style={{ 
          position: 'absolute', 
          top: 0, 
          left: 0, 
          zIndex: 2, 
          touchAction: 'none', 
          cursor: getCursor()
        }}
        onMouseDown={startDrawing}
        onMouseUp={stopDrawing}
        onMouseLeave={stopDrawing}
        onMouseMove={draw}
        onTouchStart={startDrawing}
        onTouchEnd={stopDrawing}
        onTouchMove={draw}
      />
      
      {textBox.visible && (
          <div style={{
              position: 'absolute',
              top: textBox.y,
              left: textBox.x,
              zIndex: 3,
              display: 'flex',
              flexDirection: 'column',
              gap: '2px'
          }}>
              <textarea
                autoFocus
                value={textBox.value}
                onChange={(e) => setTextBox(prev => ({ ...prev, value: e.target.value }))}
                onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        commitText();
                    }
                }}
                style={{
                    font: `${strokeWidth * 2}px Arial`,
                    border: '1px dashed #333',
                    background: 'rgba(255,255,255,0.8)',
                    padding: '2px',
                    minWidth: '100px',
                    minHeight: '30px',
                    outline: 'none',
                    resize: 'both'
                }}
              />
              <button 
                onClick={commitText}
                style={{
                    alignSelf: 'flex-end',
                    background: '#2ecc71',
                    color: 'white',
                    border: 'none',
                    borderRadius: '3px',
                    cursor: 'pointer',
                    fontSize: '0.8rem',
                    padding: '2px 5px'
                }}
              >
                  Done
              </button>
          </div>
      )}
    </div>
  );
};