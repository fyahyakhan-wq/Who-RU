import express from 'express';
import http from 'http';
import os from 'os';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import dgram from 'dgram';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';

const DISCOVERY_PORT = 39888;
const DISCOVERY_MAGIC = 'WHORU_DISCOVER';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

interface ConnectedPlayer {
  id: string;
  name: string;
  color: string;
  hatId: string;
  visorId: string;
  petId: string;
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
  mapId: string;
  imposterCount: number;
  noBots: boolean;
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
  const topHotspot: string[] = [];
  const secondaryLan: string[] = [];
  const otherIps: string[] = [];
  for (const name of Object.keys(nets)) {
    const netList = nets[name];
    if (!netList) continue;
    for (const net of netList) {
      if (net.family === 'IPv4' && !net.internal) {
        if (
          net.address.startsWith('192.168.43.') ||
          net.address.startsWith('192.168.137.') ||
          net.address.startsWith('172.20.10.')
        ) {
          topHotspot.push(net.address);
        } else if (net.address.startsWith('192.168.')) {
          secondaryLan.push(net.address);
        } else {
          otherIps.push(net.address);
        }
      }
    }
  }
  return [...topHotspot, ...secondaryLan, ...otherIps];
}

function getSerializedRooms() {
  return Array.from(rooms.values()).map((r) => {
    const host = r.players.get(r.hostId);
    return {
      code: r.code,
      hostName: host?.name ?? 'Captain',
      playerCount: r.players.size,
      maxPlayers: 10,
      status: r.status,
      mode: r.mode,
      mapId: r.mapId,
      noBots: r.noBots,
    };
  });
}

async function discoverHotspotHosts() {
  const myIps = new Set(getLanAddresses());
  const candidateIps = new Set<string>(['192.168.43.1', '172.20.10.1', '192.168.137.1']);
  const broadcastAddrs = new Set<string>(['255.255.255.255']);

  for (const ip of myIps) {
    const parts = ip.split('.');
    if (parts.length === 4) {
      const gw = `${parts[0]}.${parts[1]}.${parts[2]}.1`;
      if (!myIps.has(gw)) candidateIps.add(gw);
      broadcastAddrs.add(`${parts[0]}.${parts[1]}.${parts[2]}.255`);
    }
  }
  for (const myIp of myIps) {
    candidateIps.delete(myIp);
  }

  const found = new Map<
    string,
    { ip: string; port: number; url: string; rooms: ReturnType<typeof getSerializedRooms> }
  >();

  // 1. Parallel UDP broadcast probe (600ms window)
  const udpPromise = new Promise<void>((resolve) => {
    const sock = dgram.createSocket({ type: 'udp4', reuseAddr: true });
    let closed = false;
    const finish = () => {
      if (closed) return;
      closed = true;
      try {
        sock.close();
      } catch {
        // ignore
      }
      resolve();
    };
    const timer = setTimeout(finish, 600);
    sock.on('error', () => {
      clearTimeout(timer);
      finish();
    });
    sock.on('message', (msgBuf, rinfo) => {
      if (myIps.has(rinfo.address)) return;
      try {
        const parsed = JSON.parse(msgBuf.toString('utf8'));
        if (parsed?.type === 'WHORU_HOST') {
          const port = Number(parsed.port || PORT);
          found.set(rinfo.address, {
            ip: rinfo.address,
            port,
            url: `http://${rinfo.address}:${port}`,
            rooms: Array.isArray(parsed.rooms) ? parsed.rooms : [],
          });
        }
      } catch {
        // ignore malformed packets
      }
    });
    sock.bind(0, () => {
      try {
        sock.setBroadcast(true);
        const packet = Buffer.from(DISCOVERY_MAGIC, 'utf8');
        for (const bAddr of broadcastAddrs) {
          sock.send(packet, DISCOVERY_PORT, bAddr, () => {});
        }
      } catch {
        clearTimeout(timer);
        finish();
      }
    });
  });

  // 2. Parallel direct HTTP /api/rooms check on subnet .1 gateway & common hotspot IPs
  const httpProbes = Array.from(candidateIps).map(async (ip) => {
    try {
      const resp = await fetch(`http://${ip}:${PORT}/api/rooms`, {
        signal: AbortSignal.timeout(700),
      });
      if (!resp.ok) return;
      const data = (await resp.json()) as { rooms?: ReturnType<typeof getSerializedRooms> };
      if (Array.isArray(data?.rooms)) {
        found.set(ip, {
          ip,
          port: PORT,
          url: `http://${ip}:${PORT}`,
          rooms: data.rooms,
        });
      }
    } catch {
      // host unreachable
    }
  });

  await Promise.all([udpPromise, ...httpProbes]);
  return Array.from(found.values());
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
    petId: p.petId,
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
      res.json({ version: '5.2.4', build: 524 });
    }
  });

  // Loopback-only desktop browser OAuth bridge (Electron opens real Chrome/Edge -> Firebase -> credential back to EXE)
  interface PendingDesktopAuth {
    status: 'pending' | 'ok' | 'error';
    idToken?: string;
    accessToken?: string;
    error?: string;
    createdAt: number;
  }
  const DESKTOP_AUTH_TTL_MS = 5 * 60 * 1000;
  const pendingDesktopAuths = new Map<string, PendingDesktopAuth>();

  const prunePendingDesktopAuths = () => {
    const now = Date.now();
    for (const [k, v] of pendingDesktopAuths.entries()) {
      if (now - v.createdAt > DESKTOP_AUTH_TTL_MS) {
        pendingDesktopAuths.delete(k);
      }
    }
  };

  const isLoopbackRequest = (req: express.Request): boolean => {
    const addr = String(req.socket?.remoteAddress || '');
    return addr === '127.0.0.1' || addr === '::1' || addr === '::ffff:127.0.0.1';
  };

  const isValidStateToken = (raw: unknown): raw is string =>
    typeof raw === 'string' && /^[a-f0-9]{32,64}$/.test(raw);

  app.post('/api/auth/start', (req, res) => {
    if (!isLoopbackRequest(req)) {
      res.status(403).json({ error: 'Loopback only' });
      return;
    }
    prunePendingDesktopAuths();
    if (pendingDesktopAuths.size > 50) {
      pendingDesktopAuths.clear();
    }
    const state = crypto.randomBytes(24).toString('hex');
    pendingDesktopAuths.set(state, { status: 'pending', createdAt: Date.now() });
    const authUrl = `http://localhost:${PORT}/?authBridge=1&state=${state}`;
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true, state, authUrl });
  });

  app.post('/api/auth/complete', (req, res) => {
    if (!isLoopbackRequest(req)) {
      res.status(403).json({ error: 'Loopback only' });
      return;
    }
    prunePendingDesktopAuths();
    const { state, idToken, accessToken, error } = (req.body || {}) as {
      state?: unknown;
      idToken?: unknown;
      accessToken?: unknown;
      error?: unknown;
    };
    if (!isValidStateToken(state)) {
      res.status(400).json({ error: 'Invalid auth state' });
      return;
    }
    const entry = pendingDesktopAuths.get(state);
    if (!entry || entry.status !== 'pending') {
      res.status(404).json({ error: 'Auth session expired or already completed' });
      return;
    }
    if (typeof error === 'string' && error.trim()) {
      entry.status = 'error';
      entry.error = error.trim().slice(0, 200);
      res.json({ ok: true });
      return;
    }
    const cleanId = typeof idToken === 'string' && idToken.length <= 16384 ? idToken.trim() : '';
    const cleanAccess =
      typeof accessToken === 'string' && accessToken.length <= 16384 ? accessToken.trim() : '';
    if (!cleanId && !cleanAccess) {
      res.status(400).json({ error: 'Missing Google credential token' });
      return;
    }
    entry.status = 'ok';
    entry.idToken = cleanId || undefined;
    entry.accessToken = cleanAccess || undefined;
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true });
  });

  app.get('/api/auth/poll', (req, res) => {
    if (!isLoopbackRequest(req)) {
      res.status(403).json({ error: 'Loopback only' });
      return;
    }
    prunePendingDesktopAuths();
    const state = req.query.state;
    if (!isValidStateToken(state)) {
      res.status(400).json({ status: 'expired' });
      return;
    }
    const entry = pendingDesktopAuths.get(state);
    if (!entry) {
      res.json({ status: 'expired' });
      return;
    }
    if (entry.status === 'pending') {
      res.setHeader('Cache-Control', 'no-store');
      res.json({ status: 'pending' });
      return;
    }
    pendingDesktopAuths.delete(state);
    res.setHeader('Cache-Control', 'no-store');
    if (entry.status === 'error') {
      res.json({ status: 'error', error: entry.error || 'Sign-in cancelled' });
      return;
    }
    res.json({
      status: 'ok',
      idToken: entry.idToken || '',
      accessToken: entry.accessToken || '',
    });
  });

  app.get('/api/health', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true, rooms: rooms.size, authBridge: true, serverBuild: 524 });
  });

  const BUG_REPORT_TARGET_EMAIL = 'fyahyakhan@gmail.com';
  let lastBugReportTimes: number[] = [];

  app.post('/api/report-bug', async (req, res) => {
    const now = Date.now();
    lastBugReportTimes = lastBugReportTimes.filter((ts) => now - ts < 60_000);
    if (lastBugReportTimes.length >= 6) {
      res.status(429).json({ error: 'Too many bug reports submitted recently. Please wait 1 minute.' });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const category = String(body.category || 'Other').trim().slice(0, 60);
    const summary = String(body.summary || '').trim().slice(0, 140);
    const details = String(body.details || '').trim().slice(0, 2500);
    const reporterEmail = String(body.reporterEmail || '').trim().slice(0, 120);
    const playerName = String(body.playerName || 'Captain').trim().slice(0, 32);
    const platform = String(body.platform || 'Unknown').trim().slice(0, 64);
    const version = String(body.version || 'v5.2.4').trim().slice(0, 32);
    const language = String(body.language || 'en').trim().slice(0, 16);
    const phase = String(body.phase || 'menu').trim().slice(0, 32);
    const diagnostics = String(body.diagnostics || `${version} | ${platform} | ${phase}`).trim().slice(0, 300);

    if (!summary || !details) {
      res.status(400).json({ error: 'Summary and description are required.' });
      return;
    }
    lastBugReportTimes.push(now);

    const subject = `[WHO RU ${version}] [${category}] ${summary}`;
    const textBody = [
      `Category: ${category}`,
      `Player: ${playerName}${reporterEmail ? ` (${reporterEmail})` : ''}`,
      `Summary: ${summary}`,
      '',
      details,
      '',
      `Diagnostics: ${diagnostics} | Lang: ${language}`,
    ].join('\n');

    try {
      const resendKey = process.env.RESEND_API_KEY;
      if (resendKey) {
        const resendRes = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${resendKey}`,
          },
          body: JSON.stringify({
            from: process.env.RESEND_FROM_EMAIL || 'Who RU Bug Reporter <onboarding@resend.dev>',
            to: [BUG_REPORT_TARGET_EMAIL],
            subject,
            text: textBody,
            ...(reporterEmail.includes('@') ? { reply_to: reporterEmail } : {}),
          }),
        });
        if (resendRes.ok) {
          res.json({ ok: true, delivered: true, recipient: BUG_REPORT_TARGET_EMAIL });
          return;
        }
      }

      const fsRes = await fetch(`https://formsubmit.co/ajax/${BUG_REPORT_TARGET_EMAIL}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Origin: 'https://who-ru.ai.studio',
          Referer: 'https://who-ru.ai.studio/',
          'User-Agent': 'WhoRU-BugReporter/5.2.4',
        },
        body: JSON.stringify({
          _subject: subject,
          _template: 'table',
          _captcha: 'false',
          ...(reporterEmail.includes('@') ? { _replyto: reporterEmail } : {}),
          category,
          summary,
          details,
          reporter: reporterEmail ? `${playerName} <${reporterEmail}>` : playerName,
          version,
          platform,
          screen: phase,
          language,
          diagnostics,
        }),
      });

      const fsJson = (await fsRes.json().catch(() => ({}))) as {
        success?: boolean | string;
        message?: string;
      };
      if (!fsRes.ok || fsJson.success === false || fsJson.success === 'false') {
        res.status(502).json({
          error: fsJson.message || `Email relay returned HTTP ${fsRes.status}`,
        });
        return;
      }

      const activationRequired = /activate|activation/i.test(String(fsJson.message || ''));
      res.json({
        ok: true,
        delivered: true,
        recipient: BUG_REPORT_TARGET_EMAIL,
        activationRequired,
        message: fsJson.message || 'Sent',
      });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Bug report delivery failed',
      });
    }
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
    res.json({ rooms: getSerializedRooms() });
  });

  app.get('/api/discover-hosts', async (_req, res) => {
    try {
      const hosts = await discoverHotspotHosts();
      res.json({ hosts });
    } catch {
      res.json({ hosts: [] });
    }
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });
  const viteWss = new WebSocketServer({
    noServer: true,
    handleProtocols: (protocols) => (protocols.has('vite-hmr') ? 'vite-hmr' : false),
  });

  viteWss.on('connection', (ws) => {
    ws.on('error', () => {});
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'connected' }));
    }
  });

  server.on('upgrade', (request, socket, head) => {
    const pathname = request.url ? request.url.split('?')[0] : '';
    const wsProto = String(request.headers['sec-websocket-protocol'] || '');
    if (pathname === '/ws') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    } else if (process.env.NODE_ENV !== 'production' && wsProto.includes('vite-hmr')) {
      viteWss.handleUpgrade(request, socket, head, (ws) => {
        viteWss.emit('connection', ws, request);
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
        const petId = typeof msg.petId === 'string' ? msg.petId.slice(0, 24) : 'none';
        const code = generateRoomCode();
        const player: ConnectedPlayer = {
          id: clientId,
          name,
          color: requestedColor,
          hatId,
          visorId,
          petId,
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
          mapId: typeof msg.mapId === 'string' ? msg.mapId : 'sovereign',
          imposterCount: 2,
          noBots: false,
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
          noBots: room.noBots,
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
        const petId = typeof msg.petId === 'string' ? msg.petId.slice(0, 24) : 'none';
        const player: ConnectedPlayer = {
          id: clientId,
          name,
          color,
          hatId,
          visorId,
          petId,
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
          noBots: room.noBots,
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

      if (type === 'room:settings' && room.hostId === clientId) {
        room.noBots = Boolean(msg.noBots);
        broadcastRoom(room, {
          type: 'room:settings',
          noBots: room.noBots,
        });
        return;
      }

      if (type === 'player:update_look') {
        const p = room.players.get(clientId);
        if (!p) return;
        if (typeof msg.name === 'string' && msg.name.trim()) p.name = msg.name.trim().slice(0, 18);
        if (typeof msg.color === 'string' && msg.color.startsWith('#')) p.color = msg.color.slice(0, 16);
        if (typeof msg.hatId === 'string') p.hatId = msg.hatId.slice(0, 24);
        if (typeof msg.visorId === 'string') p.visorId = msg.visorId.slice(0, 24);
        if (typeof msg.petId === 'string') p.petId = msg.petId.slice(0, 24);
        broadcastRoom(room, {
          type: 'room:players',
          hostId: room.hostId,
          players: serializeLobbyPlayers(room),
        });
        return;
      }

      if (type === 'match:start' && room.hostId === clientId) {
        if (room.noBots && room.players.size < 3) {
          safeSend(ws, {
            type: 'room:error',
            message: 'At least 3 human players are required when bots are disabled.',
          });
          return;
        }
        room.status = 'playing';
        const assignments = msg.assignments;
        const mapId = typeof msg.mapId === 'string' ? msg.mapId : 'sovereign';
        room.mapId = mapId;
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
        type === 'game:cloak' ||
        type === 'game:silence' ||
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
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result?.code) return next();
        const patched = result.code
          .replace('console.debug("[vite] connecting...");', '/* HMR disabled */')
          .replace(
            /let wsTransport = createWebSocketModuleRunnerTransport\([\s\S]*?\}\);/,
            'let wsTransport = { connect({ onMessage }) { onMessage({ type: "connected" }); }, disconnect() {}, send() {} };',
          );
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.send(patched);
      } catch {
        next();
      }
    });
    app.use(vite.middlewares);
  } else {
    app.use((req, res, next) => {
      const ua = String(req.headers['user-agent'] || '');
      const host = String(req.headers.host || '').toLowerCase();
      const isLoopbackHost =
        host.startsWith('localhost:') ||
        host === 'localhost' ||
        host.startsWith('127.0.0.1:') ||
        host === '127.0.0.1';
      if (/Electron/i.test(ua) || isLoopbackHost) {
        if (req.path === '/registerSW.js') {
          res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
          res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
          res.send('// Service worker disabled on desktop loopback host\n');
          return;
        }
        if (req.path === '/sw.js') {
          res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
          res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
          res.send(
            "self.addEventListener('install',()=>self.skipWaiting());self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.map(k=>caches.delete(k)))).then(()=>self.registration.unregister())));",
          );
          return;
        }
      }
      const otaDir = getActiveOtaDistDir();
      const rel = req.path === '/' ? 'index.html' : req.path.replace(/^\/+/, '');
      if (rel.startsWith('api/')) return next();
      if (otaDir) {
        const candidate = path.resolve(otaDir, rel);
        if (
          candidate.startsWith(path.resolve(otaDir)) &&
          fs.existsSync(candidate) &&
          fs.statSync(candidate).isFile()
        ) {
          if (
            rel === 'index.html' ||
            rel === 'patch-manifest.json' ||
            rel === 'version.json' ||
            rel === 'sw.js' ||
            rel === 'ota-hook.js'
          ) {
            res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
          }
          res.sendFile(candidate);
          return;
        }
      }
      // Always serve fresh index.html (never cached) for root or desktop auth bridge callbacks
      if (rel === 'index.html' || req.query.authBridge === '1' || req.query.authBridgeComplete === '1') {
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
        const targetIndex =
          otaDir && fs.existsSync(path.join(otaDir, 'index.html'))
            ? path.join(otaDir, 'index.html')
            : path.join(distPath, 'index.html');
        res.sendFile(targetIndex);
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

  // UDP LAN/Hotspot discovery responder so mobile phones find desktop EXE hosts too
  try {
    const udpResponder = dgram.createSocket({ type: 'udp4', reuseAddr: true });
    udpResponder.on('error', () => {
      try {
        udpResponder.close();
      } catch {
        // ignore
      }
    });
    udpResponder.on('message', (buf, rinfo) => {
      if (buf.toString('utf8').trim() === DISCOVERY_MAGIC) {
        const reply = JSON.stringify({
          type: 'WHORU_HOST',
          port: PORT,
          rooms: getSerializedRooms(),
        });
        udpResponder.send(Buffer.from(reply, 'utf8'), rinfo.port, rinfo.address, () => {});
      }
    });
    udpResponder.bind(DISCOVERY_PORT);
  } catch {
    // non-fatal if UDP port already bound
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Who RU server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Who RU server:', err);
  process.exit(1);
});
