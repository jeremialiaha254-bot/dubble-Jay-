import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

type PeerRole = 'host' | 'phone';

interface RoomState {
  host?: WebSocket;
  phone?: WebSocket;
  phoneLabel?: string;
  updatedAt: number;
}

interface ClientMeta {
  roomId?: string;
  role?: PeerRole;
  isAlive: boolean;
}

const ROOM_CODE_RE = /^[A-Z0-9]{4,12}$/;
const RELAY_TYPES = new Set([
  'offer',
  'answer',
  'ice-candidate',
  'phone-control',
  'phone-status',
]);
const ALLOWED_CONTROL_ACTIONS = new Set([
  'flip-camera',
  'toggle-mute',
  'toggle-video',
  'disconnect',
]);

function safeSend(ws: WebSocket | undefined, payload: Record<string, unknown>) {
  if (!ws || ws.readyState !== WebSocket.OPEN) return;
  try {
    ws.send(JSON.stringify(payload));
  } catch {
    // ignore closed/errored sockets
  }
}

async function startServer() {
  const app = express();
  const server = http.createServer(app);
  const PORT = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: 64 * 1024,
  });

  server.on('upgrade', (request, socket, head) => {
    try {
      const url = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`);
      if (url.pathname === '/ws/phone-sync') {
        wss.handleUpgrade(request, socket, head, (ws) => {
          wss.emit('connection', ws, request);
        });
      }
    } catch {
      socket.destroy();
    }
  });

  const rooms = new Map<string, RoomState>();
  const clientMeta = new WeakMap<WebSocket, ClientMeta>();

  const detachSocket = (ws: WebSocket) => {
    const meta = clientMeta.get(ws);
    if (!meta?.roomId || !meta.role) return;
    const room = rooms.get(meta.roomId);
    if (!room) return;

    if (meta.role === 'host' && room.host === ws) {
      room.host = undefined;
      safeSend(room.phone, { type: 'peer-left', role: 'host' });
    } else if (meta.role === 'phone' && room.phone === ws) {
      room.phone = undefined;
      room.phoneLabel = undefined;
      safeSend(room.host, { type: 'peer-left', role: 'phone' });
    }

    if (!room.host && !room.phone) {
      rooms.delete(meta.roomId);
    } else {
      room.updatedAt = Date.now();
    }
    meta.roomId = undefined;
    meta.role = undefined;
  };

  wss.on('connection', (ws) => {
    clientMeta.set(ws, { isAlive: true });

    ws.on('pong', () => {
      const meta = clientMeta.get(ws);
      if (meta) meta.isAlive = true;
    });

    ws.on('message', (rawData) => {
      let msg: Record<string, unknown>;
      try {
        const text = typeof rawData === 'string' ? rawData : rawData.toString('utf8');
        const parsed = JSON.parse(text);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return;
        msg = parsed as Record<string, unknown>;
      } catch {
        return;
      }

      const type = typeof msg.type === 'string' ? msg.type : '';
      if (!type) return;

      if (type === 'ping') {
        safeSend(ws, { type: 'pong' });
        return;
      }

      if (type === 'join') {
        const rawRoom = typeof msg.roomId === 'string' ? msg.roomId.trim().toUpperCase() : '';
        const role = msg.role === 'host' || msg.role === 'phone' ? msg.role : null;
        if (!ROOM_CODE_RE.test(rawRoom) || !role) {
          safeSend(ws, { type: 'error', message: 'Invalid pairing room code.' });
          return;
        }

        // Detach from any prior room cleanly
        detachSocket(ws);

        let room = rooms.get(rawRoom);
        if (!room) {
          room = { updatedAt: Date.now() };
          rooms.set(rawRoom, room);
        }

        const meta = clientMeta.get(ws) || { isAlive: true };
        meta.roomId = rawRoom;
        meta.role = role;
        clientMeta.set(ws, meta);

        if (role === 'host') {
          if (room.host && room.host !== ws) {
            try {
              room.host.close(1000, 'Replaced by new studio host session');
            } catch {
              // ignore
            }
          }
          room.host = ws;
          room.updatedAt = Date.now();
          safeSend(ws, {
            type: 'joined',
            roomId: rawRoom,
            role: 'host',
            phonePresent: Boolean(room.phone && room.phone.readyState === WebSocket.OPEN),
            phoneLabel: room.phoneLabel || 'Second Phone',
          });
          if (room.phone && room.phone.readyState === WebSocket.OPEN) {
            safeSend(room.phone, { type: 'peer-joined', role: 'host' });
          }
        } else {
          const rawLabel =
            typeof msg.deviceLabel === 'string'
              ? msg.deviceLabel.trim().slice(0, 48)
              : 'Second Phone';
          if (room.phone && room.phone !== ws) {
            try {
              room.phone.close(1000, 'Replaced by newer phone camera');
            } catch {
              // ignore
            }
          }
          room.phone = ws;
          room.phoneLabel = rawLabel || 'Second Phone';
          room.updatedAt = Date.now();
          safeSend(ws, {
            type: 'joined',
            roomId: rawRoom,
            role: 'phone',
            hostPresent: Boolean(room.host && room.host.readyState === WebSocket.OPEN),
          });
          if (room.host && room.host.readyState === WebSocket.OPEN) {
            safeSend(room.host, {
              type: 'peer-joined',
              role: 'phone',
              deviceLabel: room.phoneLabel,
            });
          }
        }
        return;
      }

      if (type === 'leave') {
        detachSocket(ws);
        return;
      }

      if (!RELAY_TYPES.has(type)) return;

      const meta = clientMeta.get(ws);
      if (!meta?.roomId || !meta.role) return;
      const room = rooms.get(meta.roomId);
      if (!room) return;

      if (type === 'phone-control') {
        const action = typeof msg.action === 'string' ? msg.action : '';
        if (!ALLOWED_CONTROL_ACTIONS.has(action)) return;
      }

      const target = meta.role === 'host' ? room.phone : room.host;
      if (!target || target.readyState !== WebSocket.OPEN) return;

      safeSend(target, {
        ...msg,
        fromRole: meta.role,
      });
      room.updatedAt = Date.now();
    });

    ws.on('close', () => {
      detachSocket(ws);
    });

    ws.on('error', () => {
      detachSocket(ws);
    });
  });

  const heartbeatInterval = setInterval(() => {
    wss.clients.forEach((ws) => {
      const meta = clientMeta.get(ws);
      if (!meta || !meta.isAlive) {
        detachSocket(ws);
        try {
          ws.terminate();
        } catch {
          // ignore
        }
        return;
      }
      meta.isAlive = false;
      try {
        ws.ping();
      } catch {
        // ignore
      }
    });
  }, 30000);

  wss.on('close', () => {
    clearInterval(heartbeatInterval);
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        ws: { server },
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`DUBBLE CAST STUDIO server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
