import React, { useEffect, useRef, useMemo } from 'react';
import { Box, Typography, styled, Avatar } from '@mui/material';
import { 
  Done as SingleTickIcon, 
  DoneAll as DoubleTickIcon,
  PlayArrow as PlayIcon,
  GetApp as DownloadIcon
} from '@mui/icons-material';
import { useAccount } from '../../context/AccountProvider';

const MessagesContainer = styled(Box)`
  flex-grow: 1;
  overflow-y: auto;
  padding: 16px;
  background-color: #ece5dd;
  /* Pattern background similar to WhatsApp */
  background-image: url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100"><defs><pattern id="pattern" x="0" y="0" width="100" height="100" patternUnits="userSpaceOnUse"><circle cx="50" cy="50" r="1" fill="%23ffffff" opacity="0.1"/></pattern></defs><rect width="100%" height="100%" fill="url(%23pattern)"/></svg>');
`;

const MessageBubble = styled(Box)(({ isMe }) => ({
  alignSelf: isMe ? 'flex-end' : 'flex-start',
  background: isMe ? '#dcf8c6' : '#fff',
  color: '#333',
  borderRadius: isMe ? '18px 18px 4px 18px' : '18px 18px 18px 4px',
  maxWidth: '65%',
  margin: '2px 0',
  padding: '8px 12px',
  boxShadow: '0 1px 1px rgba(0,0,0,.1)',
  wordBreak: 'break-word',
  position: 'relative',
}));

const MessageStatus = styled(Box)`
  display: flex;
  align-items: center;
  justify-content: flex-end;
  margin-top: 4px;
  gap: 2px;
`;

const TimeStamp = styled(Typography)`
  font-size: 11px;
  color: rgba(0, 0, 0, 0.45);
  margin-right: 4px;
`;

const StatusIcon = styled(Box)(({ status }) => ({
  '& .MuiSvgIcon-root': {
    fontSize: 16,
    color: status === 'read' ? '#4fc3f7' : '#999',
  }
}));

const FileMessage = styled(Box)`
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px;
  border: 1px solid #ddd;
  border-radius: 8px;
  margin: 4px 0;
  background: rgba(255, 255, 255, 0.5);
`;

const AudioMessage = styled(Box)`
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 200px;
`;

const Messages = ({ person, conversation, socket }) => {
  const { account } = useAccount();
  const messages = useMemo(() => conversation?.messages || [], [conversation?.messages]);
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages.length]); // only when length changes

  // Real-time socket listeners (optional implementation)
  useEffect(() => {
    if (!socket) return;

    const handleNewMessage = (newMessage) => {
      // You should add logic here to add the new message to your conversation state
      console.log('New message received:', newMessage);
    };

    const handleMessageStatusUpdate = (update) => {
      console.log('Message status updated:', update);
    };

    socket.on('receiveMessage', handleNewMessage);
    socket.on('messageStatusUpdate', handleMessageStatusUpdate);

    return () => {
      socket.off('receiveMessage', handleNewMessage);
      socket.off('messageStatusUpdate', handleMessageStatusUpdate);
    };
  }, [socket]);

  const formatTime = (timestamp) => {
    if (!timestamp) return '';
    const date = new Date(timestamp);
    return date.toLocaleTimeString('en-US', { 
      hour: '2-digit', 
      minute: '2-digit',
      hour12: false 
    });
  };

  const renderMessageStatus = (message) => {
    if (message.senderId !== account.sub) return null;

    return (
      <MessageStatus>
        <TimeStamp>{formatTime(message.timestamp)}</TimeStamp>
        <StatusIcon status={message.status}>
          {message.status === 'sent' && <SingleTickIcon />}
          {message.status === 'delivered' && <DoubleTickIcon />}
          {message.status === 'read' && <DoubleTickIcon sx={{ color: '#4fc3f7' }} />}
        </StatusIcon>
      </MessageStatus>
    );
  };

  const renderTextMessage = (message) => (
    <>
      <Typography variant="body2">{message.text}</Typography>
      {renderMessageStatus(message)}
    </>
  );

  const renderAudioMessage = (message) => (
    <>
      <AudioMessage>
        <PlayIcon sx={{ color: '#25d366', cursor: 'pointer' }} />
        <Box sx={{ flex: 1 }}>
          <audio controls style={{ width: '100%', height: 30 }}>
            <source src={message.audioUrl} type="audio/wav" />
            Your browser does not support the audio element.
          </audio>
        </Box>
      </AudioMessage>
      {renderMessageStatus(message)}
    </>
  );

  const renderFileMessage = (message) => (
    <>
      <FileMessage>
        <Avatar sx={{ bgcolor: '#25d366', width: 40, height: 40 }}>
          <DownloadIcon />
        </Avatar>
        <Box sx={{ flex: 1 }}>
          <Typography variant="body2" fontWeight={600}>
            {message.fileName}
          </Typography>
          <Typography variant="caption" color="textSecondary">
            {message.fileSize ? `${(message.fileSize / 1024 / 1024).toFixed(2)} MB` : 'Unknown size'}
          </Typography>
        </Box>
        <DownloadIcon 
          sx={{ cursor: 'pointer', color: '#25d366' }}
          onClick={() => window.open(message.fileUrl, '_blank')}
        />
      </FileMessage>
      {renderMessageStatus(message)}
    </>
  );

  const renderImageMessage = (message) => (
    <>
      <Box>
        <img 
          src={message.fileUrl} 
          alt={message.fileName || 'Shared image'}
          style={{ 
            maxWidth: '100%', 
            maxHeight: 300,
            borderRadius: 8,
            cursor: 'pointer'
          }}
          onClick={() => window.open(message.fileUrl, '_blank')}
        />
      </Box>
      {renderMessageStatus(message)}
    </>
  );

  const renderMessage = (message) => {
    switch (message.type) {
      case 'text':
        return renderTextMessage(message);
      case 'audio':
        return renderAudioMessage(message);
      case 'file':
        if (message.fileName?.match(/\.(jpg|jpeg|png|gif)$/i)) {
          return renderImageMessage(message);
        }
        return renderFileMessage(message);
      default:
        return renderTextMessage(message);
    }
  };

  return (
    <MessagesContainer>
      <Box display="flex" flexDirection="column" minHeight="100%">
        {messages.length === 0 ? (
          <Box 
            display="flex" 
            justifyContent="center" 
            alignItems="center" 
            flex={1}
            sx={{ opacity: 0.6 }}
          >
            <Typography variant="body2" color="textSecondary" align="center">
              No messages yet. Start the conversation! 👋
            </Typography>
          </Box>
        ) : (
          messages.map((message, index) => (
            <MessageBubble 
              key={index} 
              isMe={message.senderId === account.sub}
            >
              {renderMessage(message)}
            </MessageBubble>
          ))
        )}
        <div ref={messagesEndRef} />
      </Box>
    </MessagesContainer>
  );
};

export default Messages;
