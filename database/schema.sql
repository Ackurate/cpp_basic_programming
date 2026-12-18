CREATE DATABASE IF NOT EXISTS cpp_basic_programming
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE cpp_basic_programming;

-- 1. Bảng người dùng
CREATE TABLE users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('student', 'admin') DEFAULT 'student',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 2. Bảng chương học
CREATE TABLE chapters (
  id INT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(200) NOT NULL,
  description TEXT NULL,
  order_index INT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 3. Bảng bài học nhỏ (Markdown)
CREATE TABLE lessons (
  id INT AUTO_INCREMENT PRIMARY KEY,
  chapter_id INT NOT NULL,
  title VARCHAR(200) NOT NULL,
  content_md LONGTEXT NOT NULL,
  visualization_type VARCHAR(50) NULL,
  visualization_data JSON NULL,
  order_index INT NOT NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_lessons_chapter FOREIGN KEY (chapter_id) REFERENCES chapters(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 4. Bảng ngân hàng câu hỏi
CREATE TABLE questions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  chapter_id INT NOT NULL,
  question_text TEXT NOT NULL,
  option_a TEXT NOT NULL,
  option_b TEXT NOT NULL,
  option_c TEXT NOT NULL,
  option_d TEXT NOT NULL,
  correct_option ENUM('A', 'B', 'C', 'D') NOT NULL,
  explanation TEXT NOT NULL,
  difficulty ENUM('easy', 'medium', 'hard') DEFAULT 'medium',
  CONSTRAINT fk_questions_chapter FOREIGN KEY (chapter_id) REFERENCES chapters(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 5. Bảng tiến độ học bài
CREATE TABLE lesson_progress (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  lesson_id INT NOT NULL,
  score DECIMAL(4, 2) NULL,
  correct_count INT NULL,
  total_questions INT NULL,
  completed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_user_lesson (user_id, lesson_id),
  CONSTRAINT fk_progress_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_progress_lesson FOREIGN KEY (lesson_id) REFERENCES lessons(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 5b. Bảng câu hỏi kiểm tra cuối bài học (Checkpoint)
CREATE TABLE IF NOT EXISTS lesson_questions (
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
) ENGINE=InnoDB;

-- 6. Bảng kết quả kiểm tra
CREATE TABLE quiz_results (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  chapter_id INT NOT NULL,
  score DECIMAL(4, 2) NOT NULL,
  correct_count INT NOT NULL,
  total_questions INT NOT NULL,
  user_answers JSON NOT NULL,
  submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_quiz_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_quiz_chapter FOREIGN KEY (chapter_id) REFERENCES chapters(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 7. Bảng nhật ký tương tác AI
CREATE TABLE ai_chat_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  context_type ENUM('lesson', 'quiz') NOT NULL,
  reference_id INT NOT NULL,
  user_prompt TEXT NOT NULL,
  ai_response LONGTEXT NOT NULL,
  model_used VARCHAR(100) NOT NULL,
  is_helpful TINYINT(1) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_ai_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Tạo chỉ mục (Index) tối ưu truy vấn phổ biến
CREATE INDEX idx_lessons_chapter ON lessons(chapter_id, order_index);
CREATE INDEX idx_questions_chapter ON questions(chapter_id);
CREATE INDEX idx_quiz_user_chapter ON quiz_results(user_id, chapter_id);
CREATE INDEX idx_ai_context ON ai_chat_logs(context_type, reference_id);

-- 8. Bảng phiên làm việc với Gia sư AI chuyên biệt
CREATE TABLE IF NOT EXISTS ai_tutor_sessions (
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
) ENGINE=InnoDB;

-- 9. Bảng tin nhắn hội thoại đa lượt với Gia sư AI
CREATE TABLE IF NOT EXISTS ai_tutor_messages (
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
) ENGINE=InnoDB;

-- 10. Bảng bài tập do Gia sư AI giao và bài làm của học viên
CREATE TABLE IF NOT EXISTS ai_tutor_exercises (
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
) ENGINE=InnoDB;

-- 11. Bảng nhật ký kiểm toán bất biến (Append-Only Audit Log)
CREATE TABLE IF NOT EXISTS audit_logs (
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
) ENGINE=InnoDB;

DELIMITER $$
CREATE TRIGGER IF NOT EXISTS trg_audit_logs_no_update
BEFORE UPDATE ON audit_logs
FOR EACH ROW
BEGIN
  SIGNAL SQLSTATE '45000'
    SET MESSAGE_TEXT = 'Audit logs are immutable and cannot be modified.';
END$$

CREATE TRIGGER IF NOT EXISTS trg_audit_logs_no_delete
BEFORE DELETE ON audit_logs
FOR EACH ROW
BEGIN
  SIGNAL SQLSTATE '45000'
    SET MESSAGE_TEXT = 'Audit logs are immutable and cannot be deleted.';
END$$
DELIMITER ;
