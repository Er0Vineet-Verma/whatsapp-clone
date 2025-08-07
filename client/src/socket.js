import { io } from 'socket.io-client';

let socketInstance = null;

const createSocket = () => {
  if (socketInstance && socketInstance.connected) {
    return socketInstance;
  }

  if (socketInstance) {
    socketInstance.disconnect();
  }

  const socketURL = process.env.REACT_APP_SOCKET_URL || 'http://localhost:8000';
  
  socketInstance = io(socketURL, {
    transports: ['polling', 'websocket'],
    timeout: 20000,
    reconnection: true,
    reconnectionDelay: 1000,
    reconnectionAttempts: 5,
    maxReconnectionAttempts: 5,
    forceNew: false,
    autoConnect: false,
  });

  socketInstance.on('connect', () => {
    console.log('✅ Socket connected:', socketInstance.id);
  });

  socketInstance.on('disconnect', (reason) => {
    console.log('❌ Socket disconnected:', reason);
  });

  socketInstance.on('connect_error', (error) => {
    console.error('❌ Socket connection error:', error.message);
  });

  socketInstance.on('reconnect', (attemptNumber) => {
    console.log('🔄 Socket reconnected after', attemptNumber, 'attempts');
  });

  socketInstance.on('reconnect_error', (error) => {
    console.error('❌ Socket reconnection error:', error.message);
  });

  return socketInstance;
};

export const socket = createSocket();

export const connectSocket = () => {
  if (!socket.connected) {
    socket.connect();
  }
};

export const disconnectSocket = () => {
  if (socket && socket.connected) {
    socket.disconnect();
  }
};

window.addEventListener('beforeunload', () => {
  disconnectSocket();
});
