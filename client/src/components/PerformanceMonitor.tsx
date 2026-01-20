import React, { useEffect, useState } from 'react';
import { useSocket } from '../context/SocketContext';

export const PerformanceMonitor: React.FC = () => {
  const socket = useSocket();
  const [fps, setFps] = useState(0);
  const [ping, setPing] = useState(0);

  // Measure FPS
  useEffect(() => {
    let lastTime = performance.now();
    let frames = 0;
    let requestRef: number;

    const loop = () => {
      const now = performance.now();
      frames++;
      if (now - lastTime >= 1000) {
        setFps(frames);
        frames = 0;
        lastTime = now;
      }
      requestRef = requestAnimationFrame(loop);
    };

    requestRef = requestAnimationFrame(loop);

    return () => cancelAnimationFrame(requestRef);
  }, []);

  // Measure Latency
  useEffect(() => {
    if (!socket) return;

    const interval = setInterval(() => {
      const start = performance.now();
      socket.emit('ping');
      
      const handlePong = () => {
        const end = performance.now();
        setPing(Math.round(end - start));
        socket.off('pong', handlePong); // Clean up listener
      };

      socket.on('pong', handlePong);
    }, 2000); // Check every 2 seconds

    return () => clearInterval(interval);
  }, [socket]);

  return (
    <div style={{
      position: 'fixed',
      top: 10,
      right: 10,
      background: 'rgba(0,0,0,0.7)',
      color: '#0f0',
      padding: '5px 10px',
      borderRadius: '4px',
      fontSize: '12px',
      fontFamily: 'monospace',
      pointerEvents: 'none'
    }}>
      <div>FPS: {fps}</div>
      <div>Ping: {ping}ms</div>
    </div>
  );
};
