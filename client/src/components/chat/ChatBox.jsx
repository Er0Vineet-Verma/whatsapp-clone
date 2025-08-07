// src/components/chat/ChatBox.jsx
import React, { useEffect, useState } from 'react';
import { Box } from '@mui/material';
import { useAccount } from '../../context/AccountProvider';
import { useSocket } from '../../context/SocketContext';
import { getConversation } from '../../service/api';

import ChatHeader from './ChatHeader';
import Messages from './Messages';
import ChatInput from './ChatInput';

const ChatBox = ({ person }) => {
  const { account } = useAccount();
  const { socket } = useSocket();

  const [conversation, setConversation] = useState(null);

  /* ------------------------------------------------------------ */
  /* 1. Load or create the conversation                            */
  /* ------------------------------------------------------------ */
  useEffect(() => {
    setConversation(null); // reset when chat target changes
    if (!account?.sub || !person?.sub) return;

    const fetchConversation = async () => {
      try {
        const convFromDB = await getConversation({
          senderId: account.sub,
          receiverId: person.sub,
        });

        // Always ensure messages is a real array
        const safeConv = convFromDB
          ? {
              ...convFromDB,
              messages: Array.isArray(convFromDB.messages) ? convFromDB.messages : [],
            }
          : {
              members: [account.sub, person.sub],
              messages: [],
            };

        setConversation(safeConv);
        console.log('📋 Conversation loaded:', safeConv);
      } catch (err) {
        console.error('❌ Error fetching conversation:', err);
        setConversation({
          members: [account.sub, person.sub],
          messages: [],
        });
      }
    };

    fetchConversation();
  }, [account?.sub, person?.sub]);

  /* ------------------------------------------------------------ */
  /* 2. Realtime socket listeners                                  */
  /* ------------------------------------------------------------ */
  useEffect(() => {
    if (!socket || !account?.sub || !person?.sub) return;

    // Accept message if both senderId and receiverId include the current two users
    const isForThisConversation = (msg) =>
      [msg.senderId, msg.receiverId].includes(person.sub) &&
      [msg.senderId, msg.receiverId].includes(account.sub);

    const appendMessage = (msg) =>
      setConversation((prev) => {
        const base = prev ?? { members: [account.sub, person.sub], messages: [] };
        const msgs = base.messages ?? [];

        // De-duplicate by message id
        if (msgs.some((m) => m.id === msg.id)) return base;

        return { ...base, messages: [...msgs, msg] };
      });

    const handleReceive = (msg) => {
      if (!isForThisConversation(msg)) return;
      appendMessage(msg);

      // Mark as read if message is from current chat partner
      if (msg.senderId === person.sub) {
        socket.emit('markMessageAsRead', { messageId: msg.id, userId: account.sub });
      }
    };

    const handleSentAck = (msg) => appendMessage(msg);

    const handleStatus = ({ messageId, status }) =>
      setConversation((prev) => {
        if (!prev) return prev;
        const msgs = prev.messages ?? [];
        return {
          ...prev,
          messages: msgs.map((m) => (m.id === messageId ? { ...m, status } : m)),
        };
      });

    console.log('🔗 Mount socket listeners for', person.name);
    socket.on('receiveMessage', handleReceive);
    socket.on('messageSent', handleSentAck);
    socket.on('messageStatusUpdate', handleStatus);

    return () => {
      console.log('🔌 Unmount socket listeners for', person.name);
      socket.off('receiveMessage', handleReceive);
      socket.off('messageSent', handleSentAck);
      socket.off('messageStatusUpdate', handleStatus);
    };
  }, [socket, account?.sub, person?.sub, person?.name]);

  /* ------------------------------------------------------------ */
  /* 3. Rendering states                                           */
  /* ------------------------------------------------------------ */
  if (!person) {
    return (
      <Box
        sx={{
          flex: 1,
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          bgcolor: '#f0f2f5',
        }}
      >
        Please select a contact to start chatting.
      </Box>
    );
  }

  if (!conversation) {
    return (
      <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column', bgcolor: '#ece5dd' }}>
        <ChatHeader person={person} />
        <Box flex={1} display="flex" justifyContent="center" alignItems="center">
          Loading conversation…
        </Box>
      </Box>
    );
  }

  /* ------------------------------------------------------------ */
  /* 4. Main chat UI                                               */
  /* ------------------------------------------------------------ */
  return (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column', bgcolor: '#ece5dd' }}>
      <ChatHeader person={person} />
      <Messages person={person} conversation={conversation} />
      <ChatInput person={person} conversation={conversation} />
    </Box>
  );
};

export default ChatBox;
