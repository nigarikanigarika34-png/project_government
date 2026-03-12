const express = require('express');
const router = express.Router();
const multer = require('multer');
const fs = require('fs');
const path = require('path');
const { authMiddleware } = require('./auth');

// Configure multer to save in a specific folder structure based on user name
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    // req.user is set by authMiddleware
    if (!req.user || !req.user.name) {
      return cb(new Error('User not authenticated'), '');
    }
    
    // Sanitize user name for folder creation
    const userName = req.user.name.replace(/[^a-z0-9]/gi, '_').toLowerCase();
    const userDir = path.join(__dirname, '..', 'uploads', userName);
    
    // Create user directory if it doesn't exist
    if (!fs.existsSync(userDir)) {
      fs.mkdirSync(userDir, { recursive: true });
    }
    
    cb(null, userDir);
  },
  filename: function (req, file, cb) {
    // Generate unique filename to avoid overwrites
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({ 
  storage: storage,
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'application/pdf') {
      cb(null, true);
    } else {
      cb(new Error('Only PDF format is allowed!'), false);
    }
  }
});

// Upload a document
router.post('/upload', authMiddleware, upload.single('document'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'Please upload a PDF file' });
  }
  
  const documentName = req.body.documentName || req.file.originalname;
  const userName = req.user.name.replace(/[^a-z0-9]/gi, '_').toLowerCase();
  
  // Create relative path for DB storage (e.g. /uploads/sanjay/123-file.pdf)
  const relativePath = `/uploads/${userName}/${req.file.filename}`;

  try {
    const [result] = await req.db.execute(
      'INSERT INTO documents (user_id, file_path, document_name, original_name) VALUES (?, ?, ?, ?)',
      [req.user.id, relativePath, documentName, req.file.originalname]
    );
    
    res.status(201).json({
      id: result.insertId,
      documentName,
      fileName: req.file.originalname,
      filePath: relativePath,
      date: new Date().toISOString().split('T')[0]
    });
  } catch (err) {
    console.error('Database error after document upload:', err);
    res.status(500).json({ error: 'Server error saving document details' });
  }
});

// Get user's documents
router.get('/', authMiddleware, async (req, res) => {
  try {
    const [documents] = await req.db.execute(
      'SELECT id, file_path as filePath, document_name as docName, original_name as fileName, upload_date FROM documents WHERE user_id = ? ORDER BY upload_date DESC',
      [req.user.id]
    );
    
    // Format dates for UI mapping
    const formattedDocs = documents.map(d => ({
      id: d.id.toString(),
      name: d.docName,
      documentName: d.fileName,
      fileName: d.fileName,
      filePath: d.filePath,
      date: new Date(d.upload_date).toISOString().split('T')[0]
    }));
    
    res.json(formattedDocs);
  } catch (err) {
    console.error('Error fetching documents:', err);
    res.status(500).json({ error: 'Server error fetching documents' });
  }
});

// Delete a document
router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    // Find file to delete physically
    const [docs] = await req.db.execute(
      'SELECT file_path FROM documents WHERE id = ? AND user_id = ?',
      [req.params.id, req.user.id]
    );
    
    if (docs.length > 0) {
      const dbPath = docs[0].file_path;
      // Convert URL path back to physical filesystem path
      const physicalPath = path.join(__dirname, '..', dbPath.replace('/uploads', 'uploads'));
      
      if (fs.existsSync(physicalPath)) {
        fs.unlinkSync(physicalPath);
      }
      
      await req.db.execute('DELETE FROM documents WHERE id = ?', [req.params.id]);
      res.json({ success: true, message: 'Document deleted' });
    } else {
      res.status(404).json({ error: 'Document not found' });
    }
  } catch (err) {
    console.error('Error deleting document:', err);
    res.status(500).json({ error: 'Server error deleting document' });
  }
});

module.exports = router;
