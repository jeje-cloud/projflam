# Project TODO List: Real-time Collaborative Drawing App

## Phase 1: Setup & Infrastructure
- [x] **Project Initialization**
    - [x] Initialize Root (Monorepo-like structure: `/server`, `/client`)
    - [x] Setup Backend (Node.js + Express + TypeScript)
    - [x] Setup Frontend (React + Vite + TypeScript)
    - [x] Configure basic linting/formatting (ESLint/Prettier)

## Phase 2: Core Real-time Drawing (MVP)
- [x] **Backend: WebSocket Foundation**
    - [x] Initialize Socket.io server
    - [x] Define connection/disconnection events
- [x] **Frontend: Canvas & Drawing Logic**
    - [x] Create `Canvas` component
    - [x] Implement drawing logic (Mouse/Touch events -> Context2D)
    - [x] Implement `SocketProvider` context
- [x] **Synchronization**
    - [x] Emit drawing events (`mousedown`, `mousemove`, `mouseup`)
    - [x] Broadcast events to other clients
    - [x] Handle incoming drawing data and render

## Phase 3: Room System & State Management
- [x] **Backend: Rooms**
    - [x] Implement "Join Room" / "Create Room" logic
    - [x] Scope socket broadcasts to specific rooms
- [x] **Frontend: Room UI**
    - [x] Landing page to enter Room ID
    - [x] Display current room info
- [x] **State Persistence (Session)**
    - [x] Server: Store drawing history (array of actions) for each room
    - [x] Client: Request history on join and replay

## Phase 4: Advanced Features
- [x] **Global Undo/Redo**
    - [x] Implement Command Pattern for drawing actions
    - [x] Server: Handle Undo/Redo requests and broadcast state changes
- [x] **Tools & Styles**
    - [x] Tool selector (Pen, Eraser, Shapes)
    - [x] Color picker and Line width slider
- [x] **Performance & UX**
    - [x] Add FPS counter
    - [x] Add Latency (Ping) display
    - [x] Optimize Canvas rendering (requestAnimationFrame)

## Phase 5: Polish & Deployment Prep
- [x] **Mobile Support**
    - [x] Verify Touch events work correctly
    - [x] Responsive UI adjustments
- [x] **Final Review**
    - [x] Code cleanup
    - [x] Verify all constraints (No docs generated, only code)
