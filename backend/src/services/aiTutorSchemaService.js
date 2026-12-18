import { pool } from '../config/db.js';

let initialized = false;
let initPromise = null;

const STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS ai_tutor_sessions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    title VARCHAR(200) NOT NULL,
    mode ENUM('qa', 'exercise', 'study_plan') NOT NULL DEFAULT 'qa',
    chapter_id INT NULL,
    lesson_id INT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_tutor_sessions_user (user_id, updated_at),
    CONSTRAINT fk_tutor_session_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_tutor_session_chapter FOREIGN KEY (chapter_id) REFERENCES chapters(id) ON DELETE SET NULL,
    CONSTRAINT fk_tutor_session_lesson FOREIGN KEY (lesson_id) REFERENCES lessons(id) ON DELETE SET NULL
  ) ENGINE=InnoDB`,
  `CREATE TABLE IF NOT EXISTS ai_tutor_messages (
    id INT AUTO_INCREMENT PRIMARY KEY,
    session_id INT NOT NULL,
    role ENUM('user', 'assistant') NOT NULL,
    content LONGTEXT NOT NULL,
    message_type ENUM('chat', 'exercise_prompt', 'exercise_review', 'study_plan') NOT NULL DEFAULT 'chat',
    metadata JSON NULL,
    is_helpful TINYINT(1) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_tutor_messages_session (session_id, id),
    CONSTRAINT fk_tutor_message_session FOREIGN KEY (session_id) REFERENCES ai_tutor_sessions(id) ON DELETE CASCADE
  ) ENGINE=InnoDB`,
  `CREATE TABLE IF NOT EXISTS ai_tutor_exercises (
    id INT AUTO_INCREMENT PRIMARY KEY,
    session_id INT NOT NULL,
    user_id INT NOT NULL,
    chapter_id INT NULL,
    difficulty ENUM('easy', 'medium', 'hard') NOT NULL DEFAULT 'medium',
    exercise_type ENUM('coding', 'debug', 'trace_output') NOT NULL DEFAULT 'coding',
    title VARCHAR(255) NOT NULL,
    prompt_md LONGTEXT NOT NULL,
    hints_json JSON NULL,
    revealed_hints INT NOT NULL DEFAULT 0,
    latest_submission LONGTEXT NULL,
    latest_feedback_md LONGTEXT NULL,
    status ENUM('assigned', 'submitted', 'passed', 'needs_work') NOT NULL DEFAULT 'assigned',
    score DECIMAL(4, 2) NULL,
    attempts INT NOT NULL DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_tutor_exercises_session (session_id, id),
    INDEX idx_tutor_exercises_user (user_id, status),
    CONSTRAINT fk_tutor_exercise_session FOREIGN KEY (session_id) REFERENCES ai_tutor_sessions(id) ON DELETE CASCADE,
    CONSTRAINT fk_tutor_exercise_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_tutor_exercise_chapter FOREIGN KEY (chapter_id) REFERENCES chapters(id) ON DELETE SET NULL
  ) ENGINE=InnoDB`,
];

/**
 * Ensures the AI Tutor tables exist in MySQL in an idempotent manner.
 */
export async function ensureAiTutorTables() {
  if (initialized) return;
  if (!initPromise) {
    initPromise = (async () => {
      for (const sql of STATEMENTS) {
        await pool.execute(sql);
      }
      initialized = true;
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  await initPromise;
}
