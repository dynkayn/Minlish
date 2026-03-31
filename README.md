# MinLish

Ứng dụng học từ vựng tiếng Anh (MERN): bộ từ, flashcard, **SM-2** spaced repetition, nhập/xuất CSV, trò chơi ghép nghĩa / điền từ, thống kê cơ bản.

## Cấu trúc

- `server/` — Express + Mongoose + JWT + bcrypt
- `client/` — React (Vite) + React Router

## Chạy nhanh (máy dev)

1. Cài **MongoDB** cục bộ hoặc dùng Docker chỉ cho Mongo:

   ```bash
   docker run -d -p 27017:27017 --name minlish-mongo mongo:7
   ```

2. Backend:

   ```bash
   cd server
   copy .env.example .env
   ```

   Trong `server/.env` **bắt buộc có** `JWT_SECRET` (chuỗi dài, ngẫu nhiên). Nếu thiếu, JWT sẽ lỗi *secretOrPrivateKey phải có giá trị* và không đăng ký/đăng nhập được. Code dev có secret mặc định, nhưng nên tự đặt trong `.env`.

   ```bash
   npm install
   npm run dev
   ```

3. Frontend (terminal khác):

   ```bash
   cd client
   npm install
   npm run dev
   ```

Mở http://localhost:5173 — API qua proxy tới `http://localhost:5000`.

## Docker Compose (API + web + Mongo)

Từ thư mục `minlish/`:

```bash
docker compose up --build
```

- Giao diện: http://localhost:5173 (nginx phục vụ SPA, `/api` proxy tới container `api`)
- API trực tiếp: http://localhost:5000

Đặt `JWT_SECRET` mạnh trong môi trường production.

## Dữ liệu mẫu (seed MongoDB)

1. Sửa nội dung trong `server/data/seed.json` (user, bộ từ, danh sách từ).
2. Chạy:

   ```bash
   cd server
   npm run seed
   ```

   Lần đầu: tạo user `demo@minlish.local` / `MinlishDemo123` (mặc định trong file).  
   Nếu user đã có: dùng `npm run seed -- --force` để **xóa** user đó cùng bộ từ/ôn tập liên quan rồi nạp lại.

   Mỗi lần seed sẽ thêm **4 bộ “200 từ lõi Core200”** (200 từ lấy từ `data/vocab200-lines.mjs`) **cộng** với các bộ trong `seed.json`.  
   Chỉ muốn **đúng 200 từ** (không nạp ví dụ IELTS trong `seed.json`): `npm run seed -- --force --only-200`

## CSV import

Header khuyến nghị:

`Word,Pronunciation,Meaning,Example,Collocations,RelatedWords,Notes`

## API chính

- `POST /api/auth/register`, `POST /api/auth/login`
- `GET/PUT /api/users/me`
- `GET/POST /api/sets`, `GET/PUT/DELETE /api/sets/:setId`
- `POST/PUT/DELETE /api/sets/:setId/words` (+ `wordId`)
- `POST /api/sets/:setId/import` (form field `file`), `GET /api/sets/:setId/export`
- `GET /api/review/daily-plan`, `GET /api/review/next`, `POST /api/review/answer` (`rating`: again|hard|good|easy hoặc `quality` 0–5)
- `GET /api/stats/summary`, `GET /api/stats/activity`
- `POST /api/games/match`, `POST /api/games/fillblank`, `POST /api/games/score`

## Báo cáo / đồ án

Kiến trúc 3 lớp, JWT, SM-2 ở backend, index MongoDB trên `reviews (userId, nextReviewAt)` và `users.email` (unique).
