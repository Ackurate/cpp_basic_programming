# C++ Basic Programming — Nền tảng Học Lý thuyết Lập trình C++ Tích hợp AI

Website hỗ trợ học lý thuyết lập trình C++ căn bản tích hợp **Gia sư AI (Google Gemini / NVIDIA NIM)**, **trực quan hóa thuật toán từng bước**, hệ thống **câu hỏi kiểm tra cuối bài (checkpoint)**, **trắc nghiệm theo chương**, **theo dõi tiến độ học tập** và **trang quản trị (CMS) kèm nhật ký kiểm toán bất biến (Audit Log)**.

---

## Mục lục

- [Tính năng nổi bật](#tính-năng-nổi-bật)
- [Nội dung giáo trình](#nội-dung-giáo-trình)
- [Công nghệ sử dụng](#công-nghệ-sử-dụng)
- [Cấu trúc thư mục](#cấu-trúc-thư-mục)
- [Yêu cầu hệ thống](#yêu-cầu-hệ-thống)
- [Hướng dẫn cài đặt & cấu hình](#hướng-dẫn-cài-đặt--cấu-hình)
- [Tài khoản mẫu](#tài-khoản-mẫu)
- [Cấu hình biến môi trường](#cấu-hình-biến-môi-trường)
- [Cấu hình nhà cung cấp AI](#cấu-hình-nhà-cung-cấp-ai)
- [Các lệnh hữu ích](#các-lệnh-hữu-ích)
- [Tổng quan API](#tổng-quan-api)
- [Xử lý sự cố thường gặp](#xử-lý-sự-cố-thường-gặp)

---

## Tính năng nổi bật

### Dành cho Học viên
- **Giáo trình C++ bài bản**: 7 chương với 52 bài học Markdown hỗ trợ bảng (GFM), công thức toán học (KaTeX) và tô sáng cú pháp C++ (Highlight.js).
- **Trực quan hóa thuật toán tương tác**: Minh họa từng bước cho mảng (`Array`), vòng lặp (`Loop`), sắp xếp (`Sorting`), ngăn xếp đệ quy (`Recursion Stack`) và cây/đồ thị (`Tree/Graph`).
- **Câu hỏi Checkpoint & Trắc nghiệm chương**: Kiểm tra nhanh cuối mỗi bài học và làm bài thi trắc nghiệm theo từng chương, kèm chấm điểm và giải thích chi tiết.
- **Trợ lý AI ngữ cảnh**: Hỏi đáp trực tiếp trong bài học và xem giải thích sau khi nộp bài kiểm tra.
- **Gia sư AI chuyên biệt (`/ai-tutor`)**: Hỗ trợ 3 chế độ — Hỏi đáp (`qa`), Luyện bài tập code/debug/trace output (`exercise`) có gợi ý từng bước và chấm bài, Lập kế hoạch học tập (`study_plan`).
- **Bảng điều khiển tiến độ**: Theo dõi tỷ lệ hoàn thành bài học và lịch sử điểm kiểm tra.

### Dành cho Quản trị viên (`/admin`)
- **Tổng quan & Thống kê AI**: Xem số liệu chương trình học và thống kê lượt tương tác AI.
- **Quản lý nội dung (CMS)**: Thêm, sửa, xóa chương học, bài học và ngân hàng câu hỏi.
- **Audit Log bất biến**: Bảng `audit_logs` được bảo vệ bằng database trigger chống `UPDATE`/`DELETE`, ghi nhận hoạt động xác thực, học tập, kiểm tra, AI và quản trị.

### Bảo mật & Độ tin cậy
- Xác thực JWT (có hỗ trợ thu hồi token khi đăng xuất) và mã hóa mật khẩu bằng `bcrypt`.
- Giới hạn tần suất request (Rate Limiting) cho đăng nhập, đăng ký và các endpoint AI.
- Thiết lập các HTTP Security Headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`, `Content-Security-Policy`).
- Kiểm tra an toàn nội dung Markdown (sanitization với `rehype-sanitize`).

---

## Nội dung giáo trình

| Chương | Chủ đề |
| :--- | :--- |
| **Chương 1** | Tổng quan về ngôn ngữ lập trình C++ (giải thuật, cấu trúc chương trình, nhập/xuất, kiểu dữ liệu, biến, hằng, biểu thức) |
| **Chương 2** | Các cấu trúc điều khiển (`if`/`if-else`, `switch`, `goto`, `for`, `while`, `do-while`, `break`, `continue`) |
| **Chương 3** | Dữ liệu kiểu mảng (mảng một chiều, mảng hai chiều và các bài toán ứng dụng) |
| **Chương 4** | Dữ liệu kiểu chuỗi (nhập/xuất, sao chép, ghép nối, so sánh, biến đổi, đo độ dài) |
| **Chương 5** | Con trỏ, hàm và đệ quy (cấp phát động, truyền tham số, nạp chồng hàm, ngăn xếp đệ quy) |
| **Chương 6** | Dữ liệu kiểu cấu trúc (`struct`, mảng cấu trúc, bài toán phân số, sách thư viện, sinh viên) |
| **Chương 7** | Tập tin (`File` văn bản, tập tin nhị phân, đọc/ghi/sao chép dữ liệu) |

---

## Công nghệ sử dụng

- **Frontend**: React 18, Vite 5, Tailwind CSS 4, Radix UI, Framer Motion, Lucide React, React Router 6, Axios, React Markdown (`remark-gfm`, `remark-math`, `rehype-katex`, `rehype-highlight`, `rehype-sanitize`).
- **Backend**: Node.js (ES Modules), Express 4, `mysql2`, `jsonwebtoken`, `bcrypt`, `cors`, `dotenv`, `openai` SDK (tương thích NVIDIA NIM) & native `fetch` (Google Gemini REST API).
- **Cơ sở dữ liệu**: MariaDB 10.4+ (khuyến nghị) hoặc MySQL, bộ mã ký tự `utf8mb4_unicode_ci`.
- **Kiểm thử Backend**: Node.js built-in test runner (`node --test`).

---

## Cấu trúc thư mục

```text
cpp_basic_programming/
├── backend/
│   ├── src/
│   │   ├── config/          # Cấu hình env, database pool, AI client (Gemini / NVIDIA NIM)
│   │   ├── controllers/     # Xử lý logic các endpoint API
│   │   ├── data/            # Kịch bản trực quan hóa thuật toán
│   │   ├── middleware/      # Xác thực JWT, rate limit, xử lý lỗi
│   │   ├── routes/          # Định tuyến RESTful API
│   │   ├── scripts/         # Script seed dữ liệu & migration Gia sư AI
│   │   ├── services/        # Business logic, parser giáo trình, schema & audit log
│   │   ├── app.js           # Khởi tạo ứng dụng Express & middleware
│   │   └── server.js        # Điểm vào khởi động server
│   ├── tests/               # Unit tests (node --test)
│   ├── .env.example         # Mẫu biến môi trường cho Backend
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/      # UI components, AI Tutor, MarkdownRenderer, Visualization
│   │   ├── context/         # AuthContext quản lý phiên đăng nhập
│   │   ├── lib/             # Tiện ích dùng chung
│   │   ├── pages/           # Trang public, auth, student và admin
│   │   ├── services/        # Axios API client
│   │   ├── utils/           # Hàm sanitize Markdown an toàn
│   │   ├── App.jsx          # Khai báo routes ứng dụng
│   │   └── main.jsx
│   ├── .env.example         # Mẫu biến môi trường cho Frontend
│   ├── vite.config.js
│   └── package.json
├── database/
│   ├── schema.sql           # Lược đồ cơ sở dữ liệu + triggers Audit Log
│   ├── 1.1_...md -> 7.7_...md  # 52 bài học lý thuyết định dạng Markdown
│   └── quiz_1.md -> quiz_7.md  # 7 bộ câu hỏi trắc nghiệm theo chương
└── README.md
```

---

## Yêu cầu hệ thống

- **Node.js**: Khuyến nghị **v18+** (hoặc LTS mới hơn; dự án tương thích tốt với Node.js v20/v22/v24).
- **npm**: Đi kèm với Node.js.
- **Cơ sở dữ liệu**: **MariaDB 10.4+** (ví dụ qua XAMPP, Laragon hoặc Docker).
- **API Key AI** *(tùy chọn khi chỉ xem giáo trình/làm quiz, bắt buộc khi dùng Trợ lý AI & Gia sư AI)*:
  - **Google Gemini API Key** (từ Google AI Studio — *khuyến nghị vì độ trễ thấp*), **hoặc**
  - **NVIDIA NIM API Key** (từ NVIDIA Build).

---

## Hướng dẫn cài đặt & cấu hình

### Bước 1: Clone repository

```bash
git clone https://github.com/Ackurate/cpp_basic_programming.git
cd cpp_basic_programming
```

### Bước 2: Khởi tạo cơ sở dữ liệu

Đảm bảo dịch vụ MariaDB/MySQL đang chạy, sau đó import file [`database/schema.sql`](database/schema.sql).

**Cách 1 — Dùng dòng lệnh (`mysql` CLI):**

```bash
mysql -u root -p < database/schema.sql
```

**Cách 2 — Dùng phpMyAdmin / MySQL Workbench / DBeaver:**

- Mở file `database/schema.sql` và chạy toàn bộ script.
- Script sẽ tự tạo database `cpp_basic_programming` (chuẩn `utf8mb4_unicode_ci`), các bảng (`users`, `chapters`, `lessons`, `questions`, `lesson_progress`, `lesson_questions`, `quiz_results`, `ai_chat_logs`, `ai_tutor_sessions`, `ai_tutor_messages`, `ai_tutor_exercises`, `audit_logs`) và 2 trigger bảo vệ `audit_logs`.

> **Lưu ý tương thích MariaDB / MySQL 8**: File `database/schema.sql` và `platformSchemaService.js` sử dụng cú pháp `CREATE TRIGGER IF NOT EXISTS` và `ALTER TABLE ... ADD COLUMN IF NOT EXISTS` (được hỗ trợ đầy đủ trên MariaDB). Nếu bạn dùng **MySQL 8**, hãy xóa từ khóa `IF NOT EXISTS` ở các câu lệnh `CREATE TRIGGER` / `ADD COLUMN` tương ứng nếu gặp lỗi cú pháp.

### Bước 3: Cài đặt & cấu hình Backend

```bash
cd backend
npm install
```

Tạo file `.env` từ mẫu [`.env.example`](backend/.env.example):

- **Windows (PowerShell):**
  ```powershell
  Copy-Item .env.example .env
  ```
- **macOS / Linux (Bash):**
  ```bash
  cp .env.example .env
  ```

Mở `backend/.env` và cập nhật tối thiểu các thông số kết nối DB, `JWT_SECRET` và API Key AI (chi tiết xem mục [Cấu hình biến môi trường](#cấu-hình-biến-môi-trường)).

Ví dụ tạo chuỗi `JWT_SECRET` ngẫu nhiên an toàn:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

### Bước 4: Nạp dữ liệu mẫu (Seed Data)

Vẫn trong thư mục `backend/`, chạy:

```bash
npm run seed
```

Script [`backend/src/scripts/seed.js`](backend/src/scripts/seed.js) sẽ tự động:
1. Kiểm tra/tạo các bảng bổ sung (`lesson_questions`, `audit_logs` + triggers).
2. Tạo 2 tài khoản mẫu (nếu chưa tồn tại).
3. Đồng bộ **7 chương**, **52 bài học**, **kịch bản trực quan hóa**, **câu hỏi checkpoint cuối bài** và **ngân hàng câu hỏi trắc nghiệm** từ thư mục `database/`.

Script hỗ trợ chạy lại nhiều lần (idempotent) mà không làm trùng dữ liệu.

### Bước 5: Cài đặt & cấu hình Frontend

Mở một terminal mới tại thư mục gốc của dự án:

```bash
cd frontend
npm install
```

Tạo file `.env` từ mẫu [`.env.example`](frontend/.env.example):

- **Windows (PowerShell):**
  ```powershell
  Copy-Item .env.example .env
  ```
- **macOS / Linux (Bash):**
  ```bash
  cp .env.example .env
  ```

Mặc định `frontend/.env` có nội dung:

```env
VITE_API_BASE_URL=http://localhost:5000/api
```

Hãy thay đổi giá trị này nếu Backend của bạn chạy ở host hoặc port khác.

### Bước 6: Khởi động ứng dụng

Chạy song song Backend và Frontend trên **2 cửa sổ terminal riêng biệt**:

**Terminal 1 — Backend (port `5000`):**
```bash
cd backend
npm run dev
```

**Terminal 2 — Frontend (port `5173`):**
```bash
cd frontend
npm run dev
```

Sau khi cả hai server chạy thành công:
- **Frontend**: `http://localhost:5173`
- **Backend API**: `http://localhost:5000/api`
- **Kiểm tra trạng thái Backend**: `http://localhost:5000/api/health`

*(Khi Backend khởi động, server sẽ tự động kiểm tra và tạo các bảng Gia sư AI, bảng Checkpoint và Audit Log nếu còn thiếu.)*

---

## Tài khoản mẫu

Sau khi chạy `npm run seed`, bạn có thể đăng nhập bằng 2 tài khoản sau:

| Vai trò | Email | Mật khẩu mặc định |
| :--- | :--- | :--- |
| **Quản trị viên (`admin`)** | `admin@cpp-learn.local` | `Admin@123` |
| **Học viên (`student`)** | `student@cpp-learn.local` | `Student@123` |

> Bạn có thể tùy chỉnh mật khẩu trước khi seed bằng biến môi trường `SEED_ADMIN_PASSWORD` và `SEED_STUDENT_PASSWORD`. Khi triển khai lên môi trường thực tế (production), hãy **đổi ngay** mật khẩu của các tài khoản mặc định này.

---

## Cấu hình biến môi trường

### Backend (`backend/.env`)

| Biến | Bắt buộc | Mặc định | Mô tả |
| :--- | :---: | :--- | :--- |
| `PORT` | Không | `5000` | Cổng chạy server Express |
| `DB_HOST` | Không | `localhost` | Host của MariaDB/MySQL |
| `DB_PORT` | Không | `3306` | Cổng của MariaDB/MySQL |
| `DB_USER` | Không | `root` | Tên đăng nhập DB |
| `DB_PASSWORD` | Tùy DB | *(rỗng)* | Mật khẩu đăng nhập DB |
| `DB_NAME` | Có | `cpp_basic_programming` | Tên cơ sở dữ liệu |
| `JWT_SECRET` | **Có** | — | Khóa bí mật ký JWT (nên dài ≥ 32 ký tự ngẫu nhiên) |
| `JWT_EXPIRES_IN` | Không | `7d` | Thời hạn hiệu lực của JWT |
| `CORS_ORIGIN` | Không | `http://localhost:5173` | Origin Frontend được phép gọi API |
| `AI_PROVIDER` | Không | `auto` | Nhà cung cấp AI: `auto` \| `gemini` \| `nvidia` |
| `GEMINI_API_KEY` | Tùy chọn | — | API Key Google AI Studio / Gemini |
| `GEMINI_MODEL` | Không | `gemini-3.5-flash-lite` | Model Gemini sử dụng |
| `GEMINI_BASE_URL` | Không | *(trống)* | Override endpoint Gemini REST API nếu cần |
| `NVIDIA_API_KEY` | Tùy chọn | — | API Key NVIDIA NIM |
| `NVIDIA_BASE_URL` | Không | `https://integrate.api.nvidia.com/v1` | Base URL tương thích OpenAI của NVIDIA NIM |
| `NVIDIA_MODEL` | Không | `meta/llama-3.1-70b-instruct` | Model NVIDIA NIM sử dụng |
| `AI_ENABLE_THINKING` | Không | `false` | Bật/tắt chế độ reasoning/thinking (`true`/`false`) |
| `NVIDIA_ENABLE_THINKING` | Không | `false` | Alias tương thích để bật thinking cho model NVIDIA |
| `TRUST_PROXY` | Không | `false` | Đặt `true` nếu Backend chạy sau reverse proxy (Nginx, Cloudflare...) |
| `RATE_LIMIT_DISABLED` | Không | `false` | Đặt `true` chỉ khi cần tắt rate limit trong môi trường test cục bộ |
| `SEED_ADMIN_PASSWORD` | Không | `Admin@123` | Mật khẩu tài khoản admin khi chạy `npm run seed` |
| `SEED_STUDENT_PASSWORD` | Không | `Student@123` | Mật khẩu tài khoản student khi chạy `npm run seed` |

### Frontend (`frontend/.env`)

| Biến | Bắt buộc | Mặc định | Mô tả |
| :--- | :---: | :--- | :--- |
| `VITE_API_BASE_URL` | Không | `http://localhost:5000/api` | URL gốc của Backend REST API |

---

## Cấu hình nhà cung cấp AI

Hệ thống hỗ trợ song song **Google Gemini** và **NVIDIA NIM**, chọn qua biến `AI_PROVIDER` trong `backend/.env`:

- `AI_PROVIDER=auto` *(mặc định)*: Ưu tiên dùng `gemini` nếu có `GEMINI_API_KEY`; nếu không sẽ tự chuyển sang `nvidia`.
- `AI_PROVIDER=gemini`: Chỉ dùng Google Gemini native REST API (tự động fallback giữa Developer API và Vertex Express endpoint khi cần).
- `AI_PROVIDER=nvidia`: Chỉ dùng NVIDIA NIM qua OpenAI SDK ở chế độ streaming để tránh ngắt kết nối chờ (idle timeout).

> **Lưu ý về độ trễ**: Mặc định hệ thống tắt chế độ *thinking/reasoning* (`AI_ENABLE_THINKING=false`) trên các model hỗ trợ (`gemini-3*`, `gemini-2.5*`, `nemotron-3*`) để phản hồi nhanh và ổn định khi chấm bài hoặc hỏi đáp trên web.

---

## Các lệnh hữu ích

### Backend (`/backend`)

| Lệnh | Chức năng |
| :--- | :--- |
| `npm run dev` | Chạy server ở chế độ phát triển (`node --watch src/server.js`) |
| `npm start` | Chạy server ở chế độ thông thường / production |
| `npm run seed` | Nạp/cập nhật tài khoản mẫu, chương, bài học, checkpoint và quiz từ `database/` |
| `npm run migrate:ai-tutor` | Chủ động kiểm tra/khởi tạo 3 bảng Gia sư AI trong DB |
| `npm test` | Chạy bộ unit test Backend (`node --test tests/*.test.js`) |

### Frontend (`/frontend`)

| Lệnh | Chức năng |
| :--- | :--- |
| `npm run dev` | Khởi động Vite dev server (mặc định `http://localhost:5173`) |
| `npm run build` | Build bản production vào thư mục `frontend/dist/` |
| `npm run preview` | Chạy thử bản build production cục bộ |

---

## Tổng quan API

| Nhóm route | Prefix | Mô tả |
| :--- | :--- | :--- |
| Health check | `GET /api/health` | Kiểm tra trạng thái hoạt động của server |
| Public | `/api/public/*` | Lấy dữ liệu tổng quan trang chủ |
| Xác thực | `/api/auth/*` | Đăng ký, đăng nhập, đăng xuất, lấy thông tin người dùng (`/me`) |
| Học tập | `/api/dashboard`, `/api/chapters`, `/api/lessons/:id` | Tiến độ, danh sách chương, nội dung bài học, nộp checkpoint & hoàn thành bài |
| Kiểm tra chương | `/api/quizzes/*` | Lấy đề thi chương, nộp bài, xem lại kết quả |
| Trợ lý AI | `/api/ai/*` | Hỏi đáp theo ngữ cảnh bài học/quiz, lịch sử AI, gửi đánh giá hữu ích |
| Gia sư AI | `/api/ai/tutor/*` | Quản lý phiên chat, gửi tin nhắn, tạo/gợi ý/nộp bài tập, lập kế hoạch học |
| Quản trị (Admin) | `/api/admin/*` | CRUD chương, bài học, câu hỏi; thống kê AI; xem Audit Logs |

---

## Xử lý sự cố thường gặp

- **`Thiếu biến môi trường bắt buộc trong .env: JWT_SECRET`**: Kiểm tra bạn đã tạo file `backend/.env` từ `backend/.env.example` và điền giá trị cho `JWT_SECRET`, `DB_NAME` chưa.
- **Không kết nối được cơ sở dữ liệu**: Xác nhận dịch vụ MariaDB/MySQL đang chạy, kiểm tra lại `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` và chắc chắn đã import `database/schema.sql`.
- **Lỗi cú pháp SQL `IF NOT EXISTS` khi dùng MySQL 8**: Cú pháp `ADD COLUMN IF NOT EXISTS` và `CREATE TRIGGER IF NOT EXISTS` dành cho MariaDB; hãy dùng MariaDB 10.4+ hoặc điều chỉnh câu lệnh tương ứng cho MySQL 8.
- **Lỗi CORS trên trình duyệt**: Đảm bảo `CORS_ORIGIN` trong `backend/.env` khớp chính xác với URL Frontend (ví dụ `http://localhost:5173`, không có dấu `/` ở cuối).
- **Tính năng AI báo lỗi `AI_NOT_CONFIGURED`**: Cần khai báo ít nhất `GEMINI_API_KEY` hoặc `NVIDIA_API_KEY` trong `backend/.env` rồi khởi động lại Backend.
- **Không đăng nhập được tài khoản mẫu**: Đảm bảo đã chạy `npm run seed` trong thư mục `backend/`.
- **Cổng `5000` hoặc `5173` đang bị chiếm**: Đổi `PORT` trong `backend/.env` (kèm cập nhật `VITE_API_BASE_URL` trong `frontend/.env`), hoặc đổi `server.port` trong `frontend/vite.config.js` (kèm cập nhật `CORS_ORIGIN` trong `backend/.env`).
