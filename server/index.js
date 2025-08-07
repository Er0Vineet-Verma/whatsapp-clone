import express from 'express';
import bodyParser from 'body-parser';
import cors from 'cors';
import dotenv from 'dotenv';
import helmet from 'helmet';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import http from 'http';
import { Server as SocketIOServer } from 'socket.io';

import Connection from './database/db.js';
import Routes from './routes/Routes.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 8000;
const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:3000';

// Security middlewares
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 mins
  max: 100,
  message: 'Too many requests from this IP, please try again later.',
});
app.use(limiter);

app.use(compression());

const corsOptions = {
  origin: CLIENT_URL,
  credentials: true,
  optionsSuccessStatus: 200,
};
app.use(cors(corsOptions));

app.use(bodyParser.json({ limit: '50mb', extended: true }));
app.use(bodyParser.urlencoded({ limit: '50mb', extended: true }));

const connectDB = async () => {
  try {
    const mongoURI =
      process.env.MONGODB_URI ||
      'mongodb+srv://whatsappclone:$OGJJkN3lzm2RLY3Z@cluster.mongodb.net/whatsappclone';

    await Connection(mongoURI);
    console.log('✅ MongoDB connected successfully');
  } catch (error) {
    console.error('❌ Database connection failed:', error.message);
    process.exit(1);
  }
};

app.use('/api', Routes);

app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'OK',
    message: 'WhatsApp Clone Server is running',
    timestamp: new Date().toISOString(),
  });
});

app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({
    message: 'Something went wrong!',
    error: process.env.NODE_ENV === 'development' ? err.message : {},
  });
});

app.use('*', (req, res) => {
  res.status(404).json({ message: 'Route not found' });
});

const httpServer = http.createServer(app);

const io = new SocketIOServer(httpServer, {
  cors: {
    origin: CLIENT_URL,
    methods: ['GET', 'POST'],
    credentials: true,
    allowedHeaders: ['Content-Type', 'Authorization'],
  },
  pingTimeout: 60000,
  pingInterval: 25000,
  transports: ['polling', 'websocket'],
  allowEIO3: true,
  connectTimeout: 45000,
  upgradeTimeout: 30000,
});

// In-memory presence & message status tracking
const activeUsers = new Map(); // key: user.sub, value: { sub, name, picture, socketIds:Set, lastSeen, isOnline, connectedAt }
const messageStatus = new Map();

const emitUserList = (() => {
  let timeout;
  return () => {
    clearTimeout(timeout);
    timeout = setTimeout(() => {
      const usersList = Array.from(activeUsers.values())
        .filter((user) => user.isOnline)
        .map(({ sub, name, picture, isOnline, lastSeen }) => ({
          sub,
          name,
          picture,
          isOnline,
          lastSeen,
        }));

      io.emit('getUsers', usersList);
      console.log(`👥 User list updated - Online users: ${usersList.length}`);
    }, 500);
  };
})();

function upsertUser(userData, socketId) {
  if (!userData || !userData.sub) {
    console.log('❌ Invalid user data received in upsertUser');
    return;
  }
  const existing = activeUsers.get(userData.sub);
  if (existing) {
    existing.socketIds.add(socketId);
    existing.isOnline = true;
    existing.lastSeen = new Date();
  } else {
    activeUsers.set(userData.sub, {
      sub: userData.sub,
      name: userData.name,
      picture: userData.picture || '',
      socketIds: new Set([socketId]),
      lastSeen: new Date(),
      isOnline: true,
      connectedAt: new Date(),
    });
  }
}

function removeSocketFromUser(socketId) {
  // Find the user who owns this socket
  for (const [userId, userData] of activeUsers.entries()) {
    if (userData.socketIds.has(socketId)) {
      userData.socketIds.delete(socketId);
      if (userData.socketIds.size === 0) {
        // User fully offline
        userData.isOnline = false;
        userData.lastSeen = new Date();
      }
      return userData; // return possibly updated userData
    }
  }
  return null;
}

function getUser(userId) {
  return activeUsers.get(userId);
}

io.on('connection', (socket) => {
  console.log(`✅ New connection established: ${socket.id}`);

  socket.on('addUser', (userData) => {
    try {
      if (userData && userData.sub && userData.name) {
        upsertUser(userData, socket.id);
        socket.join(userData.sub); // join the user room to support multi-device

        console.log(`👤 User added/updated: ${userData.name} (${userData.sub})`);
        emitUserList();

        socket.emit('userAdded', {
          success: true,
          userId: userData.sub,
          message: 'Successfully registered',
        });
      } else {
        console.log('❌ Invalid user data received in addUser:', userData);
        socket.emit('error', { message: 'Invalid user data' });
      }
    } catch (error) {
      console.error('❌ Error adding user:', error);
      socket.emit('error', { message: 'Failed to add user' });
    }
  });

  socket.on('sendMessage', async (messageData) => {
    try {
      console.log(`📨 Processing message from ${messageData.senderId} to ${messageData.receiverId}`);
      console.log(`📋 Full message data:`, JSON.stringify(messageData, null, 2));

      const { receiverId, senderId, ...message } = messageData;

      if (!senderId || !receiverId || !message.text?.trim()) {
        console.log('❌ Invalid message data');
        socket.emit('error', { message: 'Invalid message data' });
        return;
      }

      const receiver = getUser(receiverId);

      // Generate unique message ID (you may replace with DB-generated ID if applicable)
      const messageId = `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

      messageStatus.set(messageId, {
        id: messageId,
        senderId,
        receiverId,
        status: 'sent',
        timestamp: new Date(),
      });

      const messageWithId = {
        ...message,
        id: messageId,
        senderId,
        receiverId,
        status: 'sent',
        timestamp: new Date(),
      };

      // Confirm to sender
      socket.emit('messageSent', messageWithId);
      console.log(`✅ Message confirmation sent to sender`);

      // Deliver to ALL sockets of the receiver (room-based emission)
      if (receiver && receiver.isOnline && receiver.socketIds.size > 0) {
        console.log(`📤 Delivering message to receiver room: ${receiverId}`);

        io.to(receiverId).emit('receiveMessage', {
          ...messageWithId,
          status: 'delivered',
          deliveredAt: new Date(),
        });

        // Update status locally
        messageStatus.set(messageId, {
          ...messageStatus.get(messageId),
          status: 'delivered',
          deliveredAt: new Date(),
        });

        // Notify sender that message was delivered
        socket.emit('messageStatusUpdate', {
          messageId,
          status: 'delivered',
        });

        console.log(`📨 Message successfully delivered to ${receiverId}`);
      } else {
        console.log(`❌ Cannot deliver message - Receiver not found or offline`);
        console.log(`   Receiver exists: ${!!receiver}`);
        console.log(`   Receiver online: ${receiver?.isOnline}`);
        console.log(`   Receiver socketIds size: ${receiver?.socketIds?.size || 0}`);

        socket.emit('userOffline', {
          receiverId,
          message: 'User is currently offline',
        });
      }
    } catch (error) {
      console.error('❌ Error processing message:', error);
      socket.emit('error', { message: 'Failed to process message' });
    }
  });

  socket.on('markMessageAsRead', ({ messageId, userId }) => {
    try {
      const messageInfo = messageStatus.get(messageId);
      if (messageInfo && messageInfo.senderId) {
        messageStatus.set(messageId, {
          ...messageInfo,
          status: 'read',
          readAt: new Date(),
        });

        const sender = getUser(messageInfo.senderId);
        if (sender && sender.isOnline && sender.socketIds.size > 0) {
          io.to(sender.sub).emit('messageStatusUpdate', {
            messageId,
            status: 'read',
          });
          console.log(`📖 Read receipt sent for message ${messageId}`);
        }
      }
    } catch (error) {
      console.error('❌ Error handling read receipt:', error);
    }
  });

  socket.on('typing', ({ receiverId, isTyping, senderName, senderSub }) => {
    try {
      const receiver = getUser(receiverId);
      if (receiver && receiver.isOnline && receiver.socketIds.size > 0) {
        io.to(receiverId).emit('userTyping', {
          senderId: senderSub,
          isTyping,
          senderName,
        });
      }
    } catch (error) {
      console.error('❌ Error handling typing indicator:', error);
    }
  });

  socket.on('connect_error', (error) => {
    console.error(`❌ Connection error for ${socket.id}:`, error.message);
  });

  socket.on('disconnect', (reason) => {
    console.log(`❌ Socket ${socket.id} disconnected. Reason: ${reason}`);

    const userData = removeSocketFromUser(socket.id);

    if (userData) {
      // If user now offline, emit updated user list
      if (!userData.isOnline) {
        emitUserList();
        console.log(`🔌 User set offline: ${userData.name || userData.sub}`);
      }
    }
  });

  socket.on('error', (error) => {
    console.error(`❌ Socket error for ${socket.id}:`, error);
  });

  socket.on('ping', () => {
    socket.emit('pong', { timestamp: Date.now() });
  });
});

// Cleanup tasks for stale users and message statuses
setInterval(() => {
  const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
  let cleanedCount = 0;

  for (const [userId, userData] of activeUsers.entries()) {
    if (!userData.isOnline && userData.lastSeen < fiveMinutesAgo) {
      activeUsers.delete(userId);
      cleanedCount++;
    }
  }

  if (cleanedCount > 0) {
    console.log(`🧹 Cleaned up ${cleanedCount} inactive users`);
    emitUserList();
  }
}, 5 * 60 * 1000);

setInterval(() => {
  const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
  let cleanedMessages = 0;

  for (const [messageId, messageInfo] of messageStatus.entries()) {
    if (messageInfo.timestamp < oneDayAgo) {
      messageStatus.delete(messageId);
      cleanedMessages++;
    }
  }

  if (cleanedMessages > 0) {
    console.log(`🧹 Cleaned up ${cleanedMessages} old message status records`);
  }
}, 60 * 60 * 1000);

const startServer = async () => {
  await connectDB();

  httpServer.listen(PORT, () => {
    console.log(`🚀 Server & Socket.IO running on PORT ${PORT}`);
    console.log(`🌍 Environment: ${process.env.NODE_ENV || 'development'}`);
    console.log(`📡 Health check: http://localhost:${PORT}/health`);
    console.log(`🔌 Socket.IO configured with CORS origin: ${CLIENT_URL}`);
  });
};

startServer().catch((error) => {
  console.error('❌ Failed to start server:', error);
  process.exit(1);
});

const gracefulShutdown = (signal) => {
  console.log(`${signal} received, initiating graceful shutdown...`);

  for (const [userId, userData] of activeUsers.entries()) {
    if (userData.socketIds) {
      for (const socketId of userData.socketIds) {
        io.to(socketId).emit('serverShutdown', {
          message: 'Server is shutting down, please reconnect in a moment',
        });
      }
    }
  }

  httpServer.close(() => {
    console.log('✅ Server closed successfully');
    process.exit(0);
  });

  setTimeout(() => {
    console.log('❌ Force closing server');
    process.exit(1);
  }, 10000);
};

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

process.on('uncaughtException', (error) => {
  console.error('❌ Uncaught Exception:', error);
  gracefulShutdown('UNCAUGHT_EXCEPTION');
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('❌ Unhandled Rejection at:', promise, 'reason:', reason);
  gracefulShutdown('UNHANDLED_REJECTION');
});
