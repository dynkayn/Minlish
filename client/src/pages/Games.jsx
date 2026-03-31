import { useEffect, useMemo, useState, useCallback } from "react";
import api from "../api/client";
import "./Page.css";

export default function Games() {
  const [sets, setSets] = useState([]);
  const [setId, setSetId] = useState("");
  const [tab, setTab] = useState("match");

  const [terms, setTerms] = useState([]);
  const [meanings, setMeanings] = useState([]);
  const [matched, setMatched] = useState(new Set());
  const [score, setScore] = useState(0);
  const [dragTermId, setDragTermId] = useState(null);

  const [fb, setFb] = useState(null);
  const [fbPick, setFbPick] = useState("");
  const [fbResult, setFbResult] = useState("");

  const [anagram, setAnagram] = useState(null);
  const [anagramInput, setAnagramInput] = useState("");
  const [anagramMsg, setAnagramMsg] = useState("");

  const [pic, setPic] = useState(null);
  const [picPick, setPicPick] = useState("");
  const [picMsg, setPicMsg] = useState("");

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

  const startMatch = async () => {
    if (!setId) return;
    const { data } = await api.post("/games/match", { setId });
    setTerms(data.terms || []);
    setMeanings(data.meanings || []);
    setMatched(new Set());
    setScore(0);
    setDragTermId(null);
  };

  const tryPair = useCallback(
    (tid, mid) => {
      if (!tid || !mid) return;
      if (matched.has(tid)) return;
      if (tid === mid) {
        setMatched((m) => new Set([...m, tid]));
        setScore((s) => s + 10);
      } else {
        setScore((s) => Math.max(0, s - 2));
      }
      setDragTermId(null);
    },
    [matched]
  );

  const loadFill = async () => {
    if (!setId) return;
    setFbResult("");
    setFbPick("");
    const { data } = await api.post("/games/fillblank", { setId });
    setFb(data);
  };

  const submitFill = async () => {
    if (!fb) return;
    const ok = fbPick === fb.answer;
    setFbResult(ok ? "Đúng!" : `Sai — đáp án: ${fb.answer}`);
    if (ok) {
      await api.post("/games/score", { gameType: "fillblank", setId, score: 15 });
    }
  };

  const pushMatchScore = async () => {
    if (!setId || score <= 0) return;
    await api.post("/games/score", { gameType: "match", setId, score });
  };

  const loadAnagram = async () => {
    if (!setId) return;
    setAnagramMsg("");
    setAnagramInput("");
    const { data } = await api.post("/games/anagram", { setId });
    setAnagram(data);
  };

  const checkAnagram = async () => {
    if (!setId || !anagram?.wordId) return;
    const { data } = await api.post("/games/anagram/check", {
      setId,
      wordId: anagram.wordId,
      answer: anagramInput,
    });
    if (data.correct) {
      setAnagramMsg("Đúng!");
      await api.post("/games/score", { gameType: "anagram", setId, score: 12 });
    } else {
      setAnagramMsg(`Sai — đáp án: ${data.answer}`);
    }
  };

  const loadPicture = async () => {
    setPicMsg("");
    setPicPick("");
    const { data } = await api.get("/games/picture");
    setPic(data);
  };

  const checkPicture = async () => {
    if (!pic?.visual) return;
    const { data } = await api.post("/games/picture/check", { visual: pic.visual, answer: picPick });
    if (data.correct) {
      setPicMsg("Đúng!");
      await api.post("/games/score", { gameType: "picture", setId: setId || sets?.[0]?.id, score: 8 });
    } else {
      setPicMsg(`Sai — đáp án: ${data.answer}`);
    }
  };

  const termsById = useMemo(() => new Map(terms.map((t) => [t.id, t.text])), [terms]);

  return (
    <div>
      <h1 className="page-title">Trò chơi</h1>
      <p className="page-desc">Ghép nghĩa (kéo-thả) · Điền từ · Xếp chữ · Đoán hình</p>

      <div className="card" style={{ display: "flex", flexWrap: "wrap", gap: "1rem", alignItems: "end" }}>
        <label>
          <span style={{ color: "var(--muted)", fontSize: "0.85rem", display: "block" }}>Bộ từ</span>
          <select value={setId} onChange={(e) => setSetId(e.target.value)} style={{ minWidth: 200, padding: "0.5rem" }}>
            {sets.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title}
              </option>
            ))}
          </select>
        </label>
        <div className="btn-row" style={{ margin: 0 }}>
          <button type="button" className={tab === "match" ? "btn btn-accent" : "btn"} onClick={() => setTab("match")}>
            Ghép cặp
          </button>
          <button type="button" className={tab === "fillblank" ? "btn btn-accent" : "btn"} onClick={() => setTab("fillblank")}>
            Điền từ
          </button>
          <button type="button" className={tab === "anagram" ? "btn btn-accent" : "btn"} onClick={() => setTab("anagram")}>
            Xếp chữ
          </button>
          <button type="button" className={tab === "picture" ? "btn btn-accent" : "btn"} onClick={() => setTab("picture")}>
            Đoán hình
          </button>
        </div>
      </div>

      {tab === "match" && (
        <div className="card">
          <div className="btn-row" style={{ marginTop: 0 }}>
            <button type="button" className="btn btn-accent" onClick={startMatch}>
              Ván mới
            </button>
            <button type="button" className="btn" onClick={pushMatchScore}>
              Lưu điểm ({score})
            </button>
          </div>
          <p style={{ color: "var(--muted)" }}>
            Kéo thẻ <strong>từ</strong> sang <strong>nghĩa</strong>. Đúng +10, sai −2. Điểm: {score}
          </p>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
            <div>
              <h3 style={{ fontSize: "0.9rem", color: "var(--muted)" }}>Từ</h3>
              {terms.map((t) => (
                <div
                  key={t.id}
                  className="btn"
                  draggable={!matched.has(t.id)}
                  onDragStart={() => setDragTermId(t.id)}
                  onDragEnd={() => setDragTermId(null)}
                  style={{
                    display: "block",
                    width: "100%",
                    marginBottom: "0.35rem",
                    opacity: matched.has(t.id) ? 0.35 : 1,
                    borderColor: dragTermId === t.id ? "var(--accent)" : undefined,
                    cursor: matched.has(t.id) ? "not-allowed" : "grab",
                    userSelect: "none",
                  }}
                  aria-label={`Kéo từ ${t.text}`}
                >
                  {t.text}
                </div>
              ))}
            </div>
            <div>
              <h3 style={{ fontSize: "0.9rem", color: "var(--muted)" }}>Nghĩa</h3>
              {meanings.map((m) => (
                <div
                  key={m.id}
                  className="btn"
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => tryPair(dragTermId, m.id)}
                  style={{
                    display: "block",
                    width: "100%",
                    marginBottom: "0.35rem",
                    textAlign: "left",
                    opacity: matched.has(m.id) ? 0.35 : 1,
                    borderStyle: "dashed",
                  }}
                  aria-label={`Thả vào nghĩa: ${m.text}`}
                >
                  {m.text}
                </div>
              ))}
            </div>
          </div>
          {matched.size > 0 && (
            <p style={{ color: "var(--muted)", marginTop: "0.75rem", fontSize: "0.9rem" }}>
              Đã ghép: {Array.from(matched).map((id) => termsById.get(id)).filter(Boolean).join(", ")}
            </p>
          )}
        </div>
      )}

      {tab === "fillblank" && (
        <div className="card">
          <div className="btn-row" style={{ marginTop: 0 }}>
            <button type="button" className="btn btn-accent" onClick={loadFill}>
              Câu mới
            </button>
          </div>
          {fb && (
            <>
              <p style={{ fontSize: "1.1rem" }}>{fb.sentence}</p>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
                {fb.choices.map((c) => (
                  <button
                    key={c}
                    type="button"
                    className="btn"
                    style={{ borderColor: fbPick === c ? "var(--accent)" : undefined }}
                    onClick={() => setFbPick(c)}
                  >
                    {c}
                  </button>
                ))}
              </div>
              <button type="button" className="btn btn-accent" style={{ marginTop: "0.75rem" }} onClick={submitFill}>
                Kiểm tra
              </button>
              {fbResult && <p style={{ marginTop: "0.75rem" }}>{fbResult}</p>}
            </>
          )}
        </div>
      )}

      {tab === "anagram" && (
        <div className="card">
          <div className="btn-row" style={{ marginTop: 0 }}>
            <button type="button" className="btn btn-accent" onClick={loadAnagram}>
              Từ mới
            </button>
          </div>
          {anagram && (
            <>
              <p style={{ fontSize: "1.4rem", letterSpacing: "0.15em", fontFamily: "monospace" }}>{anagram.scrambled}</p>
              <p style={{ color: "var(--muted)", fontSize: "0.9rem" }}>Gợi ý: {anagram.hint}</p>
              <input
                value={anagramInput}
                onChange={(e) => setAnagramInput(e.target.value)}
                placeholder="Nhập từ đúng"
                style={{ width: "100%", padding: "0.5rem", marginTop: "0.5rem" }}
              />
              <button type="button" className="btn btn-accent" style={{ marginTop: "0.75rem" }} onClick={checkAnagram}>
                Kiểm tra
              </button>
              {anagramMsg && <p style={{ marginTop: "0.75rem" }}>{anagramMsg}</p>}
            </>
          )}
        </div>
      )}

      {tab === "picture" && (
        <div className="card">
          <div className="btn-row" style={{ marginTop: 0 }}>
            <button type="button" className="btn btn-accent" onClick={loadPicture}>
              Câu mới
            </button>
          </div>
          {pic && (
            <>
              <p style={{ fontSize: "3rem", margin: "0.5rem 0" }} aria-label="Hình minh họa">
                {pic.visual}
              </p>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
                {pic.choices.map((c) => (
                  <button
                    key={c}
                    type="button"
                    className="btn"
                    style={{ borderColor: picPick === c ? "var(--accent)" : undefined }}
                    onClick={() => setPicPick(c)}
                  >
                    {c}
                  </button>
                ))}
              </div>
              <button type="button" className="btn btn-accent" style={{ marginTop: "0.75rem" }} onClick={checkPicture}>
                Kiểm tra
              </button>
              {picMsg && <p style={{ marginTop: "0.75rem" }}>{picMsg}</p>}
            </>
          )}
        </div>
      )}
    </div>
  );
}
