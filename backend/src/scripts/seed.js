import path from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcrypt';
import { pool } from '../config/db.js';
import { ensurePlatformTables } from '../services/platformSchemaService.js';
import { loadAllSeedData } from '../services/seedParser.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATABASE_DIR = path.resolve(__dirname, '../../../database');

const DEMO_ACCOUNTS = [
  {
    full_name: 'Quản trị viên Hệ thống',
    email: 'admin@cpp-learn.local',
    password: process.env.SEED_ADMIN_PASSWORD || 'Admin@123',
    role: 'admin',
  },
  {
    full_name: 'Học viên Mẫu',
    email: 'student@cpp-learn.local',
    password: process.env.SEED_STUDENT_PASSWORD || 'Student@123',
    role: 'student',
  },
];

async function seedUsers(conn) {
  let created = 0;
  for (const acc of DEMO_ACCOUNTS) {
    const [existing] = await conn.execute('SELECT id FROM users WHERE email = ?', [acc.email]);
    if (existing.length === 0) {
      const hash = await bcrypt.hash(acc.password, 10);
      await conn.execute(
        'INSERT INTO users (full_name, email, password_hash, role) VALUES (?, ?, ?, ?)',
        [acc.full_name, acc.email, hash, acc.role]
      );
      created += 1;
    }
  }
  return created;
}

async function seedChapters(conn, chapters) {
  for (const ch of chapters) {
    await conn.execute(
      `INSERT INTO chapters (id, title, description, order_index)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         title = VALUES(title),
         description = VALUES(description),
         order_index = VALUES(order_index)`,
      [ch.id, ch.title, ch.description, ch.order_index]
    );
  }
  return chapters.length;
}

async function seedLessons(conn, lessons) {
  let inserted = 0;
  let updated = 0;
  let checkpointTotal = 0;

  for (const lesson of lessons) {
    const vizJson = lesson.visualization_data ? JSON.stringify(lesson.visualization_data) : null;
    const [existing] = await conn.execute(
      'SELECT id FROM lessons WHERE chapter_id = ? AND order_index = ?',
      [lesson.chapter_id, lesson.order_index]
    );

    let lessonId;
    if (existing.length > 0) {
      lessonId = existing[0].id;
      await conn.execute(
        `UPDATE lessons
         SET title = ?, content_md = ?, visualization_type = ?, visualization_data = ?
         WHERE id = ?`,
        [lesson.title, lesson.content_md, lesson.visualization_type, vizJson, lessonId]
      );
      updated += 1;
    } else {
      const [insertRes] = await conn.execute(
        `INSERT INTO lessons
          (chapter_id, title, content_md, visualization_type, visualization_data, order_index)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          lesson.chapter_id,
          lesson.title,
          lesson.content_md,
          lesson.visualization_type,
          vizJson,
          lesson.order_index,
        ]
      );
      lessonId = insertRes.insertId;
      inserted += 1;
    }

    await conn.execute('DELETE FROM lesson_questions WHERE lesson_id = ?', [lessonId]);
    const checkpointList = Array.isArray(lesson.checkpoint_questions)
      ? lesson.checkpoint_questions
      : [];
    for (const q of checkpointList) {
      await conn.execute(
        `INSERT INTO lesson_questions
          (lesson_id, order_index, question_text, option_a, option_b, option_c, option_d, correct_option, explanation)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          lessonId,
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
      checkpointTotal += 1;
    }
  }

  return { inserted, updated, checkpointTotal };
}

async function seedQuestions(conn, questions) {
  let inserted = 0;
  let updated = 0;

  for (const q of questions) {
    const [existing] = await conn.execute(
      'SELECT id FROM questions WHERE chapter_id = ? AND question_text = ? LIMIT 1',
      [q.chapter_id, q.question_text]
    );

    if (existing.length > 0) {
      await conn.execute(
        `UPDATE questions
         SET option_a = ?, option_b = ?, option_c = ?, option_d = ?,
             correct_option = ?, explanation = ?, difficulty = ?
         WHERE id = ?`,
        [
          q.option_a,
          q.option_b,
          q.option_c,
          q.option_d,
          q.correct_option,
          q.explanation,
          q.difficulty,
          existing[0].id,
        ]
      );
      updated += 1;
    } else {
      await conn.execute(
        `INSERT INTO questions
          (chapter_id, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, difficulty)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          q.chapter_id,
          q.question_text,
          q.option_a,
          q.option_b,
          q.option_c,
          q.option_d,
          q.correct_option,
          q.explanation,
          q.difficulty,
        ]
      );
      inserted += 1;
    }
  }

  return { inserted, updated };
}

async function main() {
  await ensurePlatformTables();
  const { chapters, lessons, questions } = loadAllSeedData(DATABASE_DIR);
  const conn = await pool.getConnection();

  try {
    await conn.beginTransaction();
    const createdUsers = await seedUsers(conn);
    const syncedChapters = await seedChapters(conn, chapters);
    const lessonStats = await seedLessons(conn, lessons);
    const questionStats = await seedQuestions(conn, questions);
    await conn.commit();

    console.log('Seed Data hoàn tất thành công:');
    console.log(`- Tài khoản mẫu tạo mới: ${createdUsers} (admin@cpp-learn.local / student@cpp-learn.local)`);
    console.log(`- Chương học đồng bộ: ${syncedChapters}`);
    console.log(`- Bài học: +${lessonStats.inserted} mới, ${lessonStats.updated} cập nhật (tổng ${lessons.length})`);
    console.log(`- Câu hỏi kiểm tra bài học (Checkpoint): ${lessonStats.checkpointTotal}`);
    console.log(`- Câu hỏi: +${questionStats.inserted} mới, ${questionStats.updated} cập nhật (tổng ${questions.length})`);
  } catch (err) {
    await conn.rollback();
    console.error('Lỗi khi chạy Seed Data:', err.message);
    process.exitCode = 1;
  } finally {
    conn.release();
    await pool.end();
  }
}

main();
