import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api/client";
import "./Page.css";

export default function Sets() {
  const [sets, setSets] = useState([]);
  const [err, setErr] = useState("");

  const load = async () => {
    try {
      const { data } = await api.get("/sets");
      setSets(data.sets || []);
    } catch (e) {
      setErr(e.response?.data?.error?.message || "Không tải được danh sách");
    }
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <div>
      <h1 className="page-title">Bộ từ của tôi</h1>
      <p className="page-desc">Tạo bộ, thêm từ, nhập/xuất CSV</p>
      <Link to="/sets/new" className="btn btn-accent" style={{ textDecoration: "none", display: "inline-block", marginBottom: "1rem" }}>
        + Bộ từ mới
      </Link>
      {err && (
        <p className="form-error" role="alert">
          {err}
        </p>
      )}
      <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
        {sets.map((s) => (
          <li key={s.id} className="card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "1rem", flexWrap: "wrap" }}>
            <div>
              <strong>{s.title}</strong>
              {s.tags?.length > 0 && (
                <div style={{ marginTop: "0.35rem", fontSize: "0.85rem", color: "var(--muted)" }}>
                  {s.tags.join(", ")}
                </div>
              )}
            </div>
            <Link to={`/sets/${s.id}`} className="btn" style={{ textDecoration: "none" }}>
              Mở
            </Link>
          </li>
        ))}
      </ul>
      {!err && sets.length === 0 && <p style={{ color: "var(--muted)" }}>Chưa có bộ từ nào.</p>}
    </div>
  );
}
