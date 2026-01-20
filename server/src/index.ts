import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import cors from 'cors';

const app = express();
app.use(cors());

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*", // Allow all origins for now
    methods: ["GET", "POST"]
  }
});

const PORT = process.env.PORT || 3001;

interface Point {
  x: number;
  y: number;
}

interface DrawLineProps {
  prevPoint: Point | null;
  currentPoint: Point;
  color: string;
  width: number;
  tool: 'pen' | 'pencil' | 'highlighter' | 'sparkle' | 'eraser' | 'rectangle' | 'circle' | 'triangle' | 'text' | 'line' | 'arrow' | 'star' | 'bucket';
  text?: string;
  userId?: string;
  timestamp?: number;
}

interface DrawBatch {
  roomId: string;
  actions: DrawLineProps[];
}

interface DrawEvent extends DrawLineProps {
  roomId: string;
}

interface CanvasSize {
  width: number;
  height: number;
}

// Store drawing history per room
const roomDrawings: Record<string, DrawLineProps[]> = {};
// Redo stack is now per-room AND per-user: roomRedoStack[roomId][userId] = Action[]
const roomRedoStack: Record<string, Record<string, DrawLineProps[]>> = {};
const roomSizes: Record<string, CanvasSize> = {};

io.on('connection', (socket) => {
  console.log('User connected:', socket.id);

  socket.on('join-room', (roomId: string) => {
    socket.join(roomId);
    console.log(`User ${socket.id} joined room ${roomId}`);
    
    if (!roomDrawings[roomId]) roomDrawings[roomId] = [];
    if (!roomRedoStack[roomId]) roomRedoStack[roomId] = {};
    if (!roomRedoStack[roomId][socket.id]) roomRedoStack[roomId][socket.id] = [];
    
    if (!roomSizes[roomId]) roomSizes[roomId] = { width: 800, height: 600 };

    // Send existing drawing history and size to the user who just joined
    socket.emit('init-room', {
      history: roomDrawings[roomId],
      size: roomSizes[roomId]
    });
  });

  socket.on('leave-room', (roomId: string) => {
    socket.leave(roomId);
    console.log(`User ${socket.id} left room ${roomId}`);
    // Optional: Clear redo stack on leave? Maybe keep it for session persistence if they reconnect.
    // For now, we leave it.
  });

  socket.on('draw-line', ({ prevPoint, currentPoint, color, width, roomId, tool, text, userId }: DrawEvent) => {
    if (!roomId) return;

    if (!roomDrawings[roomId]) roomDrawings[roomId] = [];
    
    // New action clears the USER's redo stack
    // Use the persistent userId if available, else socket.id
    const effectiveUserId = userId || socket.id;

    if (!roomRedoStack[roomId]) roomRedoStack[roomId] = {};
    roomRedoStack[roomId][effectiveUserId] = [];

    const action: DrawLineProps = { 
        prevPoint, 
        currentPoint, 
        color, 
        width, 
        tool, 
        text,
        userId: effectiveUserId,
        timestamp: Date.now()
    };
    
    roomDrawings[roomId].push(action);

    // Broadcast to room
    socket.to(roomId).emit('draw-line', action);
  });

  socket.on('draw-batch', ({ roomId, actions }: DrawBatch) => {
    console.log(`Received batch for room ${roomId} with ${actions?.length} actions from ${socket.id}`);
    if (!roomId || !actions || actions.length === 0) return;
    
    // Safety limit: Prevent massive payloads
    if (actions.length > 500) {
        console.warn(`Batch too large from ${socket.id}: ${actions.length} items. Truncating.`);
        actions = actions.slice(0, 500);
    }

    if (!roomDrawings[roomId]) roomDrawings[roomId] = [];

    // Clear redo stack on new action
    // We assume batch comes from one user. Take first userId or socket.id
    const firstAction = actions[0];
    const effectiveUserId = firstAction.userId || socket.id;

    if (!roomRedoStack[roomId]) roomRedoStack[roomId] = {};
    roomRedoStack[roomId][effectiveUserId] = [];

    const timestamp = Date.now();
    const enrichedActions = actions.map((a, index) => ({
        ...a,
        userId: a.userId || effectiveUserId, // Ensure userId is present
        timestamp: timestamp + index
    }));

    roomDrawings[roomId].push(...enrichedActions);

    // Broadcast the batch efficiently to other clients
    console.log(`Broadcasting batch to room ${roomId}`);
    socket.to(roomId).emit('draw-batch', enrichedActions);
  });

  socket.on('undo', (data: string | { roomId: string, userId: string }) => {
    let roomId: string;
    let userId: string;

    if (typeof data === 'string') {
        roomId = data;
        userId = socket.id;
    } else {
        roomId = data.roomId;
        userId = data.userId || socket.id;
    }

    console.log(`Undo request in room ${roomId} from User: ${userId} (Socket: ${socket.id})`);

    if (!roomId || !roomDrawings[roomId] || roomDrawings[roomId].length === 0) return;

    // Find the last action by THIS user
    const history = roomDrawings[roomId];
    let actionIndex = -1;
    
    console.log(`--- DEBUG UNDO ---`);
    console.log(`Requesting User: ${userId}`);
    const lastItems = history.slice(-3);
    console.log(`Last 3 history items:`, lastItems.map(h => ({ tool: h.tool, user: h.userId })));

    for (let i = history.length - 1; i >= 0; i--) {
        if (history[i].userId === userId) {
            actionIndex = i;
            break;
        }
    }

    if (actionIndex !== -1) {
      const actionToUndo = history.splice(actionIndex, 1)[0];
      
      if (!roomRedoStack[roomId]) roomRedoStack[roomId] = {};
      if (!roomRedoStack[roomId][userId]) roomRedoStack[roomId][userId] = [];
      
      roomRedoStack[roomId][userId].push(actionToUndo);
      
      // Broadcast new state to EVERYONE in the room
      io.to(roomId).emit('canvas-state', roomDrawings[roomId]);
    }
  });

  socket.on('redo', (data: string | { roomId: string, userId: string }) => {
    let roomId: string;
    let userId: string;

    if (typeof data === 'string') {
        roomId = data;
        userId = socket.id;
    } else {
        roomId = data.roomId;
        userId = data.userId || socket.id;
    }

    if (!roomId || !roomRedoStack[roomId] || !roomRedoStack[roomId][userId]) return;

    const stack = roomRedoStack[roomId][userId];
    if (stack.length === 0) return;

    const actionToRedo = stack.pop();
    if (actionToRedo) {
      const newAction = { ...actionToRedo, timestamp: Date.now() };
      roomDrawings[roomId].push(newAction);
      
      // Broadcast new state to EVERYONE in the room
      io.to(roomId).emit('canvas-state', roomDrawings[roomId]);
    }
  });

  socket.on('clear-canvas', (roomId: string) => {
    if (!roomId) return;
    roomDrawings[roomId] = [];
    roomRedoStack[roomId] = {}; // Clear everyone's redo stack? Or just the clearer? 
    // Clearing canvas is a destructive global event. Reset everything.
    io.to(roomId).emit('clear-canvas');
  });

  socket.on('resize-canvas', ({ roomId, width, height }: { roomId: string, width: number, height: number }) => {
    if (!roomId) return;
    roomSizes[roomId] = { width, height };
    io.to(roomId).emit('resize-canvas', { width, height });
  });

  socket.on('ping', () => {
    socket.emit('pong');
  });

  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id);
  });
});

server.listen(PORT, () => {
  console.log(`SERVER_RUNNING: Server is running on port ${PORT}`);
});