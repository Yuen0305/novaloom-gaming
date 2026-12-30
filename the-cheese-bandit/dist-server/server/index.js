import express from 'express';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { RoomManager } from './RoomManager.js';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT || 3001);
const app = express();
app.get('/api/health', (_req, res) => {
    res.json({
        ok: true,
        game: 'The Cheese Bandit',
        activeRooms: roomManager.getActiveRoomCount(),
        time: Date.now(),
    });
});
// In production build, serve the Vite dist directory from the same port
const distDirCandidates = [
    path.resolve(__dirname, '../../dist'),
    path.resolve(__dirname, '../dist'),
    path.resolve(process.cwd(), 'dist'),
];
const distDir = distDirCandidates.find((d) => fs.existsSync(path.join(d, 'index.html')));
if (distDir) {
    app.use(express.static(distDir, {
        setHeaders: (res, filePath) => {
            if (filePath.endsWith('index.html')) {
                res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
            }
        },
    }));
    app.get('*', (req, res, next) => {
        if (req.path.startsWith('/api') || req.path.startsWith('/ws'))
            return next();
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.sendFile(path.join(distDir, 'index.html'));
    });
}
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });
const roomManager = new RoomManager();
wss.on('connection', (ws) => {
    ws.on('message', (data) => {
        roomManager.handleMessage(ws, data.toString());
    });
    ws.on('close', () => {
        roomManager.handleDisconnect(ws, false);
    });
    ws.on('error', () => {
        roomManager.handleDisconnect(ws, false);
    });
});
server.listen(PORT, '0.0.0.0', () => {
    console.log(`[The Cheese Bandit Server] Listening on http://0.0.0.0:${PORT} (WS: /ws)`);
});
process.on('SIGINT', () => {
    roomManager.dispose();
    server.close(() => process.exit(0));
});
