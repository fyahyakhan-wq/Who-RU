import express from 'express';
import http from 'http';
import os from 'os';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

interface ConnectedPlayer {
  id: string;
  name: string;
  color: string;
  hatId: string;
  visorId: string;
  isHost: boolean;
  ready: boolean;
  micEnabled: boolean;
  ws: WebSocket;
  x: number;
  y: number;
  z: number;
  yaw: number;
  alive: boolean;
  role: string;
  team: string;
  disguisedAsId: string | null;
}

interface GameRoom {
  code: string;
  hostId: string;
  status: 'lobby' | 'playing';
  mode: 'lan' | 'online';
  imposterCount: number;
  players: Map<string, ConnectedPlayer>;
  createdAt: number;
}

const PALETTE = [
  '#e11d48',
  '#2563eb',
  '#10b981',
  '#f59e0b',
  '#8b5cf6',
  '#06b6d4',
  '#ec4899',
  '#84cc16',
  '#f97316',
  '#e2e8f0',
];

const rooms = new Map<string, GameRoom>();

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return rooms.has(code) ? generateRoomCode() : code;
}

function getLanAddresses(): string[] {
  const nets = os.networkInterfaces();
  const addresses: string[] = [];
  for (const name of Object.keys(nets)) {
    const netList = nets[name];
    if (!netList) continue;
    for (const net of netList) {
      if (net.family === 'IPv4' && !net.internal) {
        addresses.push(net.address);
      }
    }
  }
  return addresses;
}

function safeSend(ws: WebSocket, payload: unknown): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastRoom(room: GameRoom, payload: unknown, excludeId?: string): void {
  for (const [pid, p] of room.players.entries()) {
    if (excludeId && pid === excludeId) continue;
    safeSend(p.ws, payload);
  }
}

function serializeLobbyPlayers(room: GameRoom) {
  return Array.from(room.players.values()).map((p) => ({
    id: p.id,
    name: p.name,
    color: p.color,
    hatId: p.hatId,
    visorId: p.visorId,
    isHost: p.isHost,
    ready: p.ready,
    micEnabled: p.micEnabled,
  }));
}

async function startServer() {
  const app = express();
  app.use(express.json());
  app.use('/api', (_req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    next();
  });

  const resolveAppSubpath = (...parts: string[]) => {
    const direct = path.resolve(__dirname, ...parts);
    const unpacked = direct.replace(/app\.asar([\\/])/i, 'app.asar.unpacked$1');
    if (unpacked !== direct && fs.existsSync(unpacked)) return unpacked;
    return direct;
  };

  const readBuildNumber = (verFilePath: string): number => {
    try {
      if (!fs.existsSync(verFilePath)) return 0;
      const parsed = JSON.parse(fs.readFileSync(verFilePath, 'utf8'));
      return Number(parsed.build || 0);
    } catch {
      return 0;
    }
  };

  const getActiveOtaDistDir = (): string | null => {
    const otaDir = process.env.WHO_RU_OTA_DIR;
    if (!otaDir || !fs.existsSync(path.join(otaDir, 'index.html'))) return null;
    const bundledVer = fs.existsSync(resolveAppSubpath('dist', 'version.json'))
      ? resolveAppSubpath('dist', 'version.json')
      : resolveAppSubpath('public', 'version.json');
    const otaVer = path.join(otaDir, 'version.json');
    const bundledBuild = readBuildNumber(bundledVer);
    const otaBuild = readBuildNumber(otaVer);
    return otaBuild >= bundledBuild && otaBuild > 0 ? otaDir : null;
  };

  app.get('/version.json', (_req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const otaDir = getActiveOtaDistDir();
    if (otaDir && fs.existsSync(path.join(otaDir, 'version.json'))) {
      res.sendFile(path.join(otaDir, 'version.json'));
      return;
    }
    const pubVer = resolveAppSubpath('public', 'version.json');
    const distVer = resolveAppSubpath('dist', 'version.json');
    const filePath = fs.existsSync(pubVer) ? pubVer : distVer;
    if (fs.existsSync(filePath)) {
      res.sendFile(filePath);
    } else {
      res.json({ version: '1.3.6', build: 136 });
    }
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size });
  });

  app.get('/api/update-download', async (req, res) => {
    const rawUrl = String(req.query.url || '').trim();
    const isAllowedOrigin =
      /^https:\/\/github\.com\/fyahyakhan-wq\/Who-RU\//i.test(rawUrl) ||
      /^https:\/\/raw\.githubusercontent\.com\/fyahyakhan-wq\/Who-RU\//i.test(rawUrl);

    if (!isAllowedOrigin) {
      res.status(400).json({ error: 'Invalid update asset URL' });
      return;
    }

    try {
      const upstream = await fetch(rawUrl, {
        redirect: 'follow',
        headers: { 'User-Agent': 'WhoRU-Updater' },
      });
      if (!upstream.ok || !upstream.body) {
        res.status(upstream.status || 502).json({ error: `Upstream HTTP ${upstream.status}` });
        return;
      }

      const contentLength = upstream.headers.get('content-length');
      const contentType = upstream.headers.get('content-type') || 'application/octet-stream';
      const contentDisposition = upstream.headers.get('content-disposition');
      if (contentLength) res.setHeader('Content-Length', contentLength);
      res.setHeader('Content-Type', contentType);
      if (contentDisposition) res.setHeader('Content-Disposition', contentDisposition);
      res.setHeader('Cache-Control', 'no-store');

      const reader = upstream.body.getReader();
      req.on('close', () => {
        void reader.cancel().catch(() => {});
      });

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          res.write(Buffer.from(value));
        }
      }
      res.end();
    } catch (err) {
      if (!res.headersSent) {
        res.status(502).json({
          error: err instanceof Error ? err.message : 'Update download proxy failed',
        });
      } else {
        res.end();
      }
    }
  });

  app.get('/api/network-info', (_req, res) => {
    res.json({
      lanIps: getLanAddresses(),
      port: PORT,
    });
  });

  app.get('/api/rooms', (_req, res) => {
    const list = Array.from(rooms.values()).map((r) => {
      const host = r.players.get(r.hostId);
      return {
        code: r.code,
        hostName: host?.name ?? 'Captain',
        playerCount: r.players.size,
        maxPlayers: 10,
        status: r.status,
        mode: r.mode,
      };
    });
    res.json({ rooms: list });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    const pathname = request.url ? request.url.split('?')[0] : '';
    if (pathname === '/ws') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    } else {
      socket.destroy();
    }
  });

  wss.on('connection', (ws) => {
    let clientId = `p_${Math.random().toString(36).slice(2, 10)}`;
    let activeRoomCode: string | null = null;

    safeSend(ws, { type: 'welcome', clientId });

    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(raw));
      } catch {
        return;
      }

      const type = String(msg.type || '');

      if (type === 'room:create') {
        const name = String(msg.name || 'Sailor').slice(0, 18);
        const mode = msg.mode === 'lan' ? 'lan' : 'online';
        const requestedColor = typeof msg.color === 'string' && msg.color.startsWith('#') ? msg.color.slice(0, 16) : PALETTE[0];
        const hatId = typeof msg.hatId === 'string' ? msg.hatId.slice(0, 24) : 'none';
        const visorId = typeof msg.visorId === 'string' ? msg.visorId.slice(0, 24) : 'standard';
        const code = generateRoomCode();
        const player: ConnectedPlayer = {
          id: clientId,
          name,
          color: requestedColor,
          hatId,
          visorId,
          isHost: true,
          ready: true,
          micEnabled: false,
          ws,
          x: 0,
          y: 0,
          z: 0,
          yaw: 0,
          alive: true,
          role: 'navigator',
          team: 'crewmate',
          disguisedAsId: null,
        };
        const room: GameRoom = {
          code,
          hostId: clientId,
          status: 'lobby',
          mode,
          imposterCount: 2,
          players: new Map([[clientId, player]]),
          createdAt: Date.now(),
        };
        rooms.set(code, room);
        activeRoomCode = code;
        safeSend(ws, {
          type: 'room:joined',
          code,
          clientId,
          hostId: room.hostId,
          players: serializeLobbyPlayers(room),
        });
        return;
      }

      if (type === 'room:join') {
        const code = String(msg.code || '').trim().toUpperCase();
        const name = String(msg.name || 'Sailor').slice(0, 18);
        const room = rooms.get(code);
        if (!room) {
          safeSend(ws, { type: 'room:error', message: 'Room not found. Check the 4-letter code.' });
          return;
        }
        if (room.players.size >= 10) {
          safeSend(ws, { type: 'room:error', message: 'Ship is full (10/10 passengers).' });
          return;
        }
        if (room.status === 'playing') {
          safeSend(ws, { type: 'room:error', message: 'This voyage has already departed.' });
          return;
        }
        const usedColors = new Set(Array.from(room.players.values()).map((p) => p.color));
        const requestedColor = typeof msg.color === 'string' && msg.color.startsWith('#') ? msg.color.slice(0, 16) : '';
        const color =
          requestedColor && !usedColors.has(requestedColor)
            ? requestedColor
            : PALETTE.find((c) => !usedColors.has(c)) || PALETTE[room.players.size % PALETTE.length];
        const hatId = typeof msg.hatId === 'string' ? msg.hatId.slice(0, 24) : 'none';
        const visorId = typeof msg.visorId === 'string' ? msg.visorId.slice(0, 24) : 'standard';
        const player: ConnectedPlayer = {
          id: clientId,
          name,
          color,
          hatId,
          visorId,
          isHost: false,
          ready: true,
          micEnabled: false,
          ws,
          x: 0,
          y: 0,
          z: 0,
          yaw: 0,
          alive: true,
          role: 'navigator',
          team: 'crewmate',
          disguisedAsId: null,
        };
        room.players.set(clientId, player);
        activeRoomCode = code;

        const players = serializeLobbyPlayers(room);
        safeSend(ws, {
          type: 'room:joined',
          code,
          clientId,
          hostId: room.hostId,
          players,
        });
        broadcastRoom(room, { type: 'room:players', hostId: room.hostId, players }, clientId);
        return;
      }

      if (!activeRoomCode) return;
      const room = rooms.get(activeRoomCode);
      if (!room) return;

      if (type === 'room:chat') {
        const sender = room.players.get(clientId);
        if (!sender) return;
        const text = String(msg.text || '').trim().slice(0, 200);
        if (!text) return;
        broadcastRoom(room, {
          type: 'room:chat',
          message: {
            id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            senderId: sender.id,
            senderName: sender.name,
            senderColor: sender.color,
            text,
            timestamp: Date.now(),
          },
        });
        return;
      }

      if (type === 'match:start' && room.hostId === clientId) {
        room.status = 'playing';
        const assignments = msg.assignments;
        const mapId = typeof msg.mapId === 'string' ? msg.mapId : 'sovereign';
        const seed = Number(msg.seed || Date.now());
        broadcastRoom(room, {
          type: 'match:started',
          assignments,
          mapId,
          seed,
        });
        return;
      }

      if (type === 'player:move') {
        const p = room.players.get(clientId);
        if (!p) return;
        p.x = Number(msg.x || 0);
        p.y = Number(msg.y || 0);
        p.z = Number(msg.z || 0);
        p.yaw = Number(msg.yaw || 0);
        p.disguisedAsId = typeof msg.disguisedAsId === 'string' ? msg.disguisedAsId : null;
        broadcastRoom(
          room,
          {
            type: 'player:moved',
            id: clientId,
            x: p.x,
            y: p.y,
            z: p.z,
            yaw: p.yaw,
            speed: Number(msg.speed || 0),
            disguisedAsId: p.disguisedAsId,
          },
          clientId,
        );
        return;
      }

      if (
        type === 'game:kill' ||
        type === 'game:report' ||
        type === 'game:emergency' ||
        type === 'game:vote' ||
        type === 'game:task' ||
        type === 'game:sabotage' ||
        type === 'game:shield' ||
        type === 'game:meeting_end'
      ) {
        broadcastRoom(room, { ...msg, senderId: clientId });
        return;
      }

      if (type === 'rtc:offer' || type === 'rtc:answer' || type === 'rtc:ice') {
        const targetId = String(msg.targetId || '');
        const target = room.players.get(targetId);
        if (target) {
          safeSend(target.ws, { ...msg, fromId: clientId });
        }
        return;
      }

      if (type === 'rtc:mic_state') {
        const sender = room.players.get(clientId);
        if (sender) {
          sender.micEnabled = Boolean(msg.micEnabled);
          broadcastRoom(room, {
            type: 'rtc:mic_state',
            id: clientId,
            micEnabled: sender.micEnabled,
          });
        }
        return;
      }

      if (type === 'rtc:speaking') {
        broadcastRoom(
          room,
          {
            type: 'rtc:speaking',
            id: clientId,
            speaking: Boolean(msg.speaking),
          },
          clientId,
        );
        return;
      }

      if (type === 'room:leave') {
        leaveRoom(room, clientId);
        activeRoomCode = null;
      }
    });

    ws.on('close', () => {
      if (activeRoomCode) {
        const room = rooms.get(activeRoomCode);
        if (room) leaveRoom(room, clientId);
      }
    });
  });

  function leaveRoom(room: GameRoom, playerId: string) {
    room.players.delete(playerId);
    if (room.players.size === 0) {
      rooms.delete(room.code);
      return;
    }
    if (room.hostId === playerId) {
      const nextHost = room.players.values().next().value;
      if (nextHost) {
        nextHost.isHost = true;
        room.hostId = nextHost.id;
      }
    }
    broadcastRoom(room, {
      type: 'room:players',
      hostId: room.hostId,
      players: serializeLobbyPlayers(room),
    });
  }

  const isProd = process.env.NODE_ENV === 'production';
  const distPath = resolveAppSubpath('dist');

  if (!isProd || !fs.existsSync(distPath)) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use((req, res, next) => {
      const otaDir = getActiveOtaDistDir();
      if (!otaDir) return next();
      const rel = req.path === '/' ? 'index.html' : req.path.replace(/^\/+/, '');
      if (rel.startsWith('api/')) return next();
      const candidate = path.resolve(otaDir, rel);
      if (!candidate.startsWith(path.resolve(otaDir))) return next();
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        if (rel === 'index.html' || rel === 'patch-manifest.json' || rel === 'version.json') {
          res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
        }
        res.sendFile(candidate);
        return;
      }
      next();
    });
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      const otaDir = getActiveOtaDistDir();
      const targetIndex = otaDir && fs.existsSync(path.join(otaDir, 'index.html'))
        ? path.join(otaDir, 'index.html')
        : path.join(distPath, 'index.html');
      res.sendFile(targetIndex);
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Who RU server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Who RU server:', err);
  process.exit(1);
});
