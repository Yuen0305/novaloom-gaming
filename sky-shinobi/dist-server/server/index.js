import express from 'express';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { ShinobiCoopManager } from './ShinobiCoopManager.js';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT || 3003);
const app = express();
const distDir = path.resolve(__dirname, '../../dist');
app.use('/play-app/sky-shinobi', express.static(distDir));
app.get('/', (_req, res) => res.redirect('/play-app/sky-shinobi/'));
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws-shinobi' });
const manager = new ShinobiCoopManager();
wss.on('connection', (ws) => {
    ws.on('message', (raw) => manager.handleMessage(ws, raw.toString()));
    ws.on('close', () => manager.handleDisconnect(ws));
    ws.on('error', () => manager.handleDisconnect(ws));
});
server.listen(PORT, '0.0.0.0', () => {
    console.log(`[Sky Shinobi Standalone Server] Listening on http://0.0.0.0:${PORT}`);
});
