const { app, BrowserWindow, systemPreferences } = require('electron');
const { autoUpdater } = require('electron-updater');
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const { v4: uuidv4 } = require('uuid');
const cors = require('cors');
const multer = require('multer');
const { UserDB, ChannelDB, MessageDB, FriendDB, ensureDB } = require('./database');
const { generateToken } = require('./auth');
const { generateCode, sendEmailVerification, sendPhoneVerification } = require('./verification');

let mainWindow = null;
let server = null;
let io = null;
let serverApp = null;

// Create Express app and server
function createServer() {
  serverApp = express();
  server = http.createServer(serverApp);
  io = new Server(server, {
    cors: {
      origin: "*",
      methods: ["GET", "POST"]
    }
  });

  serverApp.use(cors());
  serverApp.use(express.json());
  serverApp.use(express.static(path.join(__dirname, 'public')));

  // Setup multer for file uploads
  const uploadsDir = path.join(__dirname, 'uploads');
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }
  
  const storage = multer.diskStorage({
    destination: (req, file, cb) => {
      cb(null, uploadsDir);
    },
    filename: (req, file, cb) => {
      cb(null, `${Date.now()}-${file.originalname}`);
    }
  });
  const upload = multer({ storage });

  // Store active calls and connected users
  const activeCalls = new Map();
  const connectedUsers = new Map();

  // API Routes
  serverApp.post('/api/register', async (req, res) => {
    try {
      const { username, email, phone, password } = req.body;

      if (!username || !password) {
        return res.status(400).json({ error: 'Username and password are required' });
      }

      if (UserDB.findByUsername(username)) {
        return res.status(400).json({ error: 'Username already exists' });
      }

      if (email && UserDB.findByEmail(email)) {
        return res.status(400).json({ error: 'Email already registered' });
      }

      if (phone && UserDB.findByPhone(phone)) {
        return res.status(400).json({ error: 'Phone number already registered' });
      }

      const userId = uuidv4();
      const result = UserDB.create({
        id: userId,
        username,
        email: email || null,
        phone: phone || null,
        password
      });

      if (!result.success) {
        return res.status(400).json({ error: result.error });
      }

      let emailCode = null;
      let phoneCode = null;

      if (email) {
        emailCode = generateCode();
        UserDB.setEmailVerificationCode(userId, emailCode);
        await sendEmailVerification(email, emailCode);
      }

      if (phone) {
        phoneCode = generateCode();
        UserDB.setPhoneVerificationCode(userId, phoneCode);
        await sendPhoneVerification(phone, phoneCode);
      }

      const token = generateToken({
        id: userId,
        username,
        emailVerified: 0,
        phoneVerified: 0
      });

      res.json({
        success: true,
        token,
        userId,
        emailCode: emailCode || null,
        phoneCode: phoneCode || null
      });
    } catch (error) {
      console.error('Registration error:', error);
      res.status(500).json({ error: 'Server error' });
    }
  });

  serverApp.post('/api/login', (req, res) => {
    try {
      const { username, password } = req.body;

      if (!username || !password) {
        return res.status(400).json({ error: 'Username and password are required' });
      }

      const user = UserDB.verifyPassword(username, password);
      if (!user) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }

      const token = generateToken(user);
      const { password: _, ...userWithoutPassword } = user;
      res.json({ success: true, token, user: userWithoutPassword });
    } catch (error) {
      console.error('Login error:', error);
      res.status(500).json({ error: 'Server error' });
    }
  });

  serverApp.post('/api/verify-email', async (req, res) => {
    try {
      const { userId, code } = req.body;
      const verified = UserDB.verifyEmail(userId, code);
      if (verified) {
        res.json({ success: true });
      } else {
        res.status(400).json({ error: 'Invalid verification code' });
      }
    } catch (error) {
      res.status(500).json({ error: 'Server error' });
    }
  });

  serverApp.post('/api/verify-phone', async (req, res) => {
    try {
      const { userId, code } = req.body;
      const verified = UserDB.verifyPhone(userId, code);
      if (verified) {
        res.json({ success: true });
      } else {
        res.status(400).json({ error: 'Invalid verification code' });
      }
    } catch (error) {
      res.status(500).json({ error: 'Server error' });
    }
  });

  serverApp.post('/api/resend-email-code', async (req, res) => {
    try {
      const { userId } = req.body;
      const user = UserDB.findById(userId);
      if (!user || !user.email) {
        return res.status(400).json({ error: 'User not found or no email' });
      }

      const code = generateCode();
      UserDB.setEmailVerificationCode(userId, code);
      const result = await sendEmailVerification(user.email, code);
      res.json({ success: true, code: result.code || null });
    } catch (error) {
      res.status(500).json({ error: 'Server error' });
    }
  });

  serverApp.post('/api/resend-phone-code', async (req, res) => {
    try {
      const { userId } = req.body;
      const user = UserDB.findById(userId);
      if (!user || !user.phone) {
        return res.status(400).json({ error: 'User not found or no phone' });
      }

      const code = generateCode();
      UserDB.setPhoneVerificationCode(userId, code);
      const result = await sendPhoneVerification(user.phone, code);
      res.json({ success: true, code: result.code || null });
    } catch (error) {
      res.status(500).json({ error: 'Server error' });
    }
  });

  serverApp.get('/api/channels', (req, res) => {
    try {
      const channels = ChannelDB.getAll();
      res.json({ success: true, channels });
    } catch (error) {
      res.status(500).json({ error: 'Server error' });
    }
  });

  serverApp.post('/api/channels', (req, res) => {
    try {
      const { name, description, userId } = req.body;

      if (!name || !userId) {
        return res.status(400).json({ error: 'Channel name and user ID are required' });
      }

      if (ChannelDB.findByName(name)) {
        return res.status(400).json({ error: 'Channel name already exists' });
      }

      const channelId = uuidv4();
      const result = ChannelDB.create({
        id: channelId,
        name,
        description: description || null,
        createdBy: userId
      });

      if (!result.success) {
        return res.status(400).json({ error: result.error });
      }

      const channel = ChannelDB.findById(channelId);
      io.emit('channel-created', channel);
      res.json({ success: true, channel });
    } catch (error) {
      res.status(500).json({ error: 'Server error' });
    }
  });

  // Update channel
  serverApp.put('/api/channels/:id', (req, res) => {
    try {
      const { id } = req.params;
      const { name, description, avatar } = req.body;
      const channel = ChannelDB.findById(id);
      
      if (!channel) {
        return res.status(404).json({ error: 'Channel not found' });
      }

      const result = ChannelDB.update(id, { name, description, avatar });
      if (!result.success) {
        return res.status(400).json({ error: result.error });
      }

      const updated = ChannelDB.findById(id);
      io.emit('channel-updated', updated);
      res.json({ success: true, channel: updated });
    } catch (error) {
      res.status(500).json({ error: 'Server error' });
    }
  });

  // Upload channel avatar
  serverApp.post('/api/channels/:id/avatar', upload.single('avatar'), (req, res) => {
    try {
      const { id } = req.params;
      if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded' });
      }

      const avatarUrl = `/uploads/${req.file.filename}`;
      const result = ChannelDB.update(id, { avatar: avatarUrl });
      
      if (!result.success) {
        return res.status(400).json({ error: result.error });
      }

      const updated = ChannelDB.findById(id);
      io.emit('channel-updated', updated);
      res.json({ success: true, channel: updated, avatarUrl });
    } catch (error) {
      res.status(500).json({ error: 'Server error' });
    }
  });

  // Friend system APIs
  serverApp.post('/api/friends/request', (req, res) => {
    try {
      const { fromUserId, toUserId } = req.body;
      if (!fromUserId || !toUserId) {
        return res.status(400).json({ error: 'User IDs required' });
      }

      const result = FriendDB.sendRequest(fromUserId, toUserId);
      if (result.success) {
        io.to(`user-${toUserId}`).emit('friend-request', { fromUserId, toUserId });
        res.json({ success: true });
      } else {
        res.status(400).json({ error: result.error });
      }
    } catch (error) {
      res.status(500).json({ error: 'Server error' });
    }
  });

  serverApp.post('/api/friends/accept', (req, res) => {
    try {
      const { requestId, userId } = req.body;
      const result = FriendDB.acceptRequest(requestId, userId);
      if (result.success) {
        io.emit('friend-added', { userId });
        res.json({ success: true });
      } else {
        res.status(400).json({ error: result.error });
      }
    } catch (error) {
      res.status(500).json({ error: 'Server error' });
    }
  });

  serverApp.post('/api/friends/reject', (req, res) => {
    try {
      const { requestId } = req.body;
      const result = FriendDB.rejectRequest(requestId);
      res.json({ success: result.success });
    } catch (error) {
      res.status(500).json({ error: 'Server error' });
    }
  });

  serverApp.get('/api/friends/:userId', (req, res) => {
    try {
      const { userId } = req.params;
      const friends = FriendDB.getFriends(userId);
      res.json({ success: true, friends });
    } catch (error) {
      res.status(500).json({ error: 'Server error' });
    }
  });

  serverApp.get('/api/friends/requests/:userId', (req, res) => {
    try {
      const { userId } = req.params;
      const requests = FriendDB.getPendingRequests(userId);
      res.json({ success: true, requests });
    } catch (error) {
      res.status(500).json({ error: 'Server error' });
    }
  });

  serverApp.delete('/api/friends/:userId/:friendId', (req, res) => {
    try {
      const { userId, friendId } = req.params;
      const result = FriendDB.removeFriend(userId, friendId);
      res.json({ success: result.success });
    } catch (error) {
      res.status(500).json({ error: 'Server error' });
    }
  });

  serverApp.get('/api/users/search', (req, res) => {
    try {
      const { q, excludeUserId } = req.query;
      if (!q) {
        return res.status(400).json({ error: 'Search query required' });
      }
      const users = FriendDB.searchUsers(q, excludeUserId);
      res.json({ success: true, users });
    } catch (error) {
      res.status(500).json({ error: 'Server error' });
    }
  });

  // Serve uploaded files
  serverApp.use('/uploads', express.static(uploadsDir));

  serverApp.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
  });

  // Socket.io connection handling
  io.on('connection', (socket) => {
    const token = socket.handshake.auth?.token;
    let user = null;
    
    if (token) {
      try {
        const { verifyToken } = require('./auth');
        const decoded = verifyToken(token);
        if (decoded) {
          user = UserDB.findById(decoded.id);
        }
      } catch (error) {
        console.error('Auth error:', error);
      }
    }
    
    if (!user) {
      socket.disconnect();
      return;
    }
    
    console.log('User connected:', user.username, socket.id);

    const userInfo = {
      userId: user.id,
      username: user.username,
      socket: socket,
      currentChannel: 'general'
    };
    
    socket.user = user;
    connectedUsers.set(socket.id, userInfo);

    socket.join('general');

    // Load messages for general channel
    const generalChannel = ChannelDB.findByName('general');
    if (generalChannel) {
      const messages = MessageDB.getByChannel(generalChannel.id);
      io.to(socket.id).emit('messages', messages.map(msg => ({
        id: msg.id,
        username: msg.username,
        text: msg.text,
        channel: generalChannel.name,
        timestamp: msg.timestamp
      })));
    }

    // Send user list and channels
    io.emit('user-list', Array.from(connectedUsers.values()).map(u => ({
      id: u.userId,
      username: u.username
    })));
    
    io.to(socket.id).emit('channels', ChannelDB.getAll());

    // Handle channel switch
    socket.on('join-channel', (channelName) => {
      const userInfo = connectedUsers.get(socket.id);
      if (!userInfo) return;

      socket.leave(userInfo.currentChannel);
      socket.join(channelName);
      userInfo.currentChannel = channelName;

      const channel = ChannelDB.findByName(channelName);
      if (channel) {
        const messages = MessageDB.getByChannel(channel.id);
        io.to(socket.id).emit('messages', messages.map(msg => ({
          id: msg.id,
          username: msg.username,
          text: msg.text,
          channel: channelName,
          timestamp: msg.timestamp
        })));
      }
    });

    // Handle new message
    socket.on('message', (data) => {
      const userInfo = connectedUsers.get(socket.id);
      if (!userInfo) return;

      const channel = ChannelDB.findByName(userInfo.currentChannel);
      if (!channel) return;

      const messageId = uuidv4();
      const message = {
        id: messageId,
        username: userInfo.username,
        text: data.text,
        channel: userInfo.currentChannel,
        timestamp: new Date().toISOString(),
        userId: userInfo.userId
      };

      MessageDB.create({
        id: messageId,
        userId: userInfo.userId,
        channelId: channel.id,
        text: data.text
      });

      io.to(userInfo.currentChannel).emit('message', message);
    });

    // Handle typing indicator
    socket.on('typing', (data) => {
      const userInfo = connectedUsers.get(socket.id);
      if (userInfo) {
        socket.to(userInfo.currentChannel).emit('typing', {
          username: userInfo.username,
          isTyping: data.isTyping
        });
      }
    });

    // Handle call creation
    socket.on('create-call', (data) => {
      const userInfo = connectedUsers.get(socket.id);
      if (!userInfo) return;

      const callId = uuidv4();
      activeCalls.set(callId, {
        id: callId,
        type: data.type || 'voice',
        creator: userInfo.userId,
        participants: [userInfo.userId],
        channel: userInfo.currentChannel
      });

      socket.join(`call-${callId}`);
      io.to(socket.id).emit('call-created', { callId, type: data.type });
      io.to(userInfo.currentChannel).emit('call-invitation', {
        callId,
        type: data.type,
        creator: userInfo.username,
        channel: userInfo.currentChannel
      });
    });

    // Handle call join
    socket.on('join-call', (data) => {
      const { callId } = data;
      const call = activeCalls.get(callId);
      if (!call) return;

      const userInfo = connectedUsers.get(socket.id);
      if (!userInfo) return;

      if (!call.participants.includes(userInfo.userId)) {
        call.participants.push(userInfo.userId);
      }

      socket.join(`call-${callId}`);
      
      socket.to(`call-${callId}`).emit('user-joined-call', {
        userId: userInfo.userId,
        username: userInfo.username
      });

      const participants = call.participants.map(userId => {
        const user = Array.from(connectedUsers.values()).find(u => u.userId === userId);
        return user ? { userId, username: user.username } : null;
      }).filter(Boolean);

      io.to(socket.id).emit('call-participants', participants);
    });

    // Handle WebRTC signaling
    socket.on('call-signal', (data) => {
      socket.to(`call-${data.callId}`).emit('call-signal', {
        signal: data.signal,
        from: connectedUsers.get(socket.id)?.userId
      });
    });

    // Handle call leave
    socket.on('leave-call', (data) => {
      const { callId } = data;
      const call = activeCalls.get(callId);
      const userInfo = connectedUsers.get(socket.id);
      
      if (call && userInfo) {
        call.participants = call.participants.filter(id => id !== userInfo.userId);
        if (call.participants.length === 0) {
          activeCalls.delete(callId);
        }
      }

      socket.leave(`call-${callId}`);
      socket.to(`call-${callId}`).emit('user-left-call', {
        userId: userInfo?.userId,
        username: userInfo?.username
      });
    });

    // Handle disconnect
    socket.on('disconnect', () => {
      const userInfo = connectedUsers.get(socket.id);
      if (userInfo) {
        connectedUsers.delete(socket.id);
        io.emit('user-list', Array.from(connectedUsers.values()).map(u => ({
          id: u.userId,
          username: u.username
        })));
        console.log('User disconnected:', userInfo.username);
      }
    });
  });

  // Start server on a random port
  const PORT = 0; // 0 means random port
  server.listen(PORT, () => {
    const actualPort = server.address().port;
    console.log(`Server running on port ${actualPort}`);
    // Store port for the renderer process
    process.env.SERVER_PORT = actualPort;
    
    // Update window URL when server is ready
    if (mainWindow) {
      mainWindow.loadURL(`http://localhost:${actualPort}`);
    }
  });
}

// Create Electron window
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'electron-preload.js')
    },
    titleBarStyle: 'default',
    show: false
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // Load URL - server should be ready by now
  const port = process.env.SERVER_PORT || 32145;
  mainWindow.loadURL(`http://localhost:${port}`);
}

// Initialize database and start server
let serverStarted = false;

app.whenReady().then(async () => {
  // Request media permissions
  await requestMediaPermissions();
  
  ensureDB().then(() => {
    createServer();
    serverStarted = true;
    createWindow();
  }).catch(err => {
    console.error('Failed to initialize database:', err);
    app.quit();
  });
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0 && serverStarted) {
    createWindow();
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    if (server) {
      server.close();
    }
    app.quit();
  }
});

