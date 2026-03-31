import { parse } from "csv-parse/sync";
import * as XLSX from "xlsx";
import { VocabSet } from "../models/Set.js";
import { Word } from "../models/Word.js";

const CSV_COLUMNS = [
  "Word",
  "Pronunciation",
  "Meaning",
  "Example",
  "Collocations",
  "RelatedWords",
  "Notes",
];

export async function importCsv(req, res, next) {
  try {
    const { setId } = req.params;
    const set = await VocabSet.findById(setId);
    if (!set) {
      return res.status(404).json({ error: { code: "NOT_FOUND", message: "Set not found" } });
    }
    if (set.ownerId.toString() !== req.userId) {
      return res.status(403).json({ error: { code: "FORBIDDEN", message: "Not your set" } });
    }
    if (!req.file || !req.file.buffer) {
      return res.status(400).json({ error: { code: "VALIDATION", message: "File CSV/Excel required" } });
    }

    const filename = (req.file.originalname || "").toLowerCase();
    const isXlsx = filename.endsWith(".xlsx") || filename.endsWith(".xls");

    let records = [];
    if (isXlsx) {
      const wb = XLSX.read(req.file.buffer, { type: "buffer" });
      const sheetName = wb.SheetNames[0];
      const sheet = wb.Sheets[sheetName];
      // rows as objects with headers from first row
      records = XLSX.utils.sheet_to_json(sheet, { defval: "" });
    } else {
      const text = req.file.buffer.toString("utf8");
      records = parse(text, {
        columns: true,
        skip_empty_lines: true,
        trim: true,
        relax_column_count: true,
      });
    }

    let importedCount = 0;
    const errors = [];

    for (let i = 0; i < records.length; i++) {
      const row = records[i];
      const term = row.Word ?? row.word;
      const meaning = row.Meaning ?? row.meaning;
      if (!term || !meaning) {
        errors.push({ row: i + 2, message: "Word and Meaning required" });
        continue;
      }
      await Word.create({
        setId: set._id,
        term: String(term).trim(),
        pronunciation: row.Pronunciation ?? row.pronunciation ?? "",
        meaning: String(meaning).trim(),
        example: row.Example ?? row.example ?? "",
        collocations: row.Collocations ?? row.collocations ?? "",
        relatedWords: row.RelatedWords ?? row.relatedWords ?? "",
        notes: row.Notes ?? row.notes ?? "",
      });
      importedCount++;
    }

    res.json({ importedCount, errors: errors.length ? errors : undefined });
  } catch (e) {
    next(e);
  }
}

export async function exportCsv(req, res, next) {
  try {
    const { setId } = req.params;
    const set = await VocabSet.findById(setId);
    if (!set) {
      return res.status(404).json({ error: { code: "NOT_FOUND", message: "Set not found" } });
    }
    if (set.ownerId.toString() !== req.userId) {
      return res.status(403).json({ error: { code: "FORBIDDEN", message: "Not your set" } });
    }
    const words = await Word.find({ setId: set._id }).sort({ createdAt: 1 });

    const escape = (v) => {
      const s = String(v ?? "");
      if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
      return s;
    };

    const header = CSV_COLUMNS.join(",");
    const lines = [header];
    for (const w of words) {
      lines.push(
        [
          escape(w.term),
          escape(w.pronunciation),
          escape(w.meaning),
          escape(w.example),
          escape(w.collocations),
          escape(w.relatedWords),
          escape(w.notes),
        ].join(",")
      );
    }

    const body = lines.join("\n");
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="minlish-${setId}.csv"`);
    res.send(body);
  } catch (e) {
    next(e);
  }
}
