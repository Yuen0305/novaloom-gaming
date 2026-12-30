import express from 'express';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { HamsterRoomManager } from './HamsterRoomManager.js';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT || 3002);
const PROJECT_ROOT = path.resolve(__dirname, fs.existsSync(path.resolve(__dirname, '../package.json')) ? '..' : '../..');
const app = express();
const distDir = path.join(PROJECT_ROOT, 'dist');
if (fs.existsSync(distDir)) {
    app.use('/play-app/hamster-rollers', express.static(distDir));
    app.get('/', (_req, res) => res.redirect('/play-app/hamster-rollers/'));
}
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws-hamster' });
const roomManager = new HamsterRoomManager();
wss.on('connection', (ws) => {
    ws.on('message', (data) => roomManager.handleMessage(ws, data.toString()));
    ws.on('close', () => roomManager.handleDisconnect(ws, false));
    ws.on('error', () => roomManager.handleDisconnect(ws, false));
});
server.listen(PORT, '0.0.0.0', () => {
    console.log(`[Hamster Rollers Standalone Server] http://0.0.0.0:${PORT}`);
});
process.on('SIGINT', () => {
    roomManager.dispose();
    server.close(() => process.exit(0));
});
