// src/controllers/reportController.js
const { pool } = require('../config/db');

let incidentCounter = 8800;
async function nextReportNumber() {
  const [r] = await pool.execute('SELECT COUNT(*) AS n FROM incident_report');
  return `#INC-${8800 + r[0].n + 1}`;
}

// POST /api/reports  — Worker submits hazard report
const create = async (req, res) => {
  const { description, location, severity } = req.body;
  if (!description || !severity)
    return res.status(400).json({ success: false, message: 'Description and severity required.' });

  try {
    const [result] = await pool.execute(
      `INSERT INTO incident_report (user_id, description, location, severity)
       VALUES (?, ?, ?, ?)`,
      [req.user.id, description, location || '', severity]
    );

    // Notify supervisor
    const [workerRows] = await pool.execute(
      `SELECT u.name, u.supervisor_id FROM user u WHERE u.user_id = ?`, [req.user.id]
    );
    const worker = workerRows[0];
    if (worker?.supervisor_id) {
      await pool.execute(
        `INSERT INTO notification (user_id, report_id, message) VALUES (?, ?, ?)`,
        [
          worker.supervisor_id,
          result.insertId,
          `⚠️ Hazard reported by ${worker.name}: ${description.slice(0, 60)}...`
        ]
      );
    }

    return res.status(201).json({
      success: true,
      message: 'Incident report submitted.',
      report_id: result.insertId,
    });
  } catch (err) {
    console.error('createReport:', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// GET /api/reports  — filtered by role
const getAll = async (req, res) => {
  try {
    let query = `
      SELECT ir.*, u.name AS reporter_name, u.role AS reporter_role
      FROM incident_report ir
      JOIN user u ON ir.user_id = u.user_id`;
    const params = [];

    if (req.user.role === 'worker') {
      query += ' WHERE ir.user_id = ?';
      params.push(req.user.id);
    }
    query += ' ORDER BY ir.created_at DESC LIMIT 50';

    const [reports] = await pool.execute(query, params);
    return res.json({ success: true, reports });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// PATCH /api/reports/:id/status  — Supervisor updates status
const updateStatus = async (req, res) => {
  const { status } = req.body;
  const valid = ['OPEN', 'ACKNOWLEDGED', 'RESOLVED'];
  if (!valid.includes(status))
    return res.status(400).json({ success: false, message: 'Invalid status.' });

  try {
    await pool.execute(
      'UPDATE incident_report SET status = ? WHERE report_id = ?',
      [status, req.params.id]
    );
    return res.json({ success: true, message: 'Status updated.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

module.exports = { create, getAll, updateStatus };
