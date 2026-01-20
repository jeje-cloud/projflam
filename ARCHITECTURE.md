# 🏗️ Architecture Overview

## System Design

ProjFlam follows a classic **Client-Server** architecture powered by WebSockets for full-duplex communication.

```mermaid
graph TD
    ClientA[Client A (React)] <-->|Socket.io| Server[Node.js Server]
    ClientB[Client B (React)] <-->|Socket.io| Server
    Server -->|Store| Memory[In-Memory History]
```

## 🔌 Networking & Synchronization

To ensure a smooth drawing experience (60fps) over the network, we implement several optimization techniques:

### 1. Event Batching
Instead of emitting a network packet for every `mousemove` event (which can fire 100+ times/sec), the client aggregates these points into a `batchBuffer`.
- **Buffer Flush:** The buffer is flushed to the server every **30ms** or when a discrete action (mouseup) occurs.
- **Benefit:** Reduces network overhead and packet headers significantly.

### 2. Optimistic UI (Client-Side Prediction)
The client draws to the local canvas *immediately* upon user input. It does not wait for server acknowledgement.
- **Benefit:** Zero-latency feel for the user drawing.

### 3. Server-Side History
The server maintains the "Source of Truth".
- **History:** An array of `DrawLineProps` is stored for every room.
- **Reconnection:** When a user joins (or reconnects), they receive the full `init-room` history to replay the canvas state.

### 4. Conflict Resolution
- **Identity:** Users are assigned a persistent UUID stored in `localStorage`.
- **Undo/Redo:** The server tracks which user created which stroke. An "Undo" command from User A only removes the last action tagged with User A's ID.
- **State Reconstruction:** When a stroke is removed, the server broadcasts the *entire* history again (`canvas-state`), forcing all clients to redraw. This handles the complex case of removing a "bottom" layer stroke correctly.

## 📂 Directory Structure

```
projFlam/
├── client/                 # Frontend Application
│   ├── src/
│   │   ├── components/     # UI Components (Canvas, Sidebar)
│   │   ├── context/        # React Context (Socket provider)
│   │   ├── utils/          # Helper functions (ID generation)
│   │   └── types.ts        # Shared TypeScript interfaces
│   └── vite.config.ts
│
├── server/                 # Backend Application
│   ├── src/
│   │   └── index.ts        # Entry point & Socket logic
│   └── package.json
```

## 💾 Data Models

### DrawLineProps
The atomic unit of drawing.
```typescript
interface DrawLineProps {
  prevPoint: Point | null;
  currentPoint: Point;
  color: string;
  width: number;
  tool: ToolType;
  userId: string;    // Owner of the stroke
  timestamp: number; // For ordering
}
```

### DrawBatch
The network payload.
```typescript
interface DrawBatch {
  roomId: string;
  actions: DrawLineProps[];
}
```
