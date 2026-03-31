import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api/client";
import "./Page.css";

export default function Dashboard() {
  const [plan, setPlan] = useState(null);
  const [stats, setStats] = useState(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [p, s] = await Promise.all([
          api.get("/review/daily-plan"),
          api.get("/stats/summary"),
        ]);
        if (!cancelled) {
          setPlan(p.data);
          setStats(s.data);
        }
      } catch (e) {
        if (!cancelled) setErr(e.response?.data?.error?.message || "Lỗi tải dữ liệu");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div>
      <h1 className="page-title">Bảng điều khiển</h1>
      <p className="page-desc">Kế hoạch hôm nay và tiến độ học</p>
      {err && (
        <p className="form-error" role="alert">
          {err}
        </p>
      )}
      <div className="stat-grid" style={{ marginBottom: "1.5rem" }}>
        <div className="stat-box">
          <strong>{plan?.newWords ?? "—"}</strong>
          <span>Từ mới (ước lượng)</span>
        </div>
        <div className="stat-box">
          <strong>{plan?.dueReviews ?? "—"}</strong>
          <span>Ôn tập đến hạn</span>
        </div>
        <div className="stat-box">
          <strong>{stats?.streak ?? 0}</strong>
          <span>Streak (ngày)</span>
        </div>
        <div className="stat-box">
          <strong>{stats?.accuracy ?? 0}%</strong>
          <span>Độ chính xác</span>
        </div>
        <div className="stat-box">
          <strong>{stats?.totalWords ?? 0}</strong>
          <span>Tổng từ trong bộ</span>
        </div>
        <div className="stat-box">
          <strong>{stats?.totalXp ?? 0}</strong>
          <span>XP</span>
        </div>
      </div>
      <div className="card">
        <p style={{ margin: 0 }}>
          Mục tiêu từ mới mỗi ngày: <strong>{plan?.dailyNewWords ?? "—"}</strong>
        </p>
        <div className="btn-row">
          <Link to="/study" className="btn btn-accent" style={{ textDecoration: "none" }}>
            Bắt đầu học
          </Link>
          <Link to="/sets" className="btn" style={{ textDecoration: "none" }}>
            Quản lý bộ từ
          </Link>
        </div>
      </div>
    </div>
  );
}
