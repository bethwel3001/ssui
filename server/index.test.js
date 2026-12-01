import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { WebSocket } from 'ws';
import { createAppServer } from './index.js';

function connectClient(port) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}`);
    const queue = [];
    const waiters = [];

    ws.on('message', (raw) => {
      const msg = JSON.parse(raw.toString());
      if (waiters.length > 0) {
        waiters.shift()(msg);
      } else {
        queue.push(msg);
      }
    });

    ws.nextMessage = (predicate = null, timeoutMs = 3000) => {
      const idx = predicate ? queue.findIndex(predicate) : 0;
      if (idx >= 0 && queue.length > 0) {
        return Promise.resolve(queue.splice(idx, 1)[0]);
      }
      return new Promise((res, rej) => {
        const timer = setTimeout(() => rej(new Error('Timed out waiting for WS message')), timeoutMs);
        const wait = (msg) => {
          if (!predicate || predicate(msg)) {
            clearTimeout(timer);
            res(msg);
          } else {
            queue.push(msg);
            waiters.push(wait);
          }
        };
        waiters.push(wait);
      });
    };

    ws.sendAction = (action, payload = {}) => {
      ws.send(JSON.stringify({ action, payload, timestamp: Date.now() }));
    };

    ws.on('open', () => resolve(ws));
    ws.on('error', reject);
  });
}

function getJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let body = '';
      res.on('data', chunk => { body += chunk; });
      res.on('end', () => resolve({ status: res.statusCode, body: JSON.parse(body) }));
    }).on('error', reject);
  });
}

test('SQLite backend starts empty with zero mock data and persists real-time rooms, Q&A, host auth, and polls across restarts', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ssui-db-'));
  const dbPath = path.join(tmpDir, 'test.db');

  let hostKey = '';

  // Phase 1: Boot fresh server with empty DB
  {
    const { server, closeAll } = createAppServer({ dbPath });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();

    const clientA = await connectClient(port);
    const clientB = await connectClient(port);

    try {
      // Starts completely empty (no mock rooms) & unknown API returns 404
      const health = await getJson(`http://127.0.0.1:${port}/health`);
      assert.equal(health.status, 200);
      assert.equal(health.body.rooms, 0);

      const api404 = await getJson(`http://127.0.0.1:${port}/api/unknown`);
      assert.equal(api404.status, 404);
      assert.equal(api404.body.status, 404);

      clientA.sendAction('list_rooms');
      const initialList = await clientA.nextMessage(m => m.action === 'list_rooms');
      assert.deepEqual(initialList.payload.rooms, []);

      // Unknown room returns ROOM_NOT_FOUND
      clientB.sendAction('sync_state', { roomCode: 'missing-room' });
      const notFound = await clientB.nextMessage(m => m.action === 'error');
      assert.equal(notFound.payload.code, 'ROOM_NOT_FOUND');

      // Create room returns hostKey to creator and broadcasts room to others
      clientA.sendAction('create_room', {
        code: 'launch-qa',
        name: 'Launch Townhall',
        host: 'Bethwel',
        description: 'Live product questions',
        isQaOpen: true,
        category: 'Product'
      });

      const ack = await clientA.nextMessage(m => m.action === 'room_created');
      assert.equal(ack.payload.room.code, 'launch-qa');
      assert.equal(ack.payload.room.category, 'Product');
      assert.ok(ack.payload.hostKey);
      hostKey = ack.payload.hostKey;

      const createdB = await clientB.nextMessage(m => m.action === 'create_room');
      assert.equal(createdB.payload.code, 'launch-qa');

      // Client B joins room and receives synced state + presence
      clientB.sendAction('sync_state', {
        roomCode: 'launch-qa',
        participant: { id: 'p-b', name: 'Guest B', colorSeed: 'b-seed' }
      });
      const syncB = await clientB.nextMessage(m => m.action === 'sync_state');
      assert.equal(syncB.payload.room.code, 'launch-qa');
      assert.equal(syncB.payload.room.activeCount, 2);
      assert.equal(syncB.payload.room.participants.length, 2);
      assert.equal(syncB.payload.isHost, false);

      // Client B sends a live reaction to room
      clientB.sendAction('room_reaction', { roomCode: 'launch-qa', reaction: 'insight' });
      const rxA = await clientA.nextMessage(m => m.action === 'room_reaction');
      assert.equal(rxA.payload.reaction, 'insight');
      assert.equal(rxA.payload.author, 'Guest B');

      // Submit & upvote question
      clientB.sendAction('send_question', {
        id: 'q-real-1',
        roomCode: 'launch-qa',
        author: 'Attendee',
        content: 'Is this persisted to SQLite?',
        category: 'Engineering',
        upvotes: 1
      });
      const qMsg = await clientA.nextMessage(m => m.action === 'send_question');
      assert.equal(qMsg.payload.id, 'q-real-1');

      clientB.sendAction('upvote_question', { roomCode: 'launch-qa', questionId: 'q-real-1', newCount: 2 });
      const upA = await clientA.nextMessage(m => m.action === 'upvote_question');
      assert.equal(upA.payload.newCount, 2);

      // Unauthorized attendee cannot pin or pause Q&A
      clientB.sendAction('toggle_qa', { roomCode: 'launch-qa', isOpen: false, hostKey: 'WRONG' });
      const authErr = await clientB.nextMessage(m => m.action === 'error');
      assert.match(authErr.payload.message, /authorization/i);

      // Authorized host pins question, creates poll, and toggles Q&A
      clientA.sendAction('pin_question', { roomCode: 'launch-qa', questionId: 'q-real-1', isPinned: true, hostKey });
      const pinB = await clientB.nextMessage(m => m.action === 'pin_question');
      assert.equal(pinB.payload.isPinned, true);

      clientA.sendAction('create_poll', {
        roomCode: 'launch-qa',
        question: 'Which platform next?',
        options: ['Web', 'Mobile'],
        hostKey
      });
      const pollB = await clientB.nextMessage(m => m.action === 'create_poll');
      assert.equal(pollB.payload.poll.options.length, 2);

      // Attendee votes in poll
      const firstOptionId = pollB.payload.poll.options[0].id;
      clientB.sendAction('vote_poll', { roomCode: 'launch-qa', optionId: firstOptionId });
      const voteA = await clientA.nextMessage(m => m.action === 'vote_poll');
      assert.equal(voteA.payload.optionId, firstOptionId);

      // Verify host key endpoint works (case-insensitive)
      clientB.sendAction('verify_host', { roomCode: 'launch-qa', hostKey: hostKey.toLowerCase() });
      const verified = await clientB.nextMessage(m => m.action === 'host_verified');
      assert.equal(verified.payload.verified, true);
    } finally {
      clientA.close();
      clientB.close();
      await closeAll();
    }
  }

  // Phase 2: Restart server, verify persistence, end room, and verify room code can be reused
  {
    const { server, closeAll } = createAppServer({ dbPath });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();

    const client = await connectClient(port);
    const newHost = await connectClient(port);
    try {
      client.sendAction('sync_state', { roomCode: 'launch-qa', hostKey });
      const state = await client.nextMessage(m => m.action === 'sync_state');
      assert.equal(state.payload.room.name, 'Launch Townhall');
      assert.equal(state.payload.isHost, true);
      assert.equal(state.payload.questions.length, 1);
      assert.equal(state.payload.questions[0].upvotes, 2);
      assert.equal(state.payload.questions[0].isPinned, true);
      assert.equal(state.payload.polls.length, 1);
      assert.equal(state.payload.polls[0].totalVotes, 1);

      // End room frees up the room code
      client.sendAction('end_room', { roomCode: 'launch-qa', hostKey });
      const endedClient = await client.nextMessage(m => m.action === 'room_ended');
      const endedOther = await newHost.nextMessage(m => m.action === 'room_ended');
      assert.equal(endedClient.payload.roomCode, 'launch-qa');
      assert.equal(endedOther.payload.roomCode, 'launch-qa');

      // Another host can now create a fresh room using the same #launch-qa code & custom passcode
      newHost.sendAction('create_room', {
        code: 'launch-qa',
        name: 'Fresh Session',
        host: 'New Host',
        hostKey: 'custom99'
      });
      const recreated = await newHost.nextMessage(m => m.action === 'room_created');
      assert.equal(recreated.payload.room.code, 'launch-qa');
      assert.equal(recreated.payload.room.name, 'Fresh Session');
      assert.equal(recreated.payload.hostKey, 'CUSTOM99');

      newHost.sendAction('sync_state', { roomCode: 'launch-qa', hostKey: 'custom99' });
      const freshState = await newHost.nextMessage(m => m.action === 'sync_state');
      assert.equal(freshState.payload.isHost, true);
      assert.equal(freshState.payload.questions.length, 0);
      assert.equal(freshState.payload.polls.length, 0);
    } finally {
      client.close();
      newHost.close();
      await closeAll();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  }
});
