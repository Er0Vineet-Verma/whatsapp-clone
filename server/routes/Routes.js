import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';

import { newConversation, getConversation } from '../controller/conversation-controller.js';
import { addUser, getUser } from '../controller/user-controller.js';
import { newMessage, getMessage } from '../controller/message-controller.js';

const router = express.Router();

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadPath = 'uploads/';
    if (!fs.existsSync(uploadPath)) {
      fs.mkdirSync(uploadPath, { recursive: true });
    }
    cb(null, uploadPath);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({ 
  storage: storage,
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB limit
  },
  fileFilter: (req, file, cb) => {
    // Allow all file types for now
    cb(null, true);
  }
});

// Existing routes
router.post('/add', addUser);
router.get('/users', getUser);
router.post('/conversation/add', newConversation);
router.post('/conversation/get', getConversation);
router.post('/message/add', newMessage);
router.get('/message/get/:id', getMessage);

// File upload routes
router.post('/upload/files', upload.array('files', 10), async (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ error: 'No files uploaded' });
    }

    const fileUrls = req.files.map(file => ({
      url: 'http://localhost:8000/uploads/${file.filename}',
      name: file.originalname,
      size: file.size,
      type: file.mimetype
    }));

    res.json({ 
      message: 'Files uploaded successfully',
      fileUrls: fileUrls
    });
  } catch (error) {
    console.error('File upload error:', error);
    res.status(500).json({ error: 'Failed to upload files' });
  }
});

router.post('/upload/audio', upload.single('audio'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No audio file uploaded' });
    }

    const audioUrl = 'http://localhost:8000/uploads/${req.file.filename}';

    res.json({ 
      message: 'Audio uploaded successfully',
      audioUrl: audioUrl,
      duration: req.body.duration || null
    });
  } catch (error) {
    console.error('Audio upload error:', error);
    res.status(500).json({ error: 'Failed to upload audio' });
  }
});

// Serve uploaded files
router.use('/uploads', express.static('uploads'));

export default router;