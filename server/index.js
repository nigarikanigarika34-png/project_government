const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');

dotenv.config();

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Create uploads directory if it doesn't exist
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir);
}
// Serve static files from uploads
app.use('/uploads', express.static(uploadsDir));

// Database connection pool
const db = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'govassist',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

// Make DB available in routes
app.use((req, res, next) => {
  req.db = db;
  next();
});

// Import Routes
const authRoutes = require('./routes/auth');
const chatRoutes = require('./routes/chats');
const schemeRoutes = require('./routes/schemes');
const documentRoutes = require('./routes/documents');

// Mount Routes
app.use('/api/auth', authRoutes);
app.use('/api/chats', chatRoutes);
app.use('/api/schemes', schemeRoutes);
app.use('/api/documents', documentRoutes);

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
