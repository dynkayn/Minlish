import { useState, useEffect } from "react";
import api from "../api/client";
import { useAuth } from "../context/AuthContext.jsx";
import "./Page.css";

const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"];

export default function Profile() {
  const { user, updateProfileLocal } = useAuth();
  const [name, setName] = useState("");
  const [goal, setGoal] = useState("");
  const [level, setLevel] = useState("A2");
  const [dailyNewWords, setDailyNewWords] = useState(10);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    if (user) {
      setName(user.name || "");
      setGoal(user.goal || "");
      setLevel(user.level || "A2");
      setDailyNewWords(user.dailyNewWords ?? 10);
    }
  }, [user]);

  const save = async (e) => {
    e.preventDefault();
    setErr("");
    setMsg("");
    try {
      const { data } = await api.put("/users/me", { name, goal, level, dailyNewWords: Number(dailyNewWords) });
      updateProfileLocal(data.profile);
      setMsg("Đã lưu.");
    } catch (ex) {
      setErr(ex.response?.data?.error?.message || "Lỗi lưu");
    }
  };

  return (
    <div>
      <h1 className="page-title">Hồ sơ</h1>
      <p className="page-desc">Mục tiêu học và CEFR</p>
      {err && (
        <p className="form-error" role="alert">
          {err}
        </p>
      )}
      {msg && <p style={{ color: "var(--accent)" }}>{msg}</p>}
      <form onSubmit={save} className="card" style={{ display: "grid", gap: "0.85rem", maxWidth: 420 }}>
        <label>
          <span style={{ color: "var(--muted)", fontSize: "0.85rem" }}>Tên</span>
          <input value={name} onChange={(e) => setName(e.target.value)} required style={{ width: "100%", padding: "0.5rem" }} />
        </label>
        <label>
          <span style={{ color: "var(--muted)", fontSize: "0.85rem" }}>Mục tiêu (IELTS, TOEIC, General…)</span>
          <input value={goal} onChange={(e) => setGoal(e.target.value)} style={{ width: "100%", padding: "0.5rem" }} />
        </label>
        <label>
          <span style={{ color: "var(--muted)", fontSize: "0.85rem" }}>Trình độ CEFR</span>
          <select value={level} onChange={(e) => setLevel(e.target.value)} style={{ width: "100%", padding: "0.5rem" }}>
            {LEVELS.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span style={{ color: "var(--muted)", fontSize: "0.85rem" }}>Từ mới tối đa mỗi ngày</span>
          <input
            type="number"
            min={1}
            max={100}
            value={dailyNewWords}
            onChange={(e) => setDailyNewWords(e.target.value)}
            style={{ width: "100%", padding: "0.5rem" }}
          />
        </label>
        <button type="submit" className="btn btn-accent">
          Lưu hồ sơ
        </button>
      </form>
    </div>
  );
}
