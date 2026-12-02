import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';
import { createPersistentStore } from './store.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CANDIDATE_STATIC_DIRS = [
  path.resolve(__dirname, '../dist/ssui/browser'),
  path.resolve(__dirname, 'public')
];
const PORT = Number(process.env.PORT || 8080);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.ico': 'image/x-icon',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2'
};

export function createAppServer(options = {}) {
  const store = createPersistentStore(options.dbPath);

  function countRoomClients(roomCode) {
    let count = 0;
    for (const client of wss.clients) {
      if (client.readyState === WebSocket.OPEN && client.roomCode === roomCode) {
        count++;
      }
    }
    return count;
  }

  const server = http.createServer((req, res) => {
    const reqPath = (req.url || '/').split('?')[0];

    if (reqPath === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        status: 'ok',
        rooms: store.listRooms(countRoomClients).length,
        connections: wss.clients.size
      }));
      return;
    }

    if (reqPath === '/api/rooms' && req.method === 'GET') {
      res.writeHead(200, {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*'
      });
      res.end(JSON.stringify({ rooms: store.listRooms(countRoomClients) }));
      return;
    }

    if (reqPath.startsWith('/api/')) {
      res.writeHead(404, {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*'
      });
      res.end(JSON.stringify({
        status: 404,
        error: 'Not Found',
        message: 'The requested API endpoint does not exist.'
      }));
      return;
    }

    const staticDir = CANDIDATE_STATIC_DIRS.find((dir) => fs.existsSync(path.join(dir, 'index.html')));
    if (!staticDir) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        service: 'ssui-server',
        message: 'WebSocket & SQLite backend running. Build the frontend (`npm run build`) to serve the web app on this port.'
      }));
      return;
    }

    const safeRel = path.normalize(reqPath === '/' ? 'index.html' : reqPath).replace(/^(\.\.[/\\])+/, '');
    let filePath = path.join(staticDir, safeRel);
    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      if (path.extname(reqPath)) {
        res.writeHead(404, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          status: 404,
          error: 'Not Found',
          message: `Asset ${reqPath} was not found.`
        }));
        return;
      }
      filePath = path.join(staticDir, 'index.html');
    }

    const ext = path.extname(filePath).toLowerCase();
    const baseName = path.basename(filePath);
    const noCacheFiles = new Set([
      'index.html',
      'ngsw.json',
      'ngsw-worker.js',
      'safety-worker.js',
      'manifest.webmanifest'
    ]);
    const headers = {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream'
    };
    if (noCacheFiles.has(baseName)) {
      headers['Cache-Control'] = 'no-cache, no-store, must-revalidate';
    }
    res.writeHead(200, headers);
    if (baseName === 'index.html') {
      try {
        res.end(fs.readFileSync(filePath));
      } catch {
        res.end();
      }
      return;
    }
    const stream = fs.createReadStream(filePath);
    stream.on('error', () => {
      if (!res.headersSent) {
        res.writeHead(404);
      }
      res.end();
    });
    stream.pipe(res);
  });

  server.requestTimeout = 30000;
  server.headersTimeout = 35000;
  server.keepAliveTimeout = 65000;

  const wss = new WebSocketServer({ server });

  // Keep WebSocket connections alive behind Render / reverse-proxy idle timeouts
  const heartbeat = setInterval(() => {
    for (const client of wss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.ping();
      }
    }
  }, 25000);
  heartbeat.unref();

  function sendJson(ws, action, payload) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ action, payload, timestamp: Date.now() }));
    }
  }

  function broadcastAll(action, payload, exceptWs = null) {
    for (const client of wss.clients) {
      if (client !== exceptWs && client.readyState === WebSocket.OPEN) {
        sendJson(client, action, payload);
      }
    }
  }

  function broadcastToRoom(roomCode, action, payload, exceptWs = null) {
    for (const client of wss.clients) {
      if (
        client !== exceptWs &&
        client.readyState === WebSocket.OPEN &&
        client.roomCode === roomCode
      ) {
        sendJson(client, action, payload);
      }
    }
  }

  function getRoomParticipants(roomCode) {
    const participants = [];
    const seen = new Set();
    for (const client of wss.clients) {
      if (
        client.readyState === WebSocket.OPEN &&
        client.roomCode === roomCode &&
        client.participant &&
        !seen.has(client.participant.id)
      ) {
        seen.add(client.participant.id);
        participants.push(client.participant);
      }
    }
    return participants.slice(0, 12);
  }

  function notifyPresence(roomCode) {
    if (!roomCode) return;
    const activeCount = countRoomClients(roomCode);
    const participants = getRoomParticipants(roomCode);
    broadcastAll('room_presence', { roomCode, activeCount, participants });
  }

  function normalizeParticipant(raw, fallbackName = 'Guest') {
    if (!raw || typeof raw !== 'object') {
      return {
        id: `p-${Math.random().toString(36).slice(2, 8)}`,
        name: fallbackName,
        colorSeed: `${fallbackName}-${Math.random().toString(36).slice(2, 6)}`
      };
    }
    return {
      id: String(raw.id || `p-${Math.random().toString(36).slice(2, 8)}`),
      name: String(raw.name || fallbackName).slice(0, 32),
      colorSeed: String(raw.colorSeed || raw.name || fallbackName)
    };
  }

  function moveSocketToRoom(ws, nextRoomCode, participant = null) {
    if (participant) {
      ws.participant = participant;
    }
    const prev = ws.roomCode;
    if (prev === nextRoomCode) {
      if (nextRoomCode) notifyPresence(nextRoomCode);
      return;
    }
    ws.roomCode = nextRoomCode;
    if (prev) notifyPresence(prev);
    if (nextRoomCode) notifyPresence(nextRoomCode);
  }

  wss.on('connection', (ws) => {
    ws.roomCode = null;
    ws.participant = null;

    ws.on('message', (raw) => {
      let msg;
      try {
        msg = JSON.parse(raw.toString());
      } catch {
        sendJson(ws, 'error', { message: 'Invalid JSON message.' });
        return;
      }

      const { action, payload = {} } = msg;

      switch (action) {
        case 'list_rooms': {
          sendJson(ws, 'list_rooms', { rooms: store.listRooms(countRoomClients) });
          break;
        }

        case 'check_room': {
          const roomCode = String(payload?.roomCode || '').trim().toLowerCase();
          const room = store.getRoom(roomCode);
          if (!room) {
            sendJson(ws, 'error', {
              code: 'ROOM_NOT_FOUND',
              roomCode,
              message: `Room #${roomCode} could not be found.`
            });
            break;
          }
          sendJson(ws, 'room_checked', { room });
          break;
        }

        case 'create_room': {
          const result = store.createRoom(payload);
          if (result.error) {
            sendJson(ws, 'error', { message: result.error });
            break;
          }
          const participant = normalizeParticipant(payload.participant, result.room.host);
          moveSocketToRoom(ws, result.room.code, participant);
          const roomWithPresence = {
            ...result.room,
            activeCount: countRoomClients(result.room.code),
            participants: getRoomParticipants(result.room.code)
          };
          sendJson(ws, 'room_created', { room: roomWithPresence, hostKey: result.hostKey });
          broadcastAll('create_room', roomWithPresence, ws);
          break;
        }

        case 'sync_state': {
          const roomCode = String(payload?.roomCode || '').trim().toLowerCase();
          if (!store.getRoom(roomCode)) {
            sendJson(ws, 'error', {
              code: 'ROOM_NOT_FOUND',
              roomCode,
              message: `Room #${roomCode} could not be found.`
            });
            break;
          }
          const participant = normalizeParticipant(payload.participant, 'Guest');
          moveSocketToRoom(ws, roomCode, participant);
          const state = store.getRoomState(roomCode, countRoomClients(roomCode));
          state.room.participants = getRoomParticipants(roomCode);
          const isHost = Boolean(payload?.hostKey && store.verifyHost(roomCode, payload.hostKey).ok);
          sendJson(ws, 'sync_state', { ...state, isHost });
          break;
        }

        case 'leave_room': {
          moveSocketToRoom(ws, null);
          break;
        }

        case 'verify_host': {
          const roomCode = String(payload?.roomCode || '').trim().toLowerCase();
          const result = store.verifyHost(roomCode, payload?.hostKey);
          if (!result.ok) {
            sendJson(ws, 'error', { message: result.error });
            break;
          }
          sendJson(ws, 'host_verified', {
            roomCode,
            hostKey: String(payload.hostKey).trim().toUpperCase(),
            verified: true
          });
          break;
        }

        case 'send_question': {
          const result = store.addQuestion(payload);
          if (result.error) {
            sendJson(ws, 'error', { message: result.error });
            break;
          }
          broadcastToRoom(result.question.roomCode, 'send_question', result.question);
          break;
        }

        case 'upvote_question': {
          const updated = store.upvoteQuestion(payload);
          if (updated) {
            broadcastToRoom(
              String(payload.roomCode || '').toLowerCase(),
              'upvote_question',
              { questionId: updated.id, newCount: updated.upvotes },
              ws
            );
          }
          break;
        }

        case 'mark_answered': {
          const result = store.markAnswered(payload);
          if (result.error) {
            sendJson(ws, 'error', { message: result.error });
            break;
          }
          broadcastToRoom(
            String(payload.roomCode || '').toLowerCase(),
            'mark_answered',
            { questionId: result.id, isAnswered: result.isAnswered }
          );
          break;
        }

        case 'pin_question': {
          const result = store.pinQuestion(payload);
          if (result.error) {
            sendJson(ws, 'error', { message: result.error });
            break;
          }
          broadcastToRoom(
            String(payload.roomCode || '').toLowerCase(),
            'pin_question',
            { questionId: result.id, isPinned: result.isPinned }
          );
          break;
        }

        case 'delete_question': {
          const result = store.deleteQuestion(payload);
          if (result.error) {
            sendJson(ws, 'error', { message: result.error });
            break;
          }
          if (result.deleted) {
            broadcastToRoom(
              String(payload.roomCode || '').toLowerCase(),
              'delete_question',
              { questionId: payload.questionId }
            );
          }
          break;
        }

        case 'toggle_qa': {
          const result = store.toggleQa(payload);
          if (result.error) {
            sendJson(ws, 'error', { message: result.error });
            break;
          }
          broadcastAll('toggle_qa', {
            roomCode: result.room.code,
            isOpen: result.room.isQaOpen
          });
          break;
        }

        case 'end_room': {
          const result = store.endRoom(payload);
          if (result.error) {
            sendJson(ws, 'error', { message: result.error });
            break;
          }
          if (result.ended) {
            for (const client of wss.clients) {
              if (client.roomCode === result.roomCode) {
                client.roomCode = null;
              }
            }
            broadcastAll('room_ended', { roomCode: result.roomCode });
          }
          break;
        }

        case 'create_poll': {
          const result = store.createPoll(payload);
          if (result.error) {
            sendJson(ws, 'error', { message: result.error });
            break;
          }
          broadcastToRoom(result.poll.roomCode, 'create_poll', { poll: result.poll });
          break;
        }

        case 'vote_poll': {
          const result = store.votePoll(payload);
          if (result) {
            broadcastToRoom(
              String(payload.roomCode || '').toLowerCase(),
              'vote_poll',
              { pollId: result.pollId, optionId: result.optionId },
              ws
            );
          }
          break;
        }

        case 'room_reaction': {
          const roomCode = String(payload?.roomCode || '').trim().toLowerCase();
          const allowedReactions = new Set(['clap', 'insight', 'spark']);
          const reaction = allowedReactions.has(payload?.reaction) ? payload.reaction : null;
          if (roomCode && reaction) {
            broadcastToRoom(
              roomCode,
              'room_reaction',
              {
                id: payload.id || `rx-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
                roomCode,
                reaction,
                author: ws.participant?.name || 'Guest'
              },
              ws
            );
          }
          break;
        }

        case 'ping': {
          sendJson(ws, 'ping', { ok: true });
          break;
        }

        default: {
          sendJson(ws, 'error', { message: `Unsupported action: ${action}` });
        }
      }
    });

    ws.on('close', () => {
      const prev = ws.roomCode;
      ws.roomCode = null;
      if (prev) notifyPresence(prev);
    });
  });

  const closeAll = () =>
    new Promise((resolve) => {
      clearInterval(heartbeat);
      for (const client of wss.clients) {
        client.terminate();
      }
      wss.close(() => {
        server.close(() => {
          store.close();
          resolve();
        });
      });
    });

  return { server, wss, store, closeAll };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { server, closeAll } = createAppServer();
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`[ssui] Server listening on http://0.0.0.0:${PORT} (ws://0.0.0.0:${PORT})`);
  });

  const shutdown = async () => {
    await closeAll();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}
