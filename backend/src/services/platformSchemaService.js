import { pool } from '../config/db.js';
import {
  hasEmbeddedLessonQuestions,
  splitLessonContentAndQuestions,
} from './lessonContentService.js';

let initialized = false;
let initPromise = null;

const TABLE_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS lesson_questions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    lesson_id INT NOT NULL,
    order_index INT NOT NULL,
    question_text TEXT NOT NULL,
    option_a TEXT NOT NULL,
    option_b TEXT NOT NULL,
    option_c TEXT NOT NULL,
    option_d TEXT NOT NULL,
    correct_option ENUM('A', 'B', 'C', 'D') NOT NULL,
    explanation TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_lesson_questions_lesson (lesson_id, order_index),
    CONSTRAINT fk_lesson_questions_lesson FOREIGN KEY (lesson_id) REFERENCES lessons(id) ON DELETE CASCADE
  ) ENGINE=InnoDB`,
  `ALTER TABLE lesson_progress
    ADD COLUMN IF NOT EXISTS score DECIMAL(4, 2) NULL,
    ADD COLUMN IF NOT EXISTS correct_count INT NULL,
    ADD COLUMN IF NOT EXISTS total_questions INT NULL`,
  `CREATE TABLE IF NOT EXISTS audit_logs (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NULL,
    actor_name VARCHAR(100) NULL,
    actor_email VARCHAR(150) NULL,
    actor_role ENUM('guest', 'student', 'admin', 'system') NOT NULL DEFAULT 'guest',
    action VARCHAR(80) NOT NULL,
    category ENUM('auth', 'learning', 'quiz', 'ai', 'admin', 'system') NOT NULL,
    target_type VARCHAR(50) NULL,
    target_id VARCHAR(64) NULL,
    summary VARCHAR(500) NOT NULL,
    details JSON NULL,
    http_method VARCHAR(10) NULL,
    endpoint VARCHAR(255) NULL,
    status_code SMALLINT UNSIGNED NULL,
    ip_address VARCHAR(64) NULL,
    user_agent VARCHAR(255) NULL,
    created_at TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP(3),
    INDEX idx_audit_created (created_at DESC, id DESC),
    INDEX idx_audit_user (user_id, created_at DESC),
    INDEX idx_audit_category (category, created_at DESC),
    INDEX idx_audit_action (action, created_at DESC),
    CONSTRAINT fk_audit_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
  ) ENGINE=InnoDB`,
];

const AUDIT_TRIGGERS = [
  {
    name: 'trg_audit_logs_no_update',
    sql: `CREATE TRIGGER trg_audit_logs_no_update
      BEFORE UPDATE ON audit_logs
      FOR EACH ROW
      BEGIN
        SIGNAL SQLSTATE '45000'
          SET MESSAGE_TEXT = 'Audit logs are immutable and cannot be modified.';
      END`,
  },
  {
    name: 'trg_audit_logs_no_delete',
    sql: `CREATE TRIGGER trg_audit_logs_no_delete
      BEFORE DELETE ON audit_logs
      FOR EACH ROW
      BEGIN
        SIGNAL SQLSTATE '45000'
          SET MESSAGE_TEXT = 'Audit logs are immutable and cannot be deleted.';
      END`,
  },
];

async function ensureAuditImmutabilityTriggers() {
  const [rows] = await pool.query(
    `SELECT TRIGGER_NAME
     FROM information_schema.TRIGGERS
     WHERE TRIGGER_SCHEMA = DATABASE() AND EVENT_OBJECT_TABLE = 'audit_logs'`
  );
  const existing = new Set(rows.map((r) => r.TRIGGER_NAME));

  for (const trigger of AUDIT_TRIGGERS) {
    if (!existing.has(trigger.name)) {
      await pool.query(trigger.sql);
    }
  }
}

async function backfillLessonQuestionsIfNeeded() {
  const [lessons] = await pool.query(
    `SELECT l.id, l.content_md
     FROM lessons l
     WHERE NOT EXISTS (
       SELECT 1 FROM lesson_questions lq WHERE lq.lesson_id = l.id
     )`
  );

  const candidates = lessons.filter((l) => hasEmbeddedLessonQuestions(l.content_md));
  if (candidates.length === 0) return;

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    for (const lesson of candidates) {
      const { theoryMd, checkpointQuestions } = splitLessonContentAndQuestions(lesson.content_md);
      if (theoryMd && theoryMd !== lesson.content_md) {
        await conn.execute('UPDATE lessons SET content_md = ? WHERE id = ?', [
          theoryMd,
          lesson.id,
        ]);
      }
      for (const q of checkpointQuestions) {
        await conn.execute(
          `INSERT INTO lesson_questions
            (lesson_id, order_index, question_text, option_a, option_b, option_c, option_d, correct_option, explanation)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            lesson.id,
            q.order_index,
            q.question_text,
            q.option_a,
            q.option_b,
            q.option_c,
            q.option_d,
            q.correct_option,
            q.explanation,
          ]
        );
      }
    }
    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

/**
 * Ensures `lesson_questions`, extended `lesson_progress` columns, immutable
 * `audit_logs` table + MariaDB triggers exist, and migrates any legacy
 * embedded lesson questions out of `lessons.content_md`.
 */
export async function ensurePlatformTables() {
  if (initialized) return;
  if (!initPromise) {
    initPromise = (async () => {
      for (const sql of TABLE_STATEMENTS) {
        await pool.query(sql);
      }
      await ensureAuditImmutabilityTriggers();
      await backfillLessonQuestionsIfNeeded();
      initialized = true;
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  await initPromise;
}
