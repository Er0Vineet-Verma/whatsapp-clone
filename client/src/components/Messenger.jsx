import React, { useEffect, useState } from 'react';
import { Box, Dialog } from '@mui/material';
import { io } from 'socket.io-client';

import { useAccount } from '../context/AccountProvider';
import LoginDialog from './account/LoginDialog';
import ChatDrawer from './drawer/ChatDrawer';
import ChatBox from './chat/ChatBox';
import EmptyChat from './chat/EmptyChat';

const Messenger = () => {
  const { account, activeConversation, setOnlineUsers } = useAccount();
  const [socket, setSocket] = useState(null);
  const [loading, setLoading] = useState(true);

  const isAuthenticated = !!account;

  useEffect(() => {
    if (isAuthenticated) {
      const socketConnection = io(process.env.REACT_APP_SOCKET_URL || 'http://localhost:9000', {
        transports: ['websocket', 'polling'],
      });

      socketConnection.emit('addUser', account);

      socketConnection.on('getUsers', (users) => {
        setOnlineUsers(users);
      });

      setSocket(socketConnection);
      setLoading(false);

      return () => {
        socketConnection.disconnect();
      };
    } else {
      setLoading(false);
    }
  }, [isAuthenticated, account, setOnlineUsers]);

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" height="100vh" bgcolor="#f0f2f5">
        Loading...
      </Box>
    );
  }

  if (!isAuthenticated) {
    return (
      <Dialog
        open={true}
        maxWidth="md"
        PaperProps={{
          sx: {
            borderRadius: 2,
            minHeight: '500px',
            bgcolor: '#f0f2f5',
          },
        }}
      >
        <LoginDialog />
      </Dialog>
    );
  }

  return (
    <Box display="flex" height="100vh" bgcolor="#f0f2f5">
      <ChatDrawer socket={socket} />
      <Box flex={1}>
        {activeConversation ? (
          <ChatBox person={activeConversation} socket={socket} />
        ) : (
          <EmptyChat />
        )}
      </Box>
    </Box>
  );
};

export default Messenger;
