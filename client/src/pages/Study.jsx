import { useCallback, useEffect, useState, useRef } from "react";
import api from "../api/client";
import "./Page.css";
import "./Study.css";

export default function Study() {
  const [sets, setSets] = useState([]);
  const [setId, setSetId] = useState("");
  const [card, setCard] = useState(null);
  const [stats, setStats] = useState({ dueReviews: 0, newWordsLeft: 0 });
  const [flipped, setFlipped] = useState(false);
  const [msg, setMsg] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const { data } = await api.get("/sets");
        setSets(data.sets || []);
        if (data.sets?.[0]) setSetId(data.sets[0].id);
      } catch {
        /* ignore */
      }
    })();
  }, []);

  const loadNext = useCallback(async () => {
    setLoading(true);
    setFlipped(false);
    setMsg("");
    try {
      const qs = setId ? `?setId=${encodeURIComponent(setId)}` : "";
      const { data } = await api.get(`/review/next${qs}`);
      setCard(data.card);
      setStats(data.stats || {});
      if (!data.card) setMsg(data.message || "Không có thẻ nào.");
    } catch (e) {
      setMsg(e.response?.data?.error?.message || "Lỗi");
    } finally {
      setLoading(false);
    }
  }, [setId]);

  useEffect(() => {
    loadNext();
  }, [loadNext]);

  const submit = useCallback(
    async (rating) => {
      if (!card) return;
      try {
        await api.post("/review/answer", { wordId: card.wordId, rating });
        await loadNext();
      } catch (e) {
        setMsg(e.response?.data?.error?.message || "Gửi đánh giá lỗi");
      }
    },
    [card, loadNext]
  );

  const flippedRef = useRef(flipped);
  flippedRef.current = flipped;

  useEffect(() => {
    const onKey = (e) => {
      if (!card || loading) return;
      if (e.code === "Space") {
        e.preventDefault();
        setFlipped((f) => !f);
      }
      if (flippedRef.current) {
        if (e.key === "1") submit("again");
        if (e.key === "2") submit("hard");
        if (e.key === "3") submit("good");
        if (e.key === "4") submit("easy");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [card, loading, submit]);

  return (
    <div>
      <h1 className="page-title">Học flashcard</h1>
      <div className="card" style={{ display: "flex", gap: "1rem", alignItems: "end", flexWrap: "wrap" }}>
        <label>
          <span style={{ color: "var(--muted)", fontSize: "0.85rem", display: "block" }}>Chọn bộ từ</span>
          <select
            value={setId}
            onChange={(e) => setSetId(e.target.value)}
            style={{ minWidth: 260, padding: "0.5rem" }}
          >
            <option value="">Tất cả bộ</option>
            {sets.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className="btn" onClick={loadNext}>
          Làm mới
        </button>
      </div>
      <p className="page-desc">
        Ôn: <strong>{stats.dueReviews ?? 0}</strong> · Từ mới còn lại (ước lượng):{" "}
        <strong>{stats.newWordsLeft ?? 0}</strong>
      </p>
      {msg && <p style={{ color: "var(--muted)" }}>{msg}</p>}
      {loading && <p style={{ color: "var(--muted)" }}>Đang tải…</p>}
      {card && !loading && (
        <div className="study-wrap">
          <div
            className={`flashcard ${flipped ? "flipped" : ""}`}
            role="button"
            tabIndex={0}
            aria-label={flipped ? "Mặt sau thẻ, nhấn Space để lật" : "Mặt trước thẻ, nhấn Space để lật"}
            onClick={() => setFlipped(!flipped)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                setFlipped(!flipped);
              }
            }}
          >
            <div className="flashcard-inner">
              <div className="flashcard-face front">
                <span className="badge">{card.isNew ? "Mới" : "Ôn"}</span>
                <h2 className="term">{card.term}</h2>
                {card.pronunciation && (
                  <p className="pron">{card.pronunciation}</p>
                )}
                <button
                  type="button"
                  className="btn btn-accent"
                  style={{ marginTop: "1rem" }}
                  onClick={(e) => {
                    e.stopPropagation();
                    setFlipped(true);
                  }}
                >
                  Xem nghĩa
                </button>
                <p className="hint">Hoặc nhấn thẻ / Space để lật</p>
              </div>
              <div className="flashcard-face back">
                <p className="meaning">{card.meaning}</p>
                {card.example && <blockquote className="example">{card.example}</blockquote>}
              </div>
            </div>
          </div>
          {flipped && (
            <div className="rating-bar" role="group" aria-label="Đánh giá mức nhớ">
              <button type="button" className="rate again" onClick={() => submit("again")}>
                Một lần nữa <kbd>1</kbd>
              </button>
              <button type="button" className="rate hard" onClick={() => submit("hard")}>
                Khó <kbd>2</kbd>
              </button>
              <button type="button" className="rate good" onClick={() => submit("good")}>
                Tốt <kbd>3</kbd>
              </button>
              <button type="button" className="rate easy" onClick={() => submit("easy")}>
                Dễ <kbd>4</kbd>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
