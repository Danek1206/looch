const jwt = require('jsonwebtoken');
const { UserDB } = require('./database');

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';

const generateToken = (user) => {
  return jwt.sign(
    { 
      id: user.id, 
      username: user.username,
      emailVerified: user.emailVerified,
      phoneVerified: user.phoneVerified
    },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
};

const verifyToken = (token) => {
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch (error) {
    return null;
  }
};

const authenticateSocket = (socket, next) => {
  const token = socket.handshake.auth.token;
  if (!token) {
    return next(new Error('Authentication error'));
  }

  const decoded = verifyToken(token);
  if (!decoded) {
    return next(new Error('Authentication error'));
  }

  const user = UserDB.findById(decoded.id);
  if (!user) {
    return next(new Error('User not found'));
  }

  socket.user = user;
  next();
};

module.exports = { generateToken, verifyToken, authenticateSocket, JWT_SECRET };


