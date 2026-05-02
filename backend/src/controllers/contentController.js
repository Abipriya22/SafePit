// src/controllers/contentController.js
// Handles the `reports` table: safety_tip | positive_statement | dgms_guideline
const { pool } = require('../config/db');

// GET /api/content?type=safety_tip&lang=Tamil
const getContent = async (req, res) => {
  const { type, lang } = req.query;
  try {
    let where = 'WHERE is_active = TRUE';
    const params = [];

    if (type) { where += ' AND type = ?'; params.push(type); }

    // Return preferred language first, fall back to English
    if (lang && lang !== 'English') {
      const [preferred] = await pool.execute(
        `SELECT * FROM reports ${where} AND lang = ? ORDER BY created_at DESC`,
        [...params, lang]
      );
      if (preferred.length) return res.json({ success: true, content: preferred });
    }

    // Fallback: English
    const [content] = await pool.execute(
      `SELECT * FROM reports ${where} AND lang = 'English' ORDER BY created_at DESC`,
      params
    );
    return res.json({ success: true, content });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// POST /api/content  — Admin creates content
const createContent = async (req, res) => {
  const { type, title, content, lang } = req.body;
  const valid_types = ['safety_tip', 'positive_statement', 'dgms_guideline'];
  const valid_langs = ['English', 'Hindi', 'Tamil', 'Telugu', 'Odia'];

  if (!type || !content)
    return res.status(400).json({ success: false, message: 'Type and content required.' });
  if (!valid_types.includes(type))
    return res.status(400).json({ success: false, message: 'Invalid type.' });

  try {
    const [result] = await pool.execute(
      `INSERT INTO reports (user_id, type, title, content, lang) VALUES (?, ?, ?, ?, ?)`,
      [req.user.id, type, title || '', content, lang || 'English']
    );
    return res.status(201).json({ success: true, message: 'Content created.', report_id: result.insertId });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// DELETE /api/content/:id  — Admin removes content
const deleteContent = async (req, res) => {
  try {
    await pool.execute('UPDATE reports SET is_active = FALSE WHERE report_id = ?', [req.params.id]);
    return res.json({ success: true, message: 'Content removed.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// GET /api/content/stats  — Admin dashboard numbers
const getStats = async (req, res) => {
  try {
    const [[workers]]   = await pool.execute(`SELECT COUNT(*) AS n FROM user WHERE role='worker' AND is_active=TRUE`);
    const [[openRep]]   = await pool.execute(`SELECT COUNT(*) AS n FROM incident_report WHERE status='OPEN'`);
    const [[activeSOS]] = await pool.execute(`SELECT COUNT(*) AS n FROM sos_alert WHERE status='ACTIVE'`);
    const [[totalInc]]  = await pool.execute(`SELECT COUNT(*) AS n FROM incident_report`);
    return res.json({
      success: true,
      stats: {
        active_workers: workers.n,
        open_reports:   openRep.n,
        active_sos:     activeSOS.n,
        total_incidents: totalInc.n,
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// GET /api/content/notifications  — Get my unread notifications
const getNotifications = async (req, res) => {
  try {
    const [notifs] = await pool.execute(
      `SELECT * FROM notification WHERE user_id = ? ORDER BY created_at DESC LIMIT 20`,
      [req.user.id]
    );
    await pool.execute(
      'UPDATE notification SET is_read = TRUE WHERE user_id = ?', [req.user.id]
    );
    return res.json({ success: true, notifications: notifs });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

module.exports = { getContent, createContent, deleteContent, getStats, getNotifications };
