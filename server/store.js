import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_DB_PATH = path.resolve(__dirname, 'data/ssui.db');

/**
 * Persistent SQLite store backed by Node's built-in node:sqlite module.
 * Starts clean with zero seeded or mock records.
 */
export function createPersistentStore(dbPath = process.env.DB_PATH || DEFAULT_DB_PATH) {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');
  if (dbPath !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;');
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS rooms (
      code TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      host TEXT NOT NULL,
      host_key TEXT NOT NULL,
      is_qa_open INTEGER NOT NULL DEFAULT 1,
      created_at INTEGER NOT NULL,
      category TEXT NOT NULL DEFAULT 'General'
    );

    CREATE TABLE IF NOT EXISTS questions (
      id TEXT PRIMARY KEY,
      room_code TEXT NOT NULL,
      author TEXT NOT NULL,
      content TEXT NOT NULL,
      category TEXT NOT NULL,
      upvotes INTEGER NOT NULL DEFAULT 1,
      created_at INTEGER NOT NULL,
      is_answered INTEGER NOT NULL DEFAULT 0,
      is_pinned INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (room_code) REFERENCES rooms(code) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_questions_room ON questions(room_code, created_at DESC);

    CREATE TABLE IF NOT EXISTS polls (
      id TEXT PRIMARY KEY,
      room_code TEXT NOT NULL,
      question TEXT NOT NULL,
      total_votes INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at INTEGER NOT NULL,
      FOREIGN KEY (room_code) REFERENCES rooms(code) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS poll_options (
      id TEXT PRIMARY KEY,
      poll_id TEXT NOT NULL,
      text TEXT NOT NULL,
      votes INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (poll_id) REFERENCES polls(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_polls_room ON polls(room_code, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_poll_options_poll ON poll_options(poll_id, sort_order ASC);
  `);

  const mapRoom = (row, activeCount = 0) => ({
    code: row.code,
    name: row.name,
    description: row.description,
    host: row.host,
    isQaOpen: Boolean(row.is_qa_open),
    activeCount,
    createdAt: row.created_at,
    category: row.category
  });

  const mapQuestion = (row) => ({
    id: row.id,
    roomCode: row.room_code,
    author: row.author,
    content: row.content,
    category: row.category,
    upvotes: row.upvotes,
    createdAt: row.created_at,
    isAnswered: Boolean(row.is_answered),
    isPinned: Boolean(row.is_pinned)
  });

  const getRoomPolls = (roomCode) => {
    const pollRows = db
      .prepare('SELECT id, room_code, question, total_votes, is_active, created_at FROM polls WHERE room_code = ? AND is_active = 1 ORDER BY created_at DESC')
      .all(roomCode);

    const optStmt = db.prepare(
      'SELECT id, text, votes FROM poll_options WHERE poll_id = ? ORDER BY sort_order ASC'
    );

    return pollRows.map(p => ({
      id: p.id,
      roomCode: p.room_code,
      question: p.question,
      totalVotes: p.total_votes,
      isActive: Boolean(p.is_active),
      options: optStmt.all(p.id).map(o => ({
        id: o.id,
        text: o.text,
        votes: o.votes
      }))
    }));
  };

  const verifyHost = (roomCode, hostKey) => {
    const cleanCode = String(roomCode || '').trim().toLowerCase();
    const row = db.prepare('SELECT host_key FROM rooms WHERE code = ?').get(cleanCode);
    if (!row) {
      return { ok: false, error: `Room #${cleanCode} was not found.` };
    }
    const normalizedKey = String(hostKey || '').trim().toUpperCase();
    if (!normalizedKey || row.host_key !== normalizedKey) {
      return { ok: false, error: 'Host authorization required for this action.' };
    }
    return { ok: true };
  };

  return {
    listRooms(getActiveCount = () => 0) {
      const rows = db
        .prepare('SELECT code, name, description, host, is_qa_open, created_at, category FROM rooms ORDER BY created_at DESC')
        .all();
      return rows.map(row => mapRoom(row, getActiveCount(row.code)));
    },

    getRoom(roomCode, activeCount = 0) {
      const cleanCode = String(roomCode || '').trim().toLowerCase();
      const row = db
        .prepare('SELECT code, name, description, host, is_qa_open, created_at, category FROM rooms WHERE code = ?')
        .get(cleanCode);
      return row ? mapRoom(row, activeCount) : null;
    },

    createRoom(roomPayload) {
      const code = String(roomPayload?.code || '').trim().toLowerCase();
      if (!code) {
        return { error: 'Room code is required.' };
      }
      if (!/^[a-z0-9-]+$/.test(code)) {
        return { error: 'Room code can only contain letters, numbers, and hyphens.' };
      }

      const existing = db.prepare('SELECT code FROM rooms WHERE code = ?').get(code);
      if (existing) {
        return { error: `Room #${code} already exists.` };
      }

      const customHostKey = String(roomPayload?.hostKey || '').trim().toUpperCase();
      if (customHostKey && customHostKey.length < 3) {
        return { error: 'Host passcode must be at least 3 characters if provided.' };
      }
      const hostKey = customHostKey || crypto.randomBytes(3).toString('hex').toUpperCase();
      const allowedCategories = new Set(['Tech', 'Product', 'Community', 'General']);
      const category = allowedCategories.has(roomPayload?.category) ? roomPayload.category : 'General';

      const roomRow = {
        code,
        name: String(roomPayload?.name || code).trim() || code,
        description: String(roomPayload?.description || 'Live Q&A space').trim(),
        host: String(roomPayload?.host || 'Host').trim() || 'Host',
        host_key: hostKey,
        is_qa_open: roomPayload?.isQaOpen === false ? 0 : 1,
        created_at: typeof roomPayload?.createdAt === 'number' ? roomPayload.createdAt : Date.now(),
        category
      };

      db.prepare(`
        INSERT INTO rooms (code, name, description, host, host_key, is_qa_open, created_at, category)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        roomRow.code,
        roomRow.name,
        roomRow.description,
        roomRow.host,
        roomRow.host_key,
        roomRow.is_qa_open,
        roomRow.created_at,
        roomRow.category
      );

      return { room: mapRoom(roomRow, 1), hostKey };
    },

    verifyHost(roomCode, hostKey) {
      return verifyHost(roomCode, hostKey);
    },

    getRoomState(roomCode, activeCount = 0) {
      const cleanCode = String(roomCode || '').trim().toLowerCase();
      const room = this.getRoom(cleanCode, activeCount);
      if (!room) return null;

      const questionRows = db
        .prepare('SELECT id, room_code, author, content, category, upvotes, created_at, is_answered, is_pinned FROM questions WHERE room_code = ? ORDER BY created_at DESC')
        .all(cleanCode);

      return {
        room,
        questions: questionRows.map(mapQuestion),
        polls: getRoomPolls(cleanCode)
      };
    },

    addQuestion(payload) {
      const roomCode = String(payload?.roomCode || '').trim().toLowerCase();
      const room = this.getRoom(roomCode);
      if (!room) {
        return { error: `Room #${roomCode} does not exist.` };
      }
      if (!room.isQaOpen) {
        return { error: 'Q&A submissions are currently paused by the host.' };
      }

      const content = String(payload?.content || '').trim();
      if (!content) {
        return { error: 'Question content cannot be empty.' };
      }

      const id = String(payload?.id || `q-${Date.now().toString(36)}-${crypto.randomBytes(2).toString('hex')}`);
      const existing = db
        .prepare('SELECT id, room_code, author, content, category, upvotes, created_at, is_answered, is_pinned FROM questions WHERE id = ?')
        .get(id);

      if (existing) {
        return { question: mapQuestion(existing) };
      }

      const allowedCategories = new Set(['General', 'Product', 'Engineering', 'Design']);
      const category = allowedCategories.has(payload?.category) ? payload.category : 'General';
      const row = {
        id,
        room_code: roomCode,
        author: String(payload?.author || 'Anonymous').trim() || 'Anonymous',
        content,
        category,
        upvotes: typeof payload?.upvotes === 'number' && payload.upvotes >= 0 ? payload.upvotes : 1,
        created_at: typeof payload?.createdAt === 'number' ? payload.createdAt : Date.now(),
        is_answered: 0,
        is_pinned: 0
      };

      db.prepare(`
        INSERT INTO questions (id, room_code, author, content, category, upvotes, created_at, is_answered, is_pinned)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        row.id,
        row.room_code,
        row.author,
        row.content,
        row.category,
        row.upvotes,
        row.created_at,
        row.is_answered,
        row.is_pinned
      );

      return { question: mapQuestion(row) };
    },

    upvoteQuestion({ roomCode, questionId, newCount }) {
      const cleanCode = String(roomCode || '').trim().toLowerCase();
      const existing = db
        .prepare('SELECT id, upvotes FROM questions WHERE id = ? AND room_code = ?')
        .get(questionId, cleanCode);
      if (!existing) return null;

      const count = typeof newCount === 'number' && newCount >= 0 ? newCount : existing.upvotes + 1;
      db.prepare('UPDATE questions SET upvotes = ? WHERE id = ? AND room_code = ?').run(count, questionId, cleanCode);
      return { id: existing.id, upvotes: count };
    },

    markAnswered({ roomCode, questionId, isAnswered, hostKey }) {
      const auth = verifyHost(roomCode, hostKey);
      if (!auth.ok) return { error: auth.error };

      const cleanCode = String(roomCode || '').trim().toLowerCase();
      const flag = isAnswered ? 1 : 0;
      const result = db
        .prepare('UPDATE questions SET is_answered = ? WHERE id = ? AND room_code = ?')
        .run(flag, questionId, cleanCode);

      if (result.changes === 0) return { error: 'Question not found.' };
      return { id: questionId, isAnswered: Boolean(flag) };
    },

    pinQuestion({ roomCode, questionId, isPinned, hostKey }) {
      const auth = verifyHost(roomCode, hostKey);
      if (!auth.ok) return { error: auth.error };

      const cleanCode = String(roomCode || '').trim().toLowerCase();
      const flag = isPinned ? 1 : 0;
      const result = db
        .prepare('UPDATE questions SET is_pinned = ? WHERE id = ? AND room_code = ?')
        .run(flag, questionId, cleanCode);

      if (result.changes === 0) return { error: 'Question not found.' };
      return { id: questionId, isPinned: Boolean(flag) };
    },

    deleteQuestion({ roomCode, questionId, hostKey }) {
      const auth = verifyHost(roomCode, hostKey);
      if (!auth.ok) return { error: auth.error };

      const cleanCode = String(roomCode || '').trim().toLowerCase();
      const result = db
        .prepare('DELETE FROM questions WHERE id = ? AND room_code = ?')
        .run(questionId, cleanCode);

      return { deleted: result.changes > 0 };
    },

    toggleQa({ roomCode, isOpen, hostKey }) {
      const auth = verifyHost(roomCode, hostKey);
      if (!auth.ok) return { error: auth.error };

      const cleanCode = String(roomCode || '').trim().toLowerCase();
      const flag = isOpen ? 1 : 0;
      db.prepare('UPDATE rooms SET is_qa_open = ? WHERE code = ?').run(flag, cleanCode);
      return { room: this.getRoom(cleanCode) };
    },

    endRoom({ roomCode, hostKey }) {
      const auth = verifyHost(roomCode, hostKey);
      if (!auth.ok) return { error: auth.error };

      const cleanCode = String(roomCode || '').trim().toLowerCase();
      const result = db.prepare('DELETE FROM rooms WHERE code = ?').run(cleanCode);
      return { ended: result.changes > 0, roomCode: cleanCode };
    },

    createPoll({ roomCode, question, options, hostKey }) {
      const auth = verifyHost(roomCode, hostKey);
      if (!auth.ok) return { error: auth.error };

      const cleanCode = String(roomCode || '').trim().toLowerCase();
      const cleanQuestion = String(question || '').trim();
      const cleanOptions = Array.isArray(options)
        ? options.map(o => String(o || '').trim()).filter(Boolean)
        : [];

      if (!cleanQuestion) {
        return { error: 'Poll question is required.' };
      }
      if (cleanOptions.length < 2) {
        return { error: 'Provide at least two poll options.' };
      }

      const pollId = `poll-${Date.now().toString(36)}-${crypto.randomBytes(2).toString('hex')}`;
      const createdAt = Date.now();

      db.exec('BEGIN;');
      try {
        // Deactivate any previously active poll in this room so the new one is featured
        db.prepare('UPDATE polls SET is_active = 0 WHERE room_code = ?').run(cleanCode);
        db.prepare(`
          INSERT INTO polls (id, room_code, question, total_votes, is_active, created_at)
          VALUES (?, ?, ?, 0, 1, ?)
        `).run(pollId, cleanCode, cleanQuestion, createdAt);

        const optStmt = db.prepare(`
          INSERT INTO poll_options (id, poll_id, text, votes, sort_order)
          VALUES (?, ?, ?, 0, ?)
        `);

        const mappedOptions = cleanOptions.map((text, idx) => {
          const optId = `opt-${pollId}-${idx + 1}`;
          optStmt.run(optId, pollId, text, idx);
          return { id: optId, text, votes: 0 };
        });

        db.exec('COMMIT;');
        return {
          poll: {
            id: pollId,
            roomCode: cleanCode,
            question: cleanQuestion,
            totalVotes: 0,
            isActive: true,
            options: mappedOptions
          }
        };
      } catch (err) {
        db.exec('ROLLBACK;');
        return { error: err?.message || 'Failed to create poll.' };
      }
    },

    votePoll({ roomCode, optionId }) {
      const cleanCode = String(roomCode || '').trim().toLowerCase();
      const row = db.prepare(`
        SELECT po.id AS option_id, po.poll_id AS poll_id
        FROM poll_options po
        JOIN polls p ON p.id = po.poll_id
        WHERE po.id = ? AND p.room_code = ? AND p.is_active = 1
      `).get(optionId, cleanCode);

      if (!row) return null;

      db.exec('BEGIN;');
      try {
        db.prepare('UPDATE poll_options SET votes = votes + 1 WHERE id = ?').run(row.option_id);
        db.prepare('UPDATE polls SET total_votes = total_votes + 1 WHERE id = ?').run(row.poll_id);
        db.exec('COMMIT;');
        return { pollId: row.poll_id, optionId: row.option_id };
      } catch {
        db.exec('ROLLBACK;');
        return null;
      }
    },

    close() {
      db.close();
    }
  };
}
