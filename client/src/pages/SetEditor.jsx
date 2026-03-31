import { useEffect, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import api from "../api/client";
import "./Page.css";

const emptyWord = {
  term: "",
  pronunciation: "",
  meaning: "",
  example: "",
  collocations: "",
  relatedWords: "",
  notes: "",
};

export default function SetEditor() {
  const { setId } = useParams();
  const nav = useNavigate();
  const isNew = !setId || setId === "new";

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [tags, setTags] = useState("");
  const [words, setWords] = useState([]);
  const [form, setForm] = useState(emptyWord);
  const [editingId, setEditingId] = useState(null);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(!isNew);

  useEffect(() => {
    if (isNew) return;
    let cancelled = false;
    (async () => {
      try {
        const { data } = await api.get(`/sets/${setId}`);
        if (cancelled) return;
        setTitle(data.set.title);
        setDescription(data.set.description || "");
        setTags((data.set.tags || []).join(", "));
        setWords(data.words || []);
      } catch (e) {
        if (!cancelled) setErr(e.response?.data?.error?.message || "Không tải được bộ");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [setId, isNew]);

  const saveMeta = async (e) => {
    e.preventDefault();
    setErr("");
    try {
      const tagArr = tags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);
      if (isNew) {
        const { data } = await api.post("/sets", { title, description, tags: tagArr });
        nav(`/sets/${data.set.id}`, { replace: true });
      } else {
        await api.put(`/sets/${setId}`, { title, description, tags: tagArr });
      }
    } catch (e) {
      setErr(e.response?.data?.error?.message || "Lưu thất bại");
    }
  };

  const upsertWord = async (e) => {
    e.preventDefault();
    if (isNew) {
      setErr("Lưu bộ từ trước khi thêm từ");
      return;
    }
    setErr("");
    try {
      if (editingId) {
        const { data } = await api.put(`/sets/${setId}/words/${editingId}`, form);
        setWords((ws) => ws.map((w) => (w.id === editingId ? data.word : w)));
        setEditingId(null);
      } else {
        const { data } = await api.post(`/sets/${setId}/words`, form);
        setWords((w) => [...w, data.word]);
      }
      setForm(emptyWord);
    } catch (e) {
      setErr(e.response?.data?.error?.message || "Lưu từ thất bại");
    }
  };

  const removeWord = async (wordId) => {
    if (!confirm("Xóa từ này?")) return;
    try {
      await api.delete(`/sets/${setId}/words/${wordId}`);
      setWords((w) => w.filter((x) => x.id !== wordId));
    } catch (e) {
      setErr(e.response?.data?.error?.message || "Xóa thất bại");
    }
  };

  const onImport = async (e) => {
    const file = e.target.files?.[0];
    if (!file || isNew) return;
    const fd = new FormData();
    fd.append("file", file);
    try {
      const { data } = await api.post(`/sets/${setId}/import`, fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      const res = await api.get(`/sets/${setId}`);
      setWords(res.data.words || []);
      alert(`Đã nhập ${data.importedCount} dòng`);
    } catch (ex) {
      setErr(ex.response?.data?.error?.message || "Import lỗi");
    }
    e.target.value = "";
  };

  const exportCsv = async () => {
    if (isNew) return;
    try {
      const res = await api.get(`/sets/${setId}/export`, { responseType: "blob" });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement("a");
      a.href = url;
      a.download = `minlish-${setId}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (ex) {
      setErr(ex.response?.data?.error?.message || "Xuất CSV lỗi");
    }
  };

  const deleteSet = async () => {
    if (isNew) return;
    if (!confirm(`Xóa bộ "${title}"?\nToàn bộ từ trong bộ này sẽ bị xóa.`)) return;
    setErr("");
    try {
      await api.delete(`/sets/${setId}`);
      nav("/sets");
    } catch (e) {
      setErr(e.response?.data?.error?.message || "Xóa bộ thất bại");
    }
  };

  const deleteAllWords = async () => {
    if (isNew) return;
    if (words.length === 0) return;
    if (!confirm(`Xóa toàn bộ ${words.length} từ trong bộ "${title}"?`)) return;
    setErr("");
    try {
      const { data } = await api.delete(`/sets/${setId}/words`);
      setWords([]);
      setEditingId(null);
      setForm(emptyWord);
      alert(`Đã xóa ${data.deletedWords ?? 0} từ`);
    } catch (e) {
      setErr(e.response?.data?.error?.message || "Xóa toàn bộ từ thất bại");
    }
  };

  if (!isNew && loading) return <p style={{ color: "var(--muted)" }}>Đang tải…</p>;

  return (
    <div>
      <p style={{ marginBottom: "1rem" }}>
        <Link to="/sets" style={{ color: "var(--muted)" }}>
          ← Danh sách bộ
        </Link>
      </p>
      <h1 className="page-title">{isNew ? "Bộ từ mới" : "Sửa bộ từ"}</h1>
      {err && (
        <p className="form-error" role="alert">
          {err}
        </p>
      )}
      <form onSubmit={saveMeta} className="card" style={{ display: "grid", gap: "0.75rem" }}>
        <label>
          <span style={{ color: "var(--muted)", fontSize: "0.85rem" }}>Tiêu đề</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} required style={{ width: "100%", padding: "0.5rem" }} />
        </label>
        <label>
          <span style={{ color: "var(--muted)", fontSize: "0.85rem" }}>Mô tả</span>
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} style={{ width: "100%", padding: "0.5rem" }} />
        </label>
        <label>
          <span style={{ color: "var(--muted)", fontSize: "0.85rem" }}>Thẻ (cách nhau bởi dấu phẩy)</span>
          <input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="IELTS, Business" style={{ width: "100%", padding: "0.5rem" }} />
        </label>
        <button type="submit" className="btn btn-accent">
          Lưu thông tin bộ
        </button>
      </form>

      {!isNew && (
        <>
          <div className="btn-row" style={{ marginTop: "0.75rem" }}>
            <button type="button" className="btn btn-danger" onClick={deleteSet}>
              Xóa bộ từ
            </button>
            <button
              type="button"
              className="btn btn-danger"
              disabled={words.length === 0}
              onClick={deleteAllWords}
              title={words.length === 0 ? "Bộ này chưa có từ" : "Xóa toàn bộ từ trong bộ"}
            >
              Xóa tất cả từ
            </button>
          </div>
          <h2 style={{ fontSize: "1.15rem", marginTop: "1.5rem" }}>Thêm từ</h2>
          <form onSubmit={upsertWord} className="card" style={{ display: "grid", gap: "0.5rem" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "1rem" }}>
              <strong>{editingId ? "Đang sửa từ" : "Thêm từ mới"}</strong>
              {editingId && (
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setEditingId(null);
                    setForm(emptyWord);
                  }}
                >
                  Hủy sửa
                </button>
              )}
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.5rem" }}>
              <label>
                <span className="sr-only">Từ</span>
                <input required placeholder="Từ *" value={form.term} onChange={(f) => setForm({ ...form, term: f.target.value })} />
              </label>
              <input placeholder="Phiên âm" value={form.pronunciation} onChange={(f) => setForm({ ...form, pronunciation: f.target.value })} />
            </div>
            <textarea required placeholder="Nghĩa *" value={form.meaning} onChange={(f) => setForm({ ...form, meaning: f.target.value })} rows={2} />
            <textarea placeholder="Ví dụ" value={form.example} onChange={(f) => setForm({ ...form, example: f.target.value })} rows={2} />
            <button type="submit" className="btn btn-accent">
              {editingId ? "Lưu thay đổi" : "Thêm vào bộ"}
            </button>
          </form>

          <div className="btn-row">
            <label className="btn" style={{ cursor: "pointer" }}>
              Nhập CSV/Excel
              <input type="file" accept=".csv,.xlsx,.xls,text/csv" className="sr-only" onChange={onImport} />
            </label>
            <button type="button" className="btn" onClick={exportCsv}>
              Xuất CSV
            </button>
          </div>
          <p style={{ fontSize: "0.8rem", color: "var(--muted)" }}>
            CSV: Word,Pronunciation,Meaning,Example,Collocations,RelatedWords,Notes
          </p>

          <h2 style={{ fontSize: "1.15rem" }}>Danh sách từ ({words.length})</h2>
          <ul style={{ listStyle: "none", padding: 0 }}>
            {words.map((w) => (
              <li key={w.id} className="card" style={{ display: "flex", justifyContent: "space-between", gap: "1rem", alignItems: "start" }}>
                <div>
                  <strong>{w.term}</strong>{" "}
                  {w.pronunciation && <span style={{ color: "var(--muted)" }}>{w.pronunciation}</span>}
                  <div style={{ fontSize: "0.9rem", marginTop: "0.25rem" }}>{w.meaning}</div>
                </div>
                <div style={{ display: "flex", gap: "0.5rem" }}>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => {
                      setEditingId(w.id);
                      setForm({
                        term: w.term || "",
                        pronunciation: w.pronunciation || "",
                        meaning: w.meaning || "",
                        example: w.example || "",
                        collocations: w.collocations || "",
                        relatedWords: w.relatedWords || "",
                        notes: w.notes || "",
                      });
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                  >
                    Sửa
                  </button>
                  <button type="button" className="btn btn-danger" onClick={() => removeWord(w.id)}>
                    Xóa
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
