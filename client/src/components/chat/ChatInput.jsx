import React, { useState, useRef, useEffect } from 'react';
import { Box, InputBase, IconButton, Paper, Popover, Typography } from '@mui/material';
import { 
  Send as SendIcon, 
  AttachFile as AttachFileIcon,
  EmojiEmotions as EmojiIcon,
  Mic as MicIcon,
  Stop as StopIcon,
  Delete as DeleteIcon,
  PlayArrow as PlayIcon,
  Pause as PauseIcon,
  Close as CloseIcon
} from '@mui/icons-material';
import EmojiPicker from 'emoji-picker-react';
import { FileUploader } from 'react-drag-drop-files';
import { useAccount } from '../../context/AccountProvider';
import { useSocket } from '../../context/SocketContext';

const ChatInput = ({ person, conversation }) => {
  const { account } = useAccount();
  const { socket, isConnected } = useSocket();
  const [message, setMessage] = useState('');
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showFileUploader, setShowFileUploader] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [audioBlob, setAudioBlob] = useState(null);
  const [audioURL, setAudioURL] = useState('');
  const [recordingTime, setRecordingTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState([]);

  const mediaRecorderRef = useRef(null);
  const audioRef = useRef(null);
  const recordingIntervalRef = useRef(null);
  const emojiButtonRef = useRef(null);

  const fileTypes = ["JPEG", "JPG", "PNG", "GIF", "PDF", "DOC", "DOCX", "TXT", "MP4", "MP3"];

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new window.MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;

      const chunks = [];
      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunks.push(event.data);
        }
      };

      mediaRecorder.onstop = () => {
        const blob = new Blob(chunks, { type: 'audio/wav' });
        setAudioBlob(blob);
        setAudioURL(URL.createObjectURL(blob));
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorder.start();
      setIsRecording(true);
      setRecordingTime(0);

      recordingIntervalRef.current = setInterval(() => {
        setRecordingTime(prev => prev + 1);
      }, 1000);
    } catch (error) {
      console.error('Error accessing microphone:', error);
      alert('Could not access microphone. Please check permissions.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      clearInterval(recordingIntervalRef.current);
    }
  };

  const deleteAudio = () => {
    setAudioBlob(null);
    setAudioURL('');
    setRecordingTime(0);
  };

  const playPauseAudio = () => {
    if (audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
      } else {
        audioRef.current.play();
      }
      setIsPlaying(!isPlaying);
    }
  };

  const sendTextMessage = () => {
    console.log('📤 Attempting to send message...');
    console.log('🐛 DEBUG - Account Sub:', account.sub);
    console.log('🐛 DEBUG - Person Sub:', person.sub);
    console.log('🐛 DEBUG - Socket ID:', socket.id);
    
    if (!message.trim()) {
      console.log('❌ Empty message');
      return;
    }

    if (!socket) {
      console.log('❌ No socket instance');
      alert('Socket not initialized. Please refresh the page.');
      return;
    }

    if (!socket.connected) {
      console.log('❌ Socket not connected');
      alert('Not connected to server. Please wait for reconnection...');
      return;
    }

    if (!account?.sub || !person?.sub) {
      console.log('❌ Missing user data');
      return;
    }

    if (!conversation?.members && !conversation?._id) {
      console.log('❌ No conversation available');
      alert('Conversation not loaded. Please try again.');
      return;
    }

    const messageData = {
      conversationId: conversation?._id || `temp_${account.sub}_${person.sub}`,
      senderId: account.sub,
      receiverId: person.sub,
      text: message.trim(),
      type: 'text',
      timestamp: new Date(),
      status: 'sent'
    };

    console.log('📤 Sending message:', messageData);

    try {
      socket.emit('sendMessage', messageData);
      setMessage('');
      console.log('✅ Message emitted successfully');
    } catch (error) {
      console.error('❌ Error emitting message:', error);
      alert('Failed to send message. Please try again.');
    }
  };

  const sendAudioMessage = async () => {
    if (audioBlob && conversation) {
      const formData = new FormData();
      formData.append('audio', audioBlob, 'voice-message.wav');
      formData.append('conversationId', conversation._id || `temp_${account.sub}_${person.sub}`);
      formData.append('senderId', account.sub);
      formData.append('receiverId', person.sub);

      try {
        const response = await fetch(`${process.env.REACT_APP_API_URL}/api/upload/audio`, {
          method: 'POST',
          body: formData,
        });

        if (response.ok) {
          const result = await response.json();
          const messageData = {
            conversationId: conversation._id || `temp_${account.sub}_${person.sub}`,
            senderId: account.sub,
            receiverId: person.sub,
            audioUrl: result.audioUrl,
            type: 'audio',
            timestamp: new Date(),
            status: 'sent'
          };

          socket.emit('sendMessage', messageData);
          deleteAudio();
        }
      } catch (error) {
        console.error('Error uploading audio:', error);
      }
    }
  };

  const sendFileMessage = async (files) => {
    if (!files || files.length === 0 || !conversation) return;

    const formData = new FormData();
    
    Array.from(files).forEach((file) => {
      formData.append('files', file);
    });
    
    formData.append('conversationId', conversation._id || `temp_${account.sub}_${person.sub}`);
    formData.append('senderId', account.sub);
    formData.append('receiverId', person.sub);

    try {
      const response = await fetch(`${process.env.REACT_APP_API_URL}/api/upload/files`, {
        method: 'POST',
        body: formData,
      });

      if (response.ok) {
        const result = await response.json();
        result.fileUrls.forEach((fileUrl) => {
          const messageData = {
            conversationId: conversation._id || `temp_${account.sub}_${person.sub}`,
            senderId: account.sub,
            receiverId: person.sub,
            fileUrl: fileUrl.url,
            fileName: fileUrl.name,
            fileSize: fileUrl.size,
            type: 'file',
            timestamp: new Date(),
            status: 'sent'
          };

          socket.emit('sendMessage', messageData);
        });
        setSelectedFiles([]);
        setShowFileUploader(false);
      }
    } catch (error) {
      console.error('Error uploading files:', error);
    }
  };

  const handleEmojiClick = (emojiData) => {
    setMessage(prev => prev + emojiData.emoji);
  };

  const handleFileChange = (files) => {
    if (files) {
      const fileArray = Array.isArray(files) ? files : Array.from(files);
      setSelectedFiles(fileArray);
      setShowFileUploader(false);
    }
  };

  const handleKeyPress = (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      if (message.trim()) {
        sendTextMessage();
      }
    }
  };

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const clearSelectedFiles = () => {
    setSelectedFiles([]);
  };

  useEffect(() => {
    return () => {
      if (recordingIntervalRef.current) {
        clearInterval(recordingIntervalRef.current);
      }
    };
  }, []);

  if (isRecording || audioURL) {
    return (
      <Box sx={{ p: 2, bgcolor: '#f0f2f5', borderTop: '1px solid #ddd' }}>
        <Paper
          sx={{
            display: 'flex',
            alignItems: 'center',
            p: 2,
            borderRadius: '32px',
            bgcolor: '#fff',
            boxShadow: '0 1px 3px rgba(0,0,0,.07)',
          }}
        >
          {isRecording ? (
            <>
              <Box
                sx={{
                  width: 12,
                  height: 12,
                  borderRadius: '50%',
                  bgcolor: 'red',
                  mr: 2,
                  animation: 'blink 1s infinite',
                }}
              />
              <Typography sx={{ flex: 1, color: 'red' }}>
                Recording... {formatTime(recordingTime)}
              </Typography>
              <IconButton onClick={stopRecording} sx={{ color: 'red' }}>
                <StopIcon />
              </IconButton>
            </>
          ) : (
            <>
              <IconButton onClick={playPauseAudio}>
                {isPlaying ? <PauseIcon /> : <PlayIcon />}
              </IconButton>
              <audio
                ref={audioRef}
                src={audioURL}
                onEnded={() => setIsPlaying(false)}
              />
              <Typography sx={{ flex: 1, mx: 2 }}>
                Voice message ({formatTime(recordingTime)})
              </Typography>
              <IconButton onClick={sendAudioMessage} color="primary">
                <SendIcon />
              </IconButton>
              <IconButton onClick={deleteAudio} color="error">
                <DeleteIcon />
              </IconButton>
            </>
          )}
        </Paper>
      </Box>
    );
  }

  return (
    <Box sx={{ p: 2, bgcolor: '#f0f2f5', borderTop: '1px solid #ddd' }}>
      {!isConnected && (
        <Box sx={{ mb: 2, p: 1, bgcolor: '#ffebee', borderRadius: 1 }}>
          <Typography variant="caption" color="error">
            Disconnected. Messages will be sent when connection is restored.
          </Typography>
        </Box>
      )}

      {selectedFiles.length > 0 && (
        <Box sx={{ mb: 2 }}>
          <Paper sx={{ p: 2, borderRadius: 2, bgcolor: '#fff' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
              <Typography variant="subtitle2">
                Selected Files ({selectedFiles.length}):
              </Typography>
              <IconButton onClick={clearSelectedFiles} size="small">
                <CloseIcon />
              </IconButton>
            </Box>
            {selectedFiles.map((file, index) => (
              <Typography key={index} variant="body2" color="textSecondary" sx={{ mb: 0.5 }}>
                • {file.name} ({(file.size / 1024 / 1024).toFixed(2)} MB)
              </Typography>
            ))}
            <Box sx={{ mt: 2, display: 'flex', gap: 1 }}>
              <IconButton 
                onClick={() => sendFileMessage(selectedFiles)} 
                color="primary" 
                size="small"
                sx={{ bgcolor: '#25d366', color: 'white', '&:hover': { bgcolor: '#128c7e' } }}
              >
                <SendIcon />
              </IconButton>
              <IconButton 
                onClick={clearSelectedFiles} 
                color="error" 
                size="small"
              >
                <DeleteIcon />
              </IconButton>
            </Box>
          </Paper>
        </Box>
      )}

      {showFileUploader && (
        <Box sx={{ mb: 2 }}>
          <FileUploader
            handleChange={handleFileChange}
            name="file"
            types={fileTypes}
            multiple={true}
            maxSize={50}
            onSizeError={() => alert('File too large! Max size is 50MB')}
            onTypeError={() => alert('File type not supported!')}
          >
            <Paper
              sx={{
                p: 3,
                textAlign: 'center',
                border: '2px dashed #ccc',
                borderRadius: 2,
                bgcolor: '#fafafa',
                cursor: 'pointer',
                '&:hover': { bgcolor: '#f0f0f0' }
              }}
            >
              <AttachFileIcon sx={{ fontSize: 48, color: '#666', mb: 1 }} />
              <Typography>Drag and drop files here or click to browse</Typography>
              <Typography variant="caption" color="textSecondary">
                Supports: Images, Documents, Videos, Audio (Max 50MB each)
              </Typography>
            </Paper>
          </FileUploader>
        </Box>
      )}

      <Paper
        component="form"
        onSubmit={(e) => {
          e.preventDefault();
          sendTextMessage();
        }}
        sx={{
          display: 'flex',
          alignItems: 'center',
          borderRadius: '32px',
          pl: 1,
          pr: 1,
          boxShadow: '0 1px 3px rgba(0,0,0,.07)',
          bgcolor: '#fff',
        }}
      >
        <IconButton 
          onClick={() => setShowFileUploader(!showFileUploader)}
          sx={{ color: '#54656f' }}
          aria-label="Toggle file uploader"
          title="Drag and drop files"
        >
          <AttachFileIcon />
        </IconButton>

        <InputBase
          sx={{ flex: 1, px: 1, py: 1.5, fontSize: 16 }}
          placeholder="Type a message"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          onKeyPress={handleKeyPress}
          multiline
          maxRows={4}
          aria-label="Message input"
        />

        <IconButton 
          ref={emojiButtonRef}
          onClick={() => setShowEmojiPicker(!showEmojiPicker)}
          sx={{ color: '#54656f' }}
          aria-label="Toggle emoji picker"
          title="Emoji picker"
        >
          <EmojiIcon />
        </IconButton>

        {message.trim() ? (
          <IconButton 
            type="submit" 
            color="primary" 
            sx={{ p: 1.5 }} 
            aria-label="Send message"
            disabled={!isConnected}
          >
            <SendIcon sx={{ fontSize: 28 }} />
          </IconButton>
        ) : (
          <IconButton 
            onMouseDown={startRecording}
            onMouseUp={stopRecording}
            onMouseLeave={stopRecording}
            sx={{ p: 1.5, color: '#54656f' }}
            aria-label={isRecording ? 'Stop recording' : 'Start recording audio message'}
          >
            <MicIcon sx={{ fontSize: 28 }} />
          </IconButton>
        )}
      </Paper>

      <Popover
        open={showEmojiPicker}
        anchorEl={emojiButtonRef.current}
        onClose={() => setShowEmojiPicker(false)}
        anchorOrigin={{
          vertical: 'top',
          horizontal: 'right',
        }}
        transformOrigin={{
          vertical: 'bottom',
          horizontal: 'right',
        }}
      >
        <EmojiPicker onEmojiClick={handleEmojiClick} />
      </Popover>
    </Box>
  );
};

export default ChatInput;
