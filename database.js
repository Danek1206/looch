const initSqlJs = require('sql.js');
const fs = require('fs');
const bcrypt = require('bcrypt');
const path = require('path');

let db = null;
let SQL = null;
const dbPath = path.join(__dirname, 'chatapp.db');

// Initialize database synchronously (wait for it)
let dbInitialized = false;
let initPromise = null;

async function initDB() {
  if (dbInitialized) return;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    SQL = await initSqlJs();
    
    // Load existing database or create new one
    let filebuffer;
    if (fs.existsSync(dbPath)) {
      filebuffer = fs.readFileSync(dbPath);
      db = new SQL.Database(filebuffer);
    } else {
      db = new SQL.Database();
      // Initialize tables
      db.run(`
        CREATE TABLE IF NOT EXISTS users (
          id TEXT PRIMARY KEY,
          username TEXT UNIQUE NOT NULL,
          email TEXT UNIQUE,
          phone TEXT UNIQUE,
          password TEXT NOT NULL,
          emailVerified INTEGER DEFAULT 0,
          phoneVerified INTEGER DEFAULT 0,
          emailVerificationCode TEXT,
          phoneVerificationCode TEXT,
          createdAt TEXT DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS channels (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          description TEXT,
          avatar TEXT,
          createdBy TEXT NOT NULL,
          createdAt TEXT DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS messages (
          id TEXT PRIMARY KEY,
          userId TEXT NOT NULL,
          channelId TEXT NOT NULL,
          text TEXT NOT NULL,
          timestamp TEXT DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS friends (
          id TEXT PRIMARY KEY,
          userId TEXT NOT NULL,
          friendId TEXT NOT NULL,
          status TEXT DEFAULT 'accepted',
          createdAt TEXT DEFAULT (datetime('now')),
          UNIQUE(userId, friendId),
          FOREIGN KEY (userId) REFERENCES users(id),
          FOREIGN KEY (friendId) REFERENCES users(id)
        );

        CREATE TABLE IF NOT EXISTS friend_requests (
          id TEXT PRIMARY KEY,
          fromUserId TEXT NOT NULL,
          toUserId TEXT NOT NULL,
          status TEXT DEFAULT 'pending',
          createdAt TEXT DEFAULT (datetime('now')),
          UNIQUE(fromUserId, toUserId),
          FOREIGN KEY (fromUserId) REFERENCES users(id),
          FOREIGN KEY (toUserId) REFERENCES users(id)
        );
      `);
      saveDB();
    }

    // Default channels
    const defaultChannels = ['general', 'random', 'gaming'];
    defaultChannels.forEach(name => {
      const stmt = db.prepare('SELECT id FROM channels WHERE name = ?');
      stmt.bind([name]);
      if (!stmt.step()) {
        const channelId = `channel_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        const insertStmt = db.prepare('INSERT INTO channels (id, name, description, createdBy) VALUES (?, ?, ?, ?)');
        insertStmt.bind([channelId, name, `Default ${name} channel`, 'system']);
        insertStmt.step();
        insertStmt.free();
      }
      stmt.free();
    });
    saveDB();

    dbInitialized = true;
  })();

  return initPromise;
}

// Save database to file
function saveDB() {
  if (db) {
    try {
      const data = db.export();
      const buffer = Buffer.from(data);
      fs.writeFileSync(dbPath, buffer);
    } catch (error) {
      console.error('Error saving database:', error);
    }
  }
}

// Ensure DB is initialized before operations
async function ensureDB() {
  if (!dbInitialized) {
    await initDB();
  }
}

// Helper function to prepare and run queries
function prepareAndRun(sql, params = []) {
  if (!db) {
    throw new Error('Database not initialized');
  }
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const result = [];
  while (stmt.step()) {
    const row = stmt.getAsObject();
    result.push(row);
  }
  stmt.free();
  if (result.length === 0) return null;
  if (result.length === 1) return result[0];
  return result;
}

// Helper function for insert/update
function prepareAndExecute(sql, params = []) {
  if (!db) {
    throw new Error('Database not initialized');
  }
  const stmt = db.prepare(sql);
  stmt.bind(params);
  stmt.step();
  stmt.free();
  saveDB();
  return true;
}

// User operations
const UserDB = {
  create: (userData) => {
    const { id, username, email, phone, password } = userData;
    const hashedPassword = bcrypt.hashSync(password, 10);
    try {
      prepareAndExecute(`
        INSERT INTO users (id, username, email, phone, password)
        VALUES (?, ?, ?, ?, ?)
      `, [id, username, email || null, phone || null, hashedPassword]);
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  },

  findByUsername: (username) => {
    return prepareAndRun('SELECT * FROM users WHERE username = ?', [username]);
  },

  findByEmail: (email) => {
    return prepareAndRun('SELECT * FROM users WHERE email = ?', [email]);
  },

  findByPhone: (phone) => {
    return prepareAndRun('SELECT * FROM users WHERE phone = ?', [phone]);
  },

  findById: (id) => {
    return prepareAndRun('SELECT id, username, email, phone, emailVerified, phoneVerified FROM users WHERE id = ?', [id]);
  },

  verifyPassword: (username, password) => {
    const user = UserDB.findByUsername(username);
    if (!user) return null;
    if (bcrypt.compareSync(password, user.password)) {
      const { password: _, ...userWithoutPassword } = user;
      return userWithoutPassword;
    }
    return null;
  },

  setEmailVerificationCode: (userId, code) => {
    prepareAndExecute('UPDATE users SET emailVerificationCode = ? WHERE id = ?', [code, userId]);
  },

  verifyEmail: (userId, code) => {
    const user = prepareAndRun('SELECT emailVerificationCode FROM users WHERE id = ?', [userId]);
    if (user && user.emailVerificationCode === code) {
      prepareAndExecute('UPDATE users SET emailVerified = 1, emailVerificationCode = NULL WHERE id = ?', [userId]);
      return true;
    }
    return false;
  },

  setPhoneVerificationCode: (userId, code) => {
    prepareAndExecute('UPDATE users SET phoneVerificationCode = ? WHERE id = ?', [code, userId]);
  },

  verifyPhone: (userId, code) => {
    const user = prepareAndRun('SELECT phoneVerificationCode FROM users WHERE id = ?', [userId]);
    if (user && user.phoneVerificationCode === code) {
      prepareAndExecute('UPDATE users SET phoneVerified = 1, phoneVerificationCode = NULL WHERE id = ?', [userId]);
      return true;
    }
    return false;
  }
};

// Channel operations
const ChannelDB = {
  create: (channelData) => {
    const { id, name, description, createdBy } = channelData;
    try {
      prepareAndExecute(`
        INSERT INTO channels (id, name, description, createdBy)
        VALUES (?, ?, ?, ?)
      `, [id, name, description || null, createdBy]);
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  },

  getAll: () => {
    const result = prepareAndRun(`
      SELECT c.*, u.username as creatorName
      FROM channels c
      LEFT JOIN users u ON c.createdBy = u.id
      ORDER BY c.createdAt
    `);
    return result ? (Array.isArray(result) ? result : [result]) : [];
  },

  findById: (id) => {
    return prepareAndRun('SELECT * FROM channels WHERE id = ?', [id]);
  },

  findByName: (name) => {
    return prepareAndRun('SELECT * FROM channels WHERE name = ?', [name]);
  },

  update: (channelId, updates) => {
    const { name, description, avatar } = updates;
    const updatesList = [];
    const params = [];
    
    if (name !== undefined) {
      updatesList.push('name = ?');
      params.push(name);
    }
    if (description !== undefined) {
      updatesList.push('description = ?');
      params.push(description);
    }
    if (avatar !== undefined) {
      updatesList.push('avatar = ?');
      params.push(avatar);
    }
    
    if (updatesList.length === 0) return { success: false, error: 'No updates provided' };
    
    params.push(channelId);
    try {
      prepareAndExecute(`UPDATE channels SET ${updatesList.join(', ')} WHERE id = ?`, params);
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }
};

// Friend operations
const FriendDB = {
  sendRequest: (fromUserId, toUserId) => {
    try {
      // Check if request already exists
      const existing = prepareAndRun(
        'SELECT * FROM friend_requests WHERE fromUserId = ? AND toUserId = ?',
        [fromUserId, toUserId]
      );
      if (existing) {
        return { success: false, error: 'Request already sent' };
      }

      const requestId = require('uuid').v4();
      prepareAndExecute(
        'INSERT INTO friend_requests (id, fromUserId, toUserId, status) VALUES (?, ?, ?, ?)',
        [requestId, fromUserId, toUserId, 'pending']
      );
      return { success: true, requestId };
    } catch (error) {
      return { success: false, error: error.message };
    }
  },

  acceptRequest: (requestId, userId) => {
    try {
      const request = prepareAndRun('SELECT * FROM friend_requests WHERE id = ?', [requestId]);
      if (!request || request.toUserId !== userId) {
        return { success: false, error: 'Invalid request' };
      }

      prepareAndExecute(
        'UPDATE friend_requests SET status = ? WHERE id = ?',
        ['accepted', requestId]
      );

      // Add to friends table (bidirectional)
      const friendId1 = require('uuid').v4();
      const friendId2 = require('uuid').v4();
      prepareAndExecute(
        'INSERT INTO friends (id, userId, friendId) VALUES (?, ?, ?)',
        [friendId1, request.fromUserId, request.toUserId]
      );
      prepareAndExecute(
        'INSERT INTO friends (id, userId, friendId) VALUES (?, ?, ?)',
        [friendId2, request.toUserId, request.fromUserId]
      );

      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  },

  rejectRequest: (requestId) => {
    try {
      prepareAndExecute('DELETE FROM friend_requests WHERE id = ?', [requestId]);
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  },

  getFriends: (userId) => {
    const result = prepareAndRun(`
      SELECT f.friendId, u.username, u.id as userId
      FROM friends f
      JOIN users u ON f.friendId = u.id
      WHERE f.userId = ? AND f.status = 'accepted'
      ORDER BY u.username
    `, [userId]);
    return result ? (Array.isArray(result) ? result : [result]) : [];
  },

  getPendingRequests: (userId) => {
    const result = prepareAndRun(`
      SELECT fr.*, u.username as fromUsername
      FROM friend_requests fr
      JOIN users u ON fr.fromUserId = u.id
      WHERE fr.toUserId = ? AND fr.status = 'pending'
      ORDER BY fr.createdAt DESC
    `, [userId]);
    return result ? (Array.isArray(result) ? result : [result]) : [];
  },

  removeFriend: (userId, friendId) => {
    try {
      prepareAndExecute(
        'DELETE FROM friends WHERE userId = ? AND friendId = ?',
        [userId, friendId]
      );
      prepareAndExecute(
        'DELETE FROM friends WHERE userId = ? AND friendId = ?',
        [friendId, userId]
      );
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  },

  searchUsers: (query, excludeUserId) => {
    const result = prepareAndRun(`
      SELECT id, username, email, phone
      FROM users
      WHERE (username LIKE ? OR email LIKE ?)
      AND id != ?
      LIMIT 20
    `, [`%${query}%`, `%${query}%`, excludeUserId || '']);
    return result ? (Array.isArray(result) ? result : [result]) : [];
  }
};

// Message operations
const MessageDB = {
  create: (messageData) => {
    const { id, userId, channelId, text } = messageData;
    prepareAndExecute(`
      INSERT INTO messages (id, userId, channelId, text)
      VALUES (?, ?, ?, ?)
    `, [id, userId, channelId, text]);
  },

  getByChannel: (channelId, limit = 100) => {
    const results = prepareAndRun(`
      SELECT m.*, u.username
      FROM messages m
      JOIN users u ON m.userId = u.id
      WHERE m.channelId = ?
      ORDER BY m.timestamp DESC
      LIMIT ?
    `, [channelId, limit]);
    const arr = results ? (Array.isArray(results) ? results : [results]) : [];
    return arr.reverse();
  }
};

// Initialize on module load
initDB().catch(err => {
  console.error('Database initialization error:', err);
});

module.exports = { UserDB, ChannelDB, MessageDB, FriendDB, ensureDB, db: { run: () => {}, prepare: () => ({}) } };
