import app from './app.js';
import { env, validateEnv } from './config/env.js';
import { ensureAiTutorTables } from './services/aiTutorSchemaService.js';
import { ensurePlatformTables } from './services/platformSchemaService.js';

validateEnv();

try {
  await ensureAiTutorTables();
} catch (err) {
  console.warn('[WARN] Không thể tự động khởi tạo bảng Gia sư AI:', err.message);
}

try {
  await ensurePlatformTables();
} catch (err) {
  console.warn('[WARN] Không thể tự động khởi tạo bảng Checkpoint / Audit Log:', err.message);
}

app.listen(env.port, () => {
  console.log(`Server API đang chạy tại http://localhost:${env.port}`);
});
