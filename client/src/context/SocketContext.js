// src/context/SocketContext.js
import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { socket, connectSocket, disconnectSocket } from '../socket'; // Assume socket is singleton and connectSocket/disconnectSocket manage connection
import { useAccount } from './AccountProvider';

const SocketContext = createContext();

export const useSocket = () => {
  const context = useContext(SocketContext);
  if (!context) {
    throw new Error('useSocket must be used within SocketProvider');
  }
  return context;
};

export const SocketProvider = ({ children }) => {
  const { account } = useAccount();

  const [isConnected, setIsConnected] = useState(false);
  const [onlineUsers, setOnlineUsers] = useState([]);
  const [connectionAttempts, setConnectionAttempts] = useState(0);

  // Handle socket connected event
  const handleConnect = useCallback(() => {
    setIsConnected(true);
    setConnectionAttempts(0);
    console.log('🔗 Socket connected successfully');

    // Emit 'addUser' to register user presence on socket server
    if (account?.sub) {
      socket.emit('addUser', account);
      console.log('👤 User registered with socket server:', account.name);
    }
  }, [account]);

  // Handle socket disconnected event
  const handleDisconnect = useCallback(() => {
    setIsConnected(false);
    console.log('🔌 Socket disconnected');
  }, []);

  // Update online users list from server
  const handleGetUsers = useCallback((users) => {
    if (Array.isArray(users)) {
      setOnlineUsers(users);
      console.log('👥 Online users updated:', users.length);
    }
  }, []);

  // Handle connection errors and count retries
  const handleConnectionError = useCallback((error) => {
    console.error('❌ Socket connection error:', error.message);
    setConnectionAttempts((prev) => prev + 1);
    setIsConnected(false);
  }, []);

  useEffect(() => {
    if (account?.sub) {
      console.log('🚀 Initializing socket for user:', account.name);

      socket.on('connect', handleConnect);
      socket.on('disconnect', handleDisconnect);
      socket.on('getUsers', handleGetUsers);
      socket.on('connect_error', handleConnectionError);

      if (!socket.connected) {
        connectSocket();
      } else {
        // Already connected, just trigger handler to re-register user
        handleConnect();
      }

      return () => {
        socket.off('connect', handleConnect);
        socket.off('disconnect', handleDisconnect);
        socket.off('getUsers', handleGetUsers);
        socket.off('connect_error', handleConnectionError);
      };
    } else {
      // User logged out or no valid account - disconnect socket
      disconnectSocket();
      setIsConnected(false);
      setOnlineUsers([]);
      setConnectionAttempts(0);
      console.log('⚠️ Socket disconnected due to missing user account');
    }
  }, [account, handleConnect, handleDisconnect, handleGetUsers, handleConnectionError]);

  const value = {
    socket,
    isConnected,
    onlineUsers,
    connectionAttempts,
  };

  return <SocketContext.Provider value={value}>{children}</SocketContext.Provider>;
};
