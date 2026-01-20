# 🎨 ProjFlam - Real-time Collaborative Whiteboard

ProjFlam is a high-performance, real-time collaborative drawing application that allows multiple users to draw, sketch, and brainstorm on a shared infinite canvas simultaneously.

## ✨ Features

- **Real-time Collaboration:** See other users' cursors and strokes in real-time.
- **Optimized Networking:** Uses batching and stroke quantization to handle high-frequency input with low latency.
- **Robust Sync:** Handles network jitter and packet loss with advanced synchronization logic.
- **Persistent Identity:** Users retain their session identity (and Undo history) across page refreshes.
- **Tools:** Pen, Pencil, Highlighter, Eraser, Shapes (Rect, Circle, Triangle, Star), and Text.
- **Undo/Redo:** Per-user undo/redo history ensures you only modify your own work.

## 🛠️ Tech Stack

### Client
- **Framework:** React 19 (Vite)
- **Language:** TypeScript
- **State/Networking:** Socket.io-client
- **Canvas:** HTML5 Canvas API (2D Context)

### Server
- **Runtime:** Node.js
- **Framework:** Express
- **Networking:** Socket.io
- **Language:** TypeScript

## 🚀 Getting Started

### Prerequisites
- Node.js (v18+)
- npm

### Installation

1.  **Clone the repository:**
    ```bash
    git clone https://github.com/jeje-cloud/projflam.git
    cd projflam
    ```

2.  **Install Dependencies:**
    ```bash
    # Install server dependencies
    cd server
    npm install

    # Install client dependencies
    cd ../client
    npm install
    ```

### Running the App

1.  **Start the Backend:**
    ```bash
    cd server
    npm run dev
    # Server runs on http://localhost:3001
    ```

2.  **Start the Frontend:**
    ```bash
    cd client
    npm run dev
    # Client runs on http://localhost:5173
    ```

3.  Open your browser to the Client URL and start drawing! Open a second tab to test collaboration.

## 🤝 Contributing

Pull requests are welcome. For major changes, please open an issue first to discuss what you would like to change.
