// src/controllers/checklistController.js
const { pool } = require('../config/db');
const { translate } = require('@vitalets/google-translate-api');

// Language code map
const LANG_CODES = {
  English: 'en',
  Hindi:   'hi',
  Tamil:   'ta',
  Telugu:  'te',
  Odia:    'or',
};

// Translate text to all 5 languages
const translateAll = async (text) => {
  const results = { English: text };
  const langs = ['Hindi', 'Tamil', 'Telugu', 'Odia'];
  for (const lang of langs) {
    try {
      const res = await translate(text, { to: LANG_CODES[lang] });
      results[lang] = res.text;
    } catch (err) {
      console.log(`Translate error (${lang}):`, err.message);
      results[lang] = text; // fallback to English
    }
  }
  return results;
};

// GET /api/checklist — Worker gets their role-based tasks
const getMyChecklist = async (req, res) => {
  const { id, role } = req.user;
  const today = new Date().toISOString().split('T')[0];

  try {
    const [userRows] = await pool.execute(
      'SELECT job_role, preferred_lang FROM user WHERE user_id = ?', [id]
    );
    const jobRole  = userRows[0]?.job_role    || 'General';
    const userLang = userRows[0]?.preferred_lang || 'English';

    const [tasks] = await pool.execute(
      `SELECT c.*,
              CASE WHEN c.completed_by = ? AND c.completion_date = ? THEN TRUE ELSE FALSE END AS is_done
       FROM checklist c
       WHERE (
         c.role_target = 'all'
         OR c.role_target = ?
         OR c.role_target = ?
       )
       AND c.lang = ?
       AND (c.shift_target = 'All' OR c.shift_target IS NULL)
       ORDER BY c.checklist_id`,
      [id, today, role, jobRole, userLang]
    );

    const total     = tasks.length;
    const completed = tasks.filter(t => t.is_done).length;
    return res.json({
      success: true,
      date: today,
      progress: { completed, total, percentage: total ? Math.round((completed / total) * 100) : 0 },
      tasks,
    });
  } catch (err) {
    console.error('getMyChecklist:', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// POST /api/checklist/:id/complete — Toggle task done/undone
const toggleTask = async (req, res) => {
  const workerId = req.user.id;
  const taskId   = parseInt(req.params.id);
  const today    = new Date().toISOString().split('T')[0];

  try {
    // Get the English version of this task (base task)
    const [rows] = await pool.execute(
      'SELECT * FROM checklist WHERE checklist_id = ?', [taskId]
    );
    if (!rows.length) return res.status(404).json({ success: false, message: 'Task not found.' });

    const task      = rows[0];
    const alreadyDone = task.completed_by === workerId &&
                        String(task.completion_date).split('T')[0] === today;

    if (alreadyDone) {
      // Unmark all language versions of this task
      await pool.execute(
        `UPDATE checklist SET task_status='PENDING', completed_by=NULL, completion_date=NULL
         WHERE task_group_id = ?`, [task.task_group_id]
      );
      return res.json({ success: true, is_done: false });
    } else {
      // Mark done all language versions
      await pool.execute(
        `UPDATE checklist SET task_status='COMPLETED', completed_by=?, completion_date=?
         WHERE task_group_id = ?`, [workerId, today, task.task_group_id]
      );
      return res.json({ success: true, is_done: true });
    }
  } catch (err) {
    console.error('toggleTask:', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// POST /api/checklist — Admin creates task (auto-translates to all languages)
const createTask = async (req, res) => {
  const { task_description, role_target, shift_target } = req.body;
  if (!task_description)
    return res.status(400).json({ success: false, message: 'Task description required.' });

  try {
    // Translate to all languages
    const translated = await translateAll(task_description);

    // Generate a unique group id to link all language versions
    const task_group_id = Date.now();

    // Insert one row per language
    const langs = ['English', 'Hindi', 'Tamil', 'Telugu', 'Odia'];
    for (const lang of langs) {
      await pool.execute(
        `INSERT INTO checklist (task_description, task_status, role_target, shift_target, created_by, lang, task_group_id)
         VALUES (?, 'PENDING', ?, ?, ?, ?, ?)`,
        [
          translated[lang],
          role_target  || 'all',
          shift_target || 'All',
          req.user.id,
          lang,
          task_group_id,
        ]
      );
    }

    return res.status(201).json({ success: true, message: 'Task created in all languages.' });
  } catch (err) {
    console.error('createTask:', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// DELETE /api/checklist/:id — Admin deletes task (all language versions)
const deleteTask = async (req, res) => {
  try {
    const [rows] = await pool.execute(
      'SELECT task_group_id FROM checklist WHERE checklist_id = ?', [req.params.id]
    );
    if (!rows.length) return res.status(404).json({ success: false, message: 'Task not found.' });

    // Delete all language versions
    await pool.execute(
      'DELETE FROM checklist WHERE task_group_id = ?', [rows[0].task_group_id]
    );
    return res.json({ success: true, message: 'Task deleted.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// GET /api/checklist/all — Admin/Supervisor view all tasks (English only)
const getAllTasks = async (req, res) => {
  try {
    const [tasks] = await pool.execute(
      `SELECT c.*, u.name AS created_by_name
       FROM checklist c
       JOIN user u ON c.created_by = u.user_id
       WHERE c.lang = 'English'
       ORDER BY c.task_group_id DESC, c.created_at DESC`
    );
    return res.json({ success: true, tasks });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// GET /api/checklist/workers-progress — Supervisor
const getWorkersProgress = async (req, res) => {
  const today = new Date().toISOString().split('T')[0];
  try {
    const [rows] = await pool.execute(
      `SELECT u.user_id, u.name, u.preferred_lang, u.job_role,
              COUNT(DISTINCT c.task_group_id) AS total,
              SUM(CASE WHEN c.completed_by = u.user_id AND c.completion_date = ? THEN 1 ELSE 0 END) AS completed
       FROM user u
       LEFT JOIN checklist c ON (c.role_target = 'all' OR c.role_target = u.job_role)
         AND c.lang = u.preferred_lang
       WHERE u.role = 'worker' AND u.is_active = TRUE
       GROUP BY u.user_id`,
      [today]
    );
    const result = rows.map(r => ({
      ...r,
      percentage: r.total ? Math.round((r.completed / r.total) * 100) : 0,
    }));
    return res.json({ success: true, workers: result });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

module.exports = { getMyChecklist, toggleTask, createTask, deleteTask, getAllTasks, getWorkersProgress };