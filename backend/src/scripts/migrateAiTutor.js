import 'dotenv/config';
import { pool } from '../config/db.js';
import { ensureAiTutorTables } from '../services/aiTutorSchemaService.js';

async function run() {
  try {
    await ensureAiTutorTables();
    console.log('Đã khởi tạo/kiểm tra thành công 3 bảng Gia sư AI trong MySQL.');
  } finally {
    await pool.end();
  }
}

run().catch((err) => {
  console.error('Migration thất bại:', err);
  process.exit(1);
});
