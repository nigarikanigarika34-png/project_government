const express = require('express');
const router = express.Router();
const { authMiddleware } = require('./auth');

// Get chat history for current user
router.get('/', authMiddleware, async (req, res) => {
  try {
    const [chats] = await req.db.execute(
      'SELECT id, message, sender, timestamp FROM chats WHERE user_id = ? ORDER BY timestamp ASC',
      [req.user.id]
    );
    res.json(chats);
  } catch (err) {
    console.error('Error fetching chats:', err);
    res.status(500).json({ error: 'Server error fetching chats' });
  }
});

// Save a new chat message
router.post('/', authMiddleware, async (req, res) => {
  const { message, sender } = req.body;
  
  if (!message || !['user', 'bot'].includes(sender)) {
    return res.status(400).json({ error: 'Invalid chat data' });
  }

  try {
    const [result] = await req.db.execute(
      'INSERT INTO chats (user_id, message, sender) VALUES (?, ?, ?)',
      [req.user.id, message, sender]
    );
    res.status(201).json({ id: result.insertId, message, sender });
  } catch (err) {
    console.error('Error saving chat:', err);
    res.status(500).json({ error: 'Server error saving chat' });
  }
});

module.exports = router;
