import type { ChatMessage, HatId, LobbyPlayer, MapId, PetId, PublicRoomSummary, VisorId } from '../types/game';

const TOPIC_PREFIX = 'whoru/farfx/v132';

const GLOBAL_BROKERS = [
  'wss://broker.emqx.io:8084/mqtt',
];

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

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function encodeUtf8(str: string): Uint8Array {
  const bytes = textEncoder.encode(str);
  const out = new Uint8Array(2 + bytes.length);
  out[0] = (bytes.length >> 8) & 0xff;
  out[1] = bytes.length & 0xff;
  out.set(bytes, 2);
  return out;
}

function encodeRemainingLength(len: number): Uint8Array {
  const out: number[] = [];
  let x = len;
  do {
    let encodedByte = x % 128;
    x = Math.floor(x / 128);
    if (x > 0) encodedByte |= 128;
    out.push(encodedByte);
  } while (x > 0);
  return new Uint8Array(out);
}

function concatBytes(...chunks: Uint8Array[]): Uint8Array<ArrayBuffer> {
  const total = chunks.reduce((sum, c) => sum + c.length, 0);
  const out = new Uint8Array(new ArrayBuffer(total));
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.length;
  }
  return out;
}

function buildConnectPacket(
  clientId: string,
  keepAliveSec: number,
  will?: { topic: string; payload: string; retain: boolean },
): Uint8Array<ArrayBuffer> {
  const proto = encodeUtf8('MQTT');
  const level = new Uint8Array([4]);
  let flags = 0x02; // Clean session
  if (will) {
    flags |= 0x04;
    if (will.retain) flags |= 0x20;
  }
  const connectFlags = new Uint8Array([flags]);
  const keepAlive = new Uint8Array([(keepAliveSec >> 8) & 0xff, keepAliveSec & 0xff]);
  const varHeader = concatBytes(proto, level, connectFlags, keepAlive);

  const payloadParts: Uint8Array[] = [encodeUtf8(clientId)];
  if (will) {
    payloadParts.push(encodeUtf8(will.topic));
    payloadParts.push(encodeUtf8(will.payload));
  }
  const payload = concatBytes(...payloadParts);
  const remLen = encodeRemainingLength(varHeader.length + payload.length);
  return concatBytes(new Uint8Array([0x10]), remLen, varHeader, payload);
}

function buildPublishPacket(topic: string, payloadStr: string, retain = false): Uint8Array<ArrayBuffer> {
  const headerByte = retain ? 0x31 : 0x30;
  const topicBytes = encodeUtf8(topic);
  const msgBytes = textEncoder.encode(payloadStr);
  const remLen = encodeRemainingLength(topicBytes.length + msgBytes.length);
  return concatBytes(new Uint8Array([headerByte]), remLen, topicBytes, msgBytes);
}

function buildSubscribePacket(packetId: number, topic: string): Uint8Array<ArrayBuffer> {
  const pid = new Uint8Array([(packetId >> 8) & 0xff, packetId & 0xff]);
  const topicBytes = encodeUtf8(topic);
  const qos = new Uint8Array([0]);
  const body = concatBytes(pid, topicBytes, qos);
  return concatBytes(new Uint8Array([0x82]), encodeRemainingLength(body.length), body);
}

function buildUnsubscribePacket(packetId: number, topic: string): Uint8Array<ArrayBuffer> {
  const pid = new Uint8Array([(packetId >> 8) & 0xff, packetId & 0xff]);
  const topicBytes = encodeUtf8(topic);
  const body = concatBytes(pid, topicBytes);
  return concatBytes(new Uint8Array([0xa2]), encodeRemainingLength(body.length), body);
}

class MqttWsSession {
  private ws: WebSocket | null = null;
  private rxBuf: Uint8Array<ArrayBuffer> = new Uint8Array(new ArrayBuffer(0));
  private pingTimer: number | null = null;
  private nextPacketId = 1;
  private onMessageCb: ((topic: string, payload: string) => void) | null = null;
  private onDisconnectCb: (() => void) | null = null;

  public async connect(
    clientId: string,
    will?: { topic: string; payload: string; retain: boolean },
  ): Promise<string> {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      throw new Error('OFFLINE');
    }

    let lastErr: Error = new Error('OFFLINE');
    for (const brokerUrl of GLOBAL_BROKERS) {
      try {
        await this.connectSingle(brokerUrl, clientId, will);
        return brokerUrl;
      } catch (err) {
        lastErr = err instanceof Error ? err : new Error('CONNECT_FAILED');
      }
    }
    throw lastErr;
  }

  private connectSingle(
    brokerUrl: string,
    clientId: string,
    will?: { topic: string; payload: string; retain: boolean },
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      let settled = false;
      const ws = new WebSocket(brokerUrl, 'mqtt');
      ws.binaryType = 'arraybuffer';

      const timeout = window.setTimeout(() => {
        if (!settled) {
          settled = true;
          try {
            ws.close();
          } catch {
            // ignore
          }
          reject(new Error('TIMEOUT'));
        }
      }, 4500);

      ws.onopen = () => {
        try {
          ws.send(buildConnectPacket(clientId, 20, will));
        } catch (err) {
          if (!settled) {
            settled = true;
            window.clearTimeout(timeout);
            reject(err instanceof Error ? err : new Error('SEND_ERR'));
          }
        }
      };

      ws.onerror = () => {
        if (!settled) {
          settled = true;
          window.clearTimeout(timeout);
          reject(new Error('WS_ERROR'));
        }
      };

      ws.onclose = () => {
        if (!settled) {
          settled = true;
          window.clearTimeout(timeout);
          reject(new Error('WS_CLOSED'));
        } else {
          this.stopPing();
          if (this.ws === ws) {
            this.ws = null;
            this.onDisconnectCb?.();
          }
        }
      };

      ws.onmessage = (evt) => {
        const chunk = new Uint8Array(evt.data as ArrayBuffer);
        this.rxBuf = concatBytes(this.rxBuf, chunk);

        while (this.rxBuf.length >= 2) {
          const packetType = this.rxBuf[0] >> 4;
          let multiplier = 1;
          let remLen = 0;
          let idx = 1;
          let completeHeader = false;
          while (idx < this.rxBuf.length && idx <= 4) {
            const b = this.rxBuf[idx];
            remLen += (b & 127) * multiplier;
            multiplier *= 128;
            idx++;
            if ((b & 128) === 0) {
              completeHeader = true;
              break;
            }
          }
          if (!completeHeader) break;
          const totalLen = idx + remLen;
          if (this.rxBuf.length < totalLen) break;

          const body = this.rxBuf.slice(idx, totalLen);
          const flags = this.rxBuf[0] & 0x0f;
          this.rxBuf = this.rxBuf.slice(totalLen);

          if (packetType === 2) {
            // CONNACK
            const rc = body[1] ?? 255;
            window.clearTimeout(timeout);
            if (!settled) {
              settled = true;
              if (rc === 0) {
                this.ws = ws;
                this.startPing();
                resolve();
              } else {
                ws.close();
                reject(new Error(`CONNACK_${rc}`));
              }
            }
          } else if (packetType === 3) {
            // PUBLISH
            if (body.length < 2) continue;
            const topicLen = (body[0] << 8) | body[1];
            const topicEnd = 2 + topicLen;
            if (topicEnd > body.length) continue;
            const topic = textDecoder.decode(body.slice(2, topicEnd));
            const qos = (flags >> 1) & 0x03;
            const payloadStart = qos > 0 ? topicEnd + 2 : topicEnd;
            const payload = textDecoder.decode(body.slice(payloadStart));
            this.onMessageCb?.(topic, payload);
          }
        }
      };
    });
  }

  private startPing() {
    this.stopPing();
    this.pingTimer = window.setInterval(() => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(new Uint8Array([0xc0, 0x00]));
      }
    }, 15000);
  }

  private stopPing() {
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  public isConnected(): boolean {
    return Boolean(this.ws && this.ws.readyState === WebSocket.OPEN);
  }

  public subscribe(topic: string): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    const pid = this.nextPacketId++ & 0xffff || 1;
    this.ws.send(buildSubscribePacket(pid, topic));
  }

  public unsubscribe(topic: string): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    const pid = this.nextPacketId++ & 0xffff || 1;
    this.ws.send(buildUnsubscribePacket(pid, topic));
  }

  public publish(topic: string, payload: string, retain = false): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(buildPublishPacket(topic, payload, retain));
  }

  public onMessage(cb: (topic: string, payload: string) => void): void {
    this.onMessageCb = cb;
  }

  public onDisconnect(cb: () => void): void {
    this.onDisconnectCb = cb;
  }

  public disconnect(): void {
    this.stopPing();
    if (this.ws) {
      try {
        if (this.ws.readyState === WebSocket.OPEN) {
          this.ws.send(new Uint8Array([0xe0, 0x00]));
        }
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
    this.rxBuf = new Uint8Array(new ArrayBuffer(0));
  }
}

export interface GlobalRoomRecord extends PublicRoomSummary {
  hostId: string;
  mapId: MapId;
  updatedAt: number;
}

export interface PlayerJoinInfo {
  name: string;
  color: string;
  hatId: HatId;
  visorId: VisorId;
  petId?: PetId;
}

type InboundHandler = (msg: Record<string, unknown>) => void;

class GlobalOnlineManager {
  private dirSession: MqttWsSession | null = null;
  private dirRooms = new Map<string, GlobalRoomRecord>();
  private dirListener: ((rooms: PublicRoomSummary[]) => void) | null = null;
  private dirPollTimer: number | null = null;

  private roomSession: MqttWsSession | null = null;
  private clientId = '';
  private roomCode = '';
  private isHost = false;
  private hostPlayers: LobbyPlayer[] = [];
  private roomStatus: 'lobby' | 'playing' = 'lobby';
  private roomMapId: MapId = 'sovereign';
  private roomNoBots = false;
  private heartbeatTimer: number | null = null;
  private joinTimeoutTimer: number | null = null;
  private onEventCb: InboundHandler | null = null;

  public isNetworkOnline(): boolean {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
    return true;
  }

  public getClientId(): string {
    return this.clientId;
  }

  public getActiveRoomCode(): string {
    return this.roomCode;
  }

  public setEventHandler(handler: InboundHandler | null): void {
    this.onEventCb = handler;
  }

  private getValidDirectoryList(): PublicRoomSummary[] {
    const now = Date.now();
    const list: PublicRoomSummary[] = [];
    for (const [code, rec] of this.dirRooms.entries()) {
      if (now - rec.updatedAt > 16000) {
        this.dirRooms.delete(code);
        continue;
      }
      list.push({
        code: rec.code,
        hostName: rec.hostName,
        playerCount: rec.playerCount,
        maxPlayers: rec.maxPlayers,
        status: rec.status,
        mode: 'online',
        mapId: rec.mapId,
      });
    }
    list.sort((a, b) => a.code.localeCompare(b.code));
    return list;
  }

  public async refreshGlobalRooms(
    onRoomsUpdate: (rooms: PublicRoomSummary[]) => void,
  ): Promise<{ ok: boolean; offline: boolean; rooms: PublicRoomSummary[] }> {
    this.dirListener = onRoomsUpdate;
    if (!this.isNetworkOnline()) {
      this.dirRooms.clear();
      onRoomsUpdate([]);
      return { ok: false, offline: true, rooms: [] };
    }

    try {
      if (!this.dirSession || !this.dirSession.isConnected()) {
        const sess = new MqttWsSession();
        sess.onMessage((topic, payload) => {
          const prefix = `${TOPIC_PREFIX}/rooms/`;
          if (!topic.startsWith(prefix)) return;
          const code = topic.slice(prefix.length).trim().toUpperCase();
          if (!code) return;
          if (!payload.trim()) {
            this.dirRooms.delete(code);
          } else {
            try {
              const parsed = JSON.parse(payload) as GlobalRoomRecord & { closed?: boolean };
              if (parsed.closed) {
                this.dirRooms.delete(code);
              } else if (parsed && parsed.code) {
                this.dirRooms.set(code, { ...parsed, updatedAt: Date.now() });
              }
            } catch {
              // ignore malformed payload
            }
          }
          this.dirListener?.(this.getValidDirectoryList());
        });

        await sess.connect(`whoru_dir_${Math.random().toString(36).slice(2, 10)}`);
        this.dirSession = sess;
        this.dirRooms.clear();
        sess.subscribe(`${TOPIC_PREFIX}/rooms/+`);

        if (this.dirPollTimer !== null) {
          window.clearInterval(this.dirPollTimer);
        }
        this.dirPollTimer = window.setInterval(() => {
          if (this.dirSession && this.dirSession.isConnected()) {
            this.dirSession.publish(`${TOPIC_PREFIX}/discover`, '1', false);
            this.dirListener?.(this.getValidDirectoryList());
          }
        }, 5500);
      } else {
        this.dirRooms.clear();
      }

      // Brief delay for SUBACK then broadcast live discovery query to all online hosts worldwide
      await new Promise((r) => window.setTimeout(r, 150));
      if (this.dirSession && this.dirSession.isConnected()) {
        this.dirSession.publish(`${TOPIC_PREFIX}/discover`, '1', false);
      }

      await new Promise((r) => window.setTimeout(r, 850));
      const rooms = this.getValidDirectoryList();
      onRoomsUpdate(rooms);
      return { ok: true, offline: false, rooms };
    } catch {
      this.stopDirectoryWatch();
      this.dirRooms.clear();
      onRoomsUpdate([]);
      return { ok: false, offline: true, rooms: [] };
    }
  }

  public stopDirectoryWatch(): void {
    this.dirListener = null;
    if (this.dirPollTimer !== null) {
      window.clearInterval(this.dirPollTimer);
      this.dirPollTimer = null;
    }
    if (this.dirSession) {
      this.dirSession.disconnect();
      this.dirSession = null;
    }
  }

  private generateUniqueCode(): string {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    for (let attempt = 0; attempt < 25; attempt++) {
      let code = '';
      for (let i = 0; i < 4; i++) {
        code += chars[Math.floor(Math.random() * chars.length)];
      }
      if (!this.dirRooms.has(code)) return code;
    }
    return `G${Math.floor(100 + Math.random() * 899)}`;
  }

  private publishRoomSummary(): void {
    if (!this.isHost || !this.roomSession || !this.roomSession.isConnected() || !this.roomCode) return;
    const host = this.hostPlayers.find((p) => p.isHost) || this.hostPlayers[0];
    const summary: GlobalRoomRecord = {
      code: this.roomCode,
      hostId: this.clientId,
      hostName: host?.name || 'FarFX',
      playerCount: this.hostPlayers.length,
      maxPlayers: 10,
      status: this.roomStatus,
      mode: 'online',
      mapId: this.roomMapId,
      updatedAt: Date.now(),
    };
    this.roomSession.publish(`${TOPIC_PREFIX}/rooms/${this.roomCode}`, JSON.stringify(summary), false);
  }

  public async createOnlineRoom(playerInfo: PlayerJoinInfo, mapId: MapId): Promise<void> {
    if (!this.isNetworkOnline()) {
      throw new Error('OFFLINE');
    }

    this.leaveOnlineRoom();

    const code = this.generateUniqueCode();
    const myId = `g_${Math.random().toString(36).slice(2, 10)}`;
    const roomTopic = `${TOPIC_PREFIX}/rooms/${code}`;
    const discoverTopic = `${TOPIC_PREFIX}/discover`;

    const session = new MqttWsSession();
    // Strict internet verification + Last Will & Testament notifies listeners if host drops
    await session.connect(myId, {
      topic: roomTopic,
      payload: JSON.stringify({ code, closed: true }),
      retain: false,
    });

    this.roomSession = session;
    this.clientId = myId;
    this.roomCode = code;
    this.isHost = true;
    this.roomStatus = 'lobby';
    this.roomMapId = mapId;
    this.roomNoBots = false;

    const cleanName = (playerInfo.name || 'Sailor').trim().slice(0, 18) || 'Sailor';
    const hostPlayer: LobbyPlayer = {
      id: myId,
      name: cleanName,
      color: playerInfo.color || PALETTE[0],
      hatId: playerInfo.hatId || 'none',
      visorId: playerInfo.visorId || 'standard',
      petId: playerInfo.petId || 'none',
      isHost: true,
      ready: true,
      micEnabled: false,
    };
    this.hostPlayers = [hostPlayer];

    const toHostTopic = `${TOPIC_PREFIX}/g/${code}/tohost`;
    const bcastTopic = `${TOPIC_PREFIX}/g/${code}/bcast`;

    session.onMessage((topic, payload) => {
      if (topic === discoverTopic) {
        this.publishRoomSummary();
        return;
      }

      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(payload);
      } catch {
        return;
      }

      if (topic === toHostTopic) {
        this.handleHostInbound(msg);
      } else if (topic === bcastTopic) {
        this.handleClientInbound(msg);
      }
    });

    session.onDisconnect(() => {
      if (this.roomCode === code) {
        this.onEventCb?.({
          type: 'room:error',
          message: 'Lost connection to Global Online Server.',
        });
      }
    });

    session.subscribe(discoverTopic);
    session.subscribe(toHostTopic);
    session.subscribe(bcastTopic);

    this.publishRoomSummary();
    this.heartbeatTimer = window.setInterval(() => {
      this.publishRoomSummary();
    }, 4000);

    this.onEventCb?.({
      type: 'room:joined',
      code,
      clientId: myId,
      hostId: myId,
      noBots: this.roomNoBots,
      players: [...this.hostPlayers],
    });
  }

  public updateHostMap(mapId: MapId): void {
    this.roomMapId = mapId;
    if (this.isHost) {
      this.publishRoomSummary();
    }
  }

  public async joinOnlineRoom(rawCode: string, playerInfo: PlayerJoinInfo): Promise<void> {
    if (!this.isNetworkOnline()) {
      throw new Error('OFFLINE');
    }

    const code = rawCode.trim().toUpperCase();
    if (!code) {
      throw new Error('INVALID_CODE');
    }

    this.leaveOnlineRoom();

    const myId = `g_${Math.random().toString(36).slice(2, 10)}`;
    const session = new MqttWsSession();
    await session.connect(myId);

    this.roomSession = session;
    this.clientId = myId;
    this.roomCode = code;
    this.isHost = false;
    this.hostPlayers = [];

    const toHostTopic = `${TOPIC_PREFIX}/g/${code}/tohost`;
    const bcastTopic = `${TOPIC_PREFIX}/g/${code}/bcast`;

    session.onMessage((topic, payload) => {
      if (topic !== bcastTopic) return;
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(payload);
      } catch {
        return;
      }
      this.handleClientInbound(msg);
    });

    session.subscribe(bcastTopic);

    // Wait briefly for SUBACK propagation then send join request to host
    window.setTimeout(() => {
      if (this.roomSession !== session || !session.isConnected()) return;
      session.publish(
        toHostTopic,
        JSON.stringify({
          type: 'room:join',
          senderId: myId,
          name: (playerInfo.name || 'Sailor').trim().slice(0, 18) || 'Sailor',
          color: playerInfo.color || PALETTE[1],
          hatId: playerInfo.hatId || 'none',
          visorId: playerInfo.visorId || 'standard',
          petId: playerInfo.petId || 'none',
        }),
      );
    }, 180);

    this.joinTimeoutTimer = window.setTimeout(() => {
      this.onEventCb?.({
        type: 'room:error',
        message: `Global Room ${code} did not respond. Check the code or refresh Active Rooms.`,
      });
      this.leaveOnlineRoom();
    }, 6500);
  }

  private handleHostInbound(msg: Record<string, unknown>): void {
    const type = String(msg.type || '');
    const senderId = String(msg.senderId || '');
    if (!senderId) return;

    const bcastTopic = `${TOPIC_PREFIX}/g/${this.roomCode}/bcast`;
    const broadcast = (payload: Record<string, unknown>) => {
      this.roomSession?.publish(bcastTopic, JSON.stringify(payload));
    };

    if (type === 'room:join') {
      if (this.hostPlayers.some((p) => p.id === senderId)) return;
      if (this.hostPlayers.length >= 10) {
        broadcast({
          type: 'room:error',
          targetId: senderId,
          message: 'Ship is full (10/10 passengers).',
        });
        return;
      }
      if (this.roomStatus === 'playing') {
        broadcast({
          type: 'room:error',
          targetId: senderId,
          message: 'This voyage has already departed.',
        });
        return;
      }

      const usedColors = new Set(this.hostPlayers.map((p) => p.color));
      const reqColor = typeof msg.color === 'string' && msg.color.startsWith('#') ? msg.color.slice(0, 16) : '';
      const color =
        reqColor && !usedColors.has(reqColor)
          ? reqColor
          : PALETTE.find((c) => !usedColors.has(c)) || PALETTE[this.hostPlayers.length % PALETTE.length];

      const joinedPlayer: LobbyPlayer = {
        id: senderId,
        name: String(msg.name || 'Sailor').slice(0, 18),
        color,
        hatId: (typeof msg.hatId === 'string' ? msg.hatId.slice(0, 24) : 'none') as HatId,
        visorId: (typeof msg.visorId === 'string' ? msg.visorId.slice(0, 24) : 'standard') as VisorId,
        petId: (typeof msg.petId === 'string' ? msg.petId.slice(0, 24) : 'none') as PetId,
        isHost: false,
        ready: true,
        micEnabled: false,
      };
      this.hostPlayers.push(joinedPlayer);

      const snapshot = [...this.hostPlayers];
      broadcast({
        type: 'room:joined',
        targetId: senderId,
        code: this.roomCode,
        clientId: senderId,
        hostId: this.clientId,
        noBots: this.roomNoBots,
        players: snapshot,
      });
      broadcast({
        type: 'room:players',
        hostId: this.clientId,
        players: snapshot,
      });
      this.publishRoomSummary();
      return;
    }

    if (type === 'room:leave') {
      const prevLen = this.hostPlayers.length;
      this.hostPlayers = this.hostPlayers.filter((p) => p.id !== senderId);
      if (this.hostPlayers.length !== prevLen) {
        broadcast({
          type: 'room:players',
          hostId: this.clientId,
          players: [...this.hostPlayers],
        });
        this.publishRoomSummary();
      }
      return;
    }

    if (type === 'room:chat') {
      const sender = this.hostPlayers.find((p) => p.id === senderId);
      if (!sender) return;
      const text = String(msg.text || '').trim().slice(0, 200);
      if (!text) return;
      const chatMsg: ChatMessage = {
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        senderId: sender.id,
        senderName: sender.name,
        senderColor: sender.color,
        text,
        timestamp: Date.now(),
      };
      broadcast({ type: 'room:chat', message: chatMsg });
      return;
    }

    if (type === 'player:update_look') {
      this.hostPlayers = this.hostPlayers.map((p) => {
        if (p.id !== senderId) return p;
        return {
          ...p,
          name: typeof msg.name === 'string' && msg.name.trim() ? msg.name.trim().slice(0, 18) : p.name,
          color: typeof msg.color === 'string' && msg.color.startsWith('#') ? msg.color.slice(0, 16) : p.color,
          hatId: (typeof msg.hatId === 'string' ? msg.hatId.slice(0, 24) : p.hatId) as HatId,
          visorId: (typeof msg.visorId === 'string' ? msg.visorId.slice(0, 24) : p.visorId) as VisorId,
          petId: (typeof msg.petId === 'string' ? msg.petId.slice(0, 24) : (p.petId || 'none')) as PetId,
        };
      });
      broadcast({ type: 'room:players', hostId: this.clientId, players: [...this.hostPlayers] });
      return;
    }

    if (type === 'player:move') {
      broadcast({
        type: 'player:moved',
        id: senderId,
        x: Number(msg.x || 0),
        y: Number(msg.y || 0),
        z: Number(msg.z || 0),
        yaw: Number(msg.yaw || 0),
        speed: Number(msg.speed || 0),
        disguisedAsId: typeof msg.disguisedAsId === 'string' ? msg.disguisedAsId : null,
      });
      return;
    }

    if (type === 'rtc:offer' || type === 'rtc:answer' || type === 'rtc:ice') {
      broadcast({ ...msg, fromId: senderId });
      return;
    }

    if (type === 'rtc:mic_state') {
      const micEnabled = Boolean(msg.micEnabled);
      this.hostPlayers = this.hostPlayers.map((p) =>
        p.id === senderId ? { ...p, micEnabled } : p,
      );
      broadcast({ type: 'rtc:mic_state', id: senderId, micEnabled });
      return;
    }

    if (type === 'rtc:speaking') {
      broadcast({ type: 'rtc:speaking', id: senderId, speaking: Boolean(msg.speaking) });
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
      broadcast({ ...msg, senderId });
    }
  }

  private handleClientInbound(msg: Record<string, unknown>): void {
    const targetId = typeof msg.targetId === 'string' ? msg.targetId : '';
    if (targetId && targetId !== this.clientId) return;

    const type = String(msg.type || '');
    if (type === 'room:joined' || type === 'room:error') {
      if (this.joinTimeoutTimer !== null) {
        window.clearTimeout(this.joinTimeoutTimer);
        this.joinTimeoutTimer = null;
      }
    }

    // Ignore echoes of our own movement / speaking / kill / sabotage / meeting when we already applied locally
    const senderId = typeof msg.senderId === 'string' ? msg.senderId : '';
    const moveId = typeof msg.id === 'string' ? msg.id : '';
    if (type === 'player:moved' && moveId === this.clientId) return;
    if (type === 'rtc:speaking' && moveId === this.clientId) return;
    if (
      (type === 'game:kill' ||
        type === 'game:task' ||
        type === 'game:sabotage' ||
        type === 'game:shield' ||
        type === 'game:cloak' ||
        type === 'game:silence' ||
        type === 'game:report' ||
        type === 'game:emergency' ||
        type === 'game:vote') &&
      senderId === this.clientId
    ) {
      return;
    }

    if (type === 'room:host_left' && !this.isHost) {
      this.onEventCb?.({
        type: 'room:error',
        message: 'Host closed the Global Online Server.',
      });
      this.leaveOnlineRoom();
      return;
    }

    this.onEventCb?.(msg);
  }

  public send(payload: Record<string, unknown>): void {
    if (!this.roomSession || !this.roomSession.isConnected() || !this.roomCode) return;
    const type = String(payload.type || '');
    const bcastTopic = `${TOPIC_PREFIX}/g/${this.roomCode}/bcast`;
    const toHostTopic = `${TOPIC_PREFIX}/g/${this.roomCode}/tohost`;

    if (this.isHost) {
      if (type === 'room:settings') {
        this.roomNoBots = Boolean(payload.noBots);
        this.roomSession.publish(
          bcastTopic,
          JSON.stringify({
            type: 'room:settings',
            noBots: this.roomNoBots,
          }),
        );
        return;
      }
      if (type === 'player:update_look') {
        this.hostPlayers = this.hostPlayers.map((p) => {
          if (p.id !== this.clientId) return p;
          return {
            ...p,
            name: typeof payload.name === 'string' && payload.name.trim() ? payload.name.trim().slice(0, 18) : p.name,
            color: typeof payload.color === 'string' && payload.color.startsWith('#') ? payload.color.slice(0, 16) : p.color,
            hatId: (typeof payload.hatId === 'string' ? payload.hatId.slice(0, 24) : p.hatId) as HatId,
            visorId: (typeof payload.visorId === 'string' ? payload.visorId.slice(0, 24) : p.visorId) as VisorId,
            petId: (typeof payload.petId === 'string' ? payload.petId.slice(0, 24) : (p.petId || 'none')) as PetId,
          };
        });
        this.roomSession.publish(
          bcastTopic,
          JSON.stringify({ type: 'room:players', hostId: this.clientId, players: [...this.hostPlayers] }),
        );
        return;
      }
      if (type === 'match:start') {
        if (this.roomNoBots && this.hostPlayers.length < 3) {
          this.onEventCb?.({
            type: 'room:error',
            message: 'At least 3 human players are required when bots are disabled.',
          });
          return;
        }
        this.roomStatus = 'playing';
        this.publishRoomSummary();
        this.roomSession.publish(
          bcastTopic,
          JSON.stringify({
            type: 'match:started',
            assignments: payload.assignments,
            mapId: payload.mapId || this.roomMapId,
            seed: payload.seed || Date.now(),
          }),
        );
        return;
      }
      if (type === 'room:chat') {
        const host = this.hostPlayers.find((p) => p.id === this.clientId);
        const text = String(payload.text || '').trim().slice(0, 200);
        if (!host || !text) return;
        this.roomSession.publish(
          bcastTopic,
          JSON.stringify({
            type: 'room:chat',
            message: {
              id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              senderId: host.id,
              senderName: host.name,
              senderColor: host.color,
              text,
              timestamp: Date.now(),
            },
          }),
        );
        return;
      }
      if (type === 'player:move') {
        this.roomSession.publish(
          bcastTopic,
          JSON.stringify({
            type: 'player:moved',
            id: this.clientId,
            x: Number(payload.x || 0),
            y: Number(payload.y || 0),
            z: Number(payload.z || 0),
            yaw: Number(payload.yaw || 0),
            speed: Number(payload.speed || 0),
            disguisedAsId: payload.disguisedAsId ?? null,
          }),
        );
        return;
      }
      if (type === 'rtc:offer' || type === 'rtc:answer' || type === 'rtc:ice') {
        this.roomSession.publish(bcastTopic, JSON.stringify({ ...payload, fromId: this.clientId }));
        return;
      }
      if (type === 'rtc:mic_state' || type === 'rtc:speaking') {
        this.roomSession.publish(bcastTopic, JSON.stringify({ ...payload, id: this.clientId }));
        return;
      }
      this.roomSession.publish(bcastTopic, JSON.stringify({ ...payload, senderId: this.clientId }));
    } else {
      this.roomSession.publish(toHostTopic, JSON.stringify({ ...payload, senderId: this.clientId }));
    }
  }

  public leaveOnlineRoom(): void {
    if (this.heartbeatTimer !== null) {
      window.clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (this.joinTimeoutTimer !== null) {
      window.clearTimeout(this.joinTimeoutTimer);
      this.joinTimeoutTimer = null;
    }

    if (this.roomSession && this.roomSession.isConnected() && this.roomCode) {
      if (this.isHost) {
        this.roomSession.publish(
          `${TOPIC_PREFIX}/g/${this.roomCode}/bcast`,
          JSON.stringify({ type: 'room:host_left' }),
        );
        // Notify active directory viewers worldwide that this room closed
        this.roomSession.publish(
          `${TOPIC_PREFIX}/rooms/${this.roomCode}`,
          JSON.stringify({ code: this.roomCode, closed: true }),
          false,
        );
      } else {
        this.roomSession.publish(
          `${TOPIC_PREFIX}/g/${this.roomCode}/tohost`,
          JSON.stringify({ type: 'room:leave', senderId: this.clientId }),
        );
      }
    }

    this.roomSession?.disconnect();
    this.roomSession = null;
    this.roomCode = '';
    this.isHost = false;
    this.hostPlayers = [];
  }
}

export const globalOnlineClient = new GlobalOnlineManager();
