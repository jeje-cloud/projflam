import React, { useState, useEffect, useMemo } from 'react';
import { useSocket, useSocketStatus } from './context/SocketContext';
import { Canvas } from './components/Canvas';
import { PerformanceMonitor } from './components/PerformanceMonitor';
import { getUserId } from './utils/id';
import './App.css';

type ToolType = 'pen' | 'pencil' | 'highlighter' | 'sparkle' | 'eraser' | 'rectangle' | 'circle' | 'triangle' | 'text' | 'line' | 'arrow' | 'star' | 'bucket';

function App() {
  const [joinedRoom, setJoinedRoom] = useState<string | null>(null);
  const [roomInput, setRoomInput] = useState('');
  const [strokeColor, setStrokeColor] = useState('#000000');
  const [strokeWidth, setStrokeWidth] = useState(5);
  const [tool, setTool] = useState<ToolType>('pen');
  const [canvasSize, setCanvasSize] = useState({ width: 800, height: 600 });
  const [insertText, setInsertText] = useState<string>('');
  
  const socket = useSocket();
  const { isConnected, lastError } = useSocketStatus();
  const userId = useMemo(() => getUserId(), []);

  useEffect(() => {
    if (!socket) return;
    socket.on('resize-canvas', ({ width, height }) => {
        setCanvasSize({ width, height });
    });
    
    // Also listen for init to set initial size
    socket.on('init-room', ({ size }) => {
        if(size) setCanvasSize(size);
    });

    return () => {
        socket.off('resize-canvas');
        socket.off('init-room');
    }
  }, [socket]);

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    if (roomInput.trim()) {
      setJoinedRoom(roomInput.trim());
    }
  };

  const handleUndo = () => {
    if (socket && joinedRoom) {
      socket.emit('undo', { roomId: joinedRoom, userId });
    }
  };

  const handleRedo = () => {
    if (socket && joinedRoom) {
      socket.emit('redo', { roomId: joinedRoom, userId });
    }
  };

  const handleClear = () => {
    if (socket && joinedRoom) {
      if (window.confirm('Are you sure you want to clear the entire canvas?')) {
        socket.emit('clear-canvas', joinedRoom);
      }
    }
  };

  const handleResize = () => {
      if (!socket || !joinedRoom) return;
      const wStr = prompt('Enter new width:', canvasSize.width.toString());
      if (!wStr) return;
      const hStr = prompt('Enter new height:', canvasSize.height.toString());
      if (!hStr) return;
      
      const width = parseInt(wStr);
      const height = parseInt(hStr);
      
      if (width > 0 && height > 0) {
          socket.emit('resize-canvas', { roomId: joinedRoom, width, height });
      }
  };

  const selectTool = (newTool: ToolType) => {
    setTool(newTool);
    switch (newTool) {
      case 'pen':
        setStrokeWidth(5);
        setStrokeColor('#000000');
        break;
      case 'pencil':
        setStrokeWidth(2);
        setStrokeColor('#333333');
        break;
      case 'highlighter':
        setStrokeWidth(20);
        setStrokeColor('#FFF700'); 
        break;
      case 'sparkle':
        setStrokeWidth(10);
        break;
      case 'eraser':
        setStrokeWidth(20);
        break;
      case 'text':
        setStrokeWidth(24);
        break;
      case 'bucket':
        // No width needed really
        break;
      default: // Shapes
        setStrokeWidth(3);
    }
  };

  const handleEmojiClick = (emoji: string) => {
      setTool('text');
      setStrokeWidth(24);
      // We pass a timestamp to force change if same emoji clicked twice
      setInsertText(`${emoji}-${Date.now()}`);
  };

  const tools = [
    { id: 'pen', icon: '🖊️', label: 'Pen' },
    { id: 'pencil', icon: '✏️', label: 'Pencil' },
    { id: 'highlighter', icon: '🖍️', label: 'Highlighter' },
    { id: 'sparkle', icon: '✨', label: 'Sparkle' },
    { id: 'bucket', icon: '🪣', label: 'Fill' },
    { id: 'eraser', icon: '🧼', label: 'Eraser' },
  ];

  const shapes = [
    { id: 'line', icon: '➖', label: 'Line' },
    { id: 'arrow', icon: '➡️', label: 'Arrow' },
    { id: 'rectangle', icon: '⬜', label: 'Rect' },
    { id: 'circle', icon: '⚪', label: 'Circle' },
    { id: 'triangle', icon: '🔺', label: 'Triangle' },
    { id: 'star', icon: '⭐', label: 'Star' },
    { id: 'text', icon: '📝', label: 'Text' },
  ];

  const emojis = ['😀', '😂', '😍', '🤔', '😎', '🔥', '👍', '👎', '❤️', '⭐', '🌈', '🎉', '💡', '✅', '❌', '⚠️'];

  return (
      <div className="app-container">
        {!isConnected && (
            <div style={{
                position: 'fixed', top: 0, left: 0, right: 0,
                background: '#e74c3c', color: 'white', padding: '5px',
                textAlign: 'center', zIndex: 9999
            }}>
                ⚠️ Disconnected: {lastError || 'Connecting...'}
            </div>
        )}
        {!joinedRoom ? (
          <div className="join-screen">
            <div className="join-card">
              <h1>🎨 ProPaint Collab</h1>
              <p>Enter a Room ID to start drawing with friends.</p>
              <form onSubmit={handleJoin} className="join-form">
                <input
                  type="text"
                  placeholder="Room ID (e.g., room1)"
                  value={roomInput}
                  onChange={(e) => setRoomInput(e.target.value)}
                  className="room-input"
                />
                <button type="submit" className="join-button">Enter Studio</button>
              </form>
            </div>
          </div>
        ) : (
          <div className="workspace">
            <aside className="sidebar">
              <div className="sidebar-header">
                <h2>🎨 ProPaint</h2>
                <div className="room-badge">Room: {joinedRoom}</div>
                <div style={{ fontSize: '0.7rem', color: '#7f8c8d', marginTop: '5px' }} title="Your persistent User ID">
                    ID: {userId.slice(0, 8)}...
                </div>
              </div>

              <div className="tool-section">
                <h3>Tools</h3>
                <div className="tool-grid">
                  {tools.map((t) => (
                    <button
                      key={t.id}
                      className={`tool-btn ${tool === t.id ? 'active' : ''}`}
                      onClick={() => selectTool(t.id as ToolType)}
                      title={t.label}
                    >
                      {t.icon}
                    </button>
                  ))}
                </div>
              </div>

              <div className="tool-section">
                <h3>Shapes & Text</h3>
                <div className="tool-grid">
                  {shapes.map((s) => (
                    <button
                      key={s.id}
                      className={`tool-btn ${tool === s.id ? 'active' : ''}`}
                      onClick={() => selectTool(s.id as ToolType)}
                      title={s.label}
                    >
                      {s.icon}
                    </button>
                  ))}
                </div>
              </div>

              <div className="tool-section">
                <h3>Symbols</h3>
                <div className="tool-grid">
                    {emojis.map((e) => (
                        <button
                            key={e}
                            className="tool-btn"
                            onClick={() => handleEmojiClick(e)}
                            style={{ fontSize: '1.2rem' }}
                        >
                            {e}
                        </button>
                    ))}
                </div>
              </div>

              <div className="tool-section">
                <h3>Properties</h3>
                <div className="control-group">
                  <label>Stroke Color</label>
                  <div className="color-picker-wrapper">
                    <input 
                      type="color" 
                      value={strokeColor} 
                      onChange={(e) => setStrokeColor(e.target.value)}
                      disabled={tool === 'eraser'} 
                    />
                    <span className="color-value">{strokeColor}</span>
                  </div>
                </div>
                <div className="control-group">
                  <label>Size: {strokeWidth}px</label>
                  <input 
                    type="range" 
                    min="1" 
                    max="50" 
                    value={strokeWidth} 
                    onChange={(e) => setStrokeWidth(Number(e.target.value))} 
                  />
                </div>
              </div>

              <div className="sidebar-footer">
                <div className="action-buttons">
                    <button onClick={handleResize} title="Resize Canvas">📏 Resize</button>
                    <button onClick={handleClear} className="clear-button" title="Clear Canvas">🗑️ Clear</button>
                </div>
                <div className="action-buttons">
                  <button onClick={handleUndo} title="Undo">↩️ Undo</button>
                  <button onClick={handleRedo} title="Redo">Redo ↪️</button>
                </div>
                <button onClick={() => setJoinedRoom(null)} className="leave-button">Exit Room</button>
              </div>
            </aside>

            <main className="canvas-area">
              <PerformanceMonitor />
              <div className="canvas-shadow-box">
                <Canvas 
                  width={canvasSize.width} 
                  height={canvasSize.height} 
                  roomId={joinedRoom} 
                  strokeColor={strokeColor}
                  strokeWidth={strokeWidth}
                  tool={tool}
                  onResize={(w, h) => setCanvasSize({ width: w, height: h })}
                  textToInsert={insertText}
                  userId={userId}
                />
              </div>
            </main>
          </div>
        )}
      </div>
  );
}

export default App;