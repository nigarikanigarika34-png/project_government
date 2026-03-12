const express = require('express');
const router = express.Router();
const { authMiddleware } = require('./auth');

// Get saved schemes
router.get('/saved', authMiddleware, async (req, res) => {
  try {
    const [schemes] = await req.db.execute(
      'SELECT scheme_id, saved_at FROM saved_schemes WHERE user_id = ?',
      [req.user.id]
    );
    res.json(schemes.map(s => s.scheme_id));
  } catch (err) {
    console.error('Error fetching saved schemes:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Save a scheme
router.post('/save', authMiddleware, async (req, res) => {
  const { scheme_id } = req.body;
  if (!scheme_id) return res.status(400).json({ error: 'scheme_id is required' });

  try {
    await req.db.execute(
      'INSERT IGNORE INTO saved_schemes (user_id, scheme_id) VALUES (?, ?)',
      [req.user.id, scheme_id]
    );
    res.status(201).json({ success: true, message: 'Scheme saved successfully' });
  } catch (err) {
    console.error('Error saving scheme:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Remove a saved scheme
router.delete('/save/:id', authMiddleware, async (req, res) => {
  const scheme_id = req.params.id;
  try {
    await req.db.execute(
      'DELETE FROM saved_schemes WHERE user_id = ? AND scheme_id = ?',
      [req.user.id, scheme_id]
    );
    res.json({ success: true, message: 'Scheme removed' });
  } catch (err) {
    console.error('Error removing scheme:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
