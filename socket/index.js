import { Server } from 'socket.io';
import cors from 'cors';
import dotenv from 'dotenv';
import http from 'http';

dotenv.config();

const PORT = process.env.SOCKET_PORT || 8000;
const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:3000';

// Create HTTP server first, then attach Socket.IO
const httpServer = http.createServer();

const io = new Server(httpServer, {
  cors: {
    origin: CLIENT_URL,
    methods: ['GET', 'POST'],
    credentials: true,
  },
  pingTimeout: 60000,
  pingInterval: 25000,
  transports: ['websocket', 'polling'],
  allowEIO3: true,
});

let activeUsers = new Map();
let messageStatus = new Map(); // Track message status

const addUser = (userData, socketId) => {
  if (!activeUsers.has(userData.sub)) {
    activeUsers.set(userData.sub, {
      ...userData,
      socketId,
      lastSeen: new Date(),
      isOnline: true,
    });
  } else {
    const existingUser = activeUsers.get(userData.sub);
    activeUsers.set(userData.sub, {
      ...existingUser,
      socketId,
      lastSeen: new Date(),
      isOnline: true,
    });
  }
};

const removeUser = (socketId) => {
  for (let [userId, userData] of activeUsers.entries()) {
    if (userData.socketId === socketId) {
      activeUsers.set(userId, {
        ...userData,
        isOnline: false,
        lastSeen: new Date(),
      });
      break;
    }
  }
};

const getUser = (userId) => activeUsers.get(userId);

io.on('connection', (socket) => {
  console.log(`✅ User connected: ${socket.id}`); // FIXED: Using backticks

  socket.on('addUser', (userData) => {
    try {
      addUser(userData, socket.id);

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
      console.log(`👤 User added: ${userData.name} (${userData.sub})`); // FIXED: Using backticks
    } catch (error) {
      console.error('❌ Error adding user:', error);
      socket.emit('error', { message: 'Failed to add user' });
    }
  });

  socket.on('sendMessage', async (messageData) => {
    try {
      const { receiverId, senderId, ...message } = messageData;
      const receiver = getUser(receiverId);
      const messageId = Date.now().toString(); // Simple message ID

      // Store message status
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
        status: 'sent' 
      };

      if (receiver && receiver.isOnline) {
        // Send to receiver
        io.to(receiver.socketId).emit('receiveMessage', messageWithId);
        
        // Update status to delivered
        messageStatus.set(messageId, {
          ...messageStatus.get(messageId),
          status: 'delivered',
        });

        // Notify sender of delivery
        socket.emit('messageStatusUpdate', {
          messageId,
          status: 'delivered',
        });

        console.log(`📨 Message sent from ${senderId} to ${receiverId}`); // FIXED: Using backticks
      } else {
        console.log(`📨 Receiver ${receiverId} is offline, message queued`); // FIXED: Using backticks
        socket.emit(`userOffline`, {
          receiverId,
          message: `User is currently offline`,
        });
      }

      // Confirm message sent to sender
      socket.emit('messageSent', messageWithId);
    } catch (error) {
      console.error(`❌ Error sending message:`, error);
      socket.emit('error', { message: 'Failed to send message' });
    }
  });

  // Handle message read status
  socket.on('markMessageAsRead', ({ messageId, userId }) => {
    const messageInfo = messageStatus.get(messageId);
    if (messageInfo && messageInfo.senderId) {
      // Update status to read
      messageStatus.set(messageId, {
        ...messageInfo,
        status: 'read',
      });

      // Notify sender that message was read
      const sender = getUser(messageInfo.senderId);
      if (sender && sender.isOnline) {
        io.to(sender.socketId).emit('messageStatusUpdate', {
          messageId,
          status: 'read',
        });
      }
    }
  });

  // Typing indicators
  socket.on('typing', ({ receiverId, isTyping, senderName, senderSub }) => {
    try {
      const receiver = getUser(receiverId);
      if (receiver && receiver.isOnline) {
        io.to(receiver.socketId).emit('userTyping', {
          senderId: senderSub,
          isTyping,
          senderName,
        });
      }
    } catch (error) {
      console.error(`❌ Error handling typing:`, error);
    }
  });

  socket.on('disconnect', (reason) => {
    console.log(`❌ User disconnected: ${socket.id}, Reason: ${reason}`); // FIXED: Using backticks
    removeUser(socket.id);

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
  });

  socket.on('error', (error) => {
    console.error(`❌ Socket error:`, error);
  });
});

// Start the server
httpServer.listen(PORT, () => {
  console.log(`🚀 Socket.IO server running on port ${PORT}`); // FIXED: Using backticks
  console.log(`🌍 Accepting connections from: ${CLIENT_URL}`); // FIXED: Using backticks
  console.log(`⚡ Transport modes: WebSocket (preferred), Polling (fallback)`);
});

// Cleanup inactive users periodically
setInterval(() => {
  const thirtyMinutesAgo = new Date(Date.now() - 30 * 60 * 1000);
  let cleanedCount = 0;

  for (let [userId, userData] of activeUsers.entries()) {
    if (!userData.isOnline && userData.lastSeen < thirtyMinutesAgo) {
      activeUsers.delete(userId);
      cleanedCount++;
    }
  }

  if (cleanedCount > 0) {
    console.log(`🧹 Cleaned up ${cleanedCount} inactive users`); // FIXED: Using backticks
  }
}, 30 * 60 * 1000);

// Cleanup old message status data
setInterval(() => {
  const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
  let cleanedMessages = 0;

  for (let [messageId, messageInfo] of messageStatus.entries()) {
    if (messageInfo.timestamp < oneDayAgo) {
      messageStatus.delete(messageId);
      cleanedMessages++;
    }
  }

  if (cleanedMessages > 0) {
    console.log(`🧹 Cleaned up ${cleanedMessages} old message status records`); // FIXED: Using backticks
  }
}, 60 * 60 * 1000); // Every hour

process.on('SIGTERM', () => {
  console.log('SIGTERM received, closing Socket.IO server');
  io.close(() => {
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('SIGINT received, closing Socket.IO server');
  io.close(() => {
    process.exit(0);
  });
});