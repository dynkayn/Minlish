import "dotenv/config";

/**
 * JWT yêu cầu secret — nếu không có .env, dev vẫn chạy với giá trị mặc định.
 * Production: bắt buộc đặt JWT_SECRET trong biến môi trường.
 */
function ensureJwtSecret() {
  const v = process.env.JWT_SECRET?.trim();
  if (v) return v;

  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "JWT_SECRET is required in production. Set JWT_SECRET in environment or server/.env"
    );
  }

  const fallback = "minlish-dev-only-change-me-not-for-production";
  process.env.JWT_SECRET = fallback;
  console.warn(
    "[MinLish] JWT_SECRET chưa được đặt — đang dùng secret mặc định cho dev.\n" +
      "          Tạo file server/.env và thêm: JWT_SECRET=một-chuỗi-dài-ngẫu-nhiên"
  );
  return fallback;
}

export const JWT_SECRET = ensureJwtSecret();
