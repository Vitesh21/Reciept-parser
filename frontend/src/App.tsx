import { useMemo, useState } from "react";

type LineItem = { name: string; amount: number };
type Receipt = {
  id?: string;
  merchant: string;
  date: string;
  lineItems: LineItem[];
  total: number;
  rawText?: string;
  confidence?: number;
};

type ParseResult = Receipt & { notes?: string[] };
type ViewState = "upload" | "review" | "saved";

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:4000";

function emptyReceipt(): Receipt {
  return {
    merchant: "",
    date: "",
    lineItems: [{ name: "", amount: 0 }],
    total: 0,
  };
}

export default function App() {
  const [state, setState] = useState<ViewState>("upload");
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notes, setNotes] = useState<string[]>([]);
  const [receipt, setReceipt] = useState<Receipt>(emptyReceipt());
  const [savedReceipts, setSavedReceipts] = useState<Receipt[]>([]);
  const [loadingList, setLoadingList] = useState(false);

  const confidenceText = useMemo(() => {
    if (receipt.confidence === undefined) return "Unknown confidence";
    return `${Math.round(receipt.confidence * 100)}% confidence`;
  }, [receipt.confidence]);
  const hasSavableReceipt = useMemo(
    () => receipt.merchant.trim().length > 0 && Number.isFinite(receipt.total),
    [receipt.merchant, receipt.total],
  );

  const resetForNewReceipt = () => {
    setState("upload");
    setFile(null);
    setNotes([]);
    setReceipt(emptyReceipt());
    setError("");
  };

  const fetchReceipts = async () => {
    setLoadingList(true);
    try {
      const res = await fetch(`${API_BASE}/api/receipts`);
      if (!res.ok) return;
      const data = (await res.json()) as Receipt[];
      setSavedReceipts(data);
    } finally {
      setLoadingList(false);
    }
  };

  const handleParse = async () => {
    if (!file) {
      setError("Please choose a JPG or PNG receipt.");
      return;
    }
    setLoading(true);
    setError("");
    const formData = new FormData();
    formData.append("receipt", file);

    try {
      const res = await fetch(`${API_BASE}/api/parse-receipt`, {
        method: "POST",
        body: formData,
      });
      const data = (await res.json()) as ParseResult | { error: string; details?: string };
      if (!res.ok || "error" in data) {
        if ("error" in data) {
          const details = data.details ? ` (${data.details})` : "";
          throw new Error(`${data.error}${details}`);
        }
        throw new Error("Could not parse receipt.");
      }

      setReceipt({
        merchant: data.merchant,
        date: data.date,
        lineItems: data.lineItems.length > 0 ? data.lineItems : [{ name: "", amount: 0 }],
        total: data.total,
        rawText: data.rawText,
        confidence: data.confidence,
      });
      setNotes(data.notes ?? []);
      setState("review");
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Parsing failed.");
    } finally {
      setLoading(false);
    }
  };

  const updateLineItem = (index: number, key: keyof LineItem, value: string) => {
    setReceipt((prev) => {
      const next = [...prev.lineItems];
      next[index] = {
        ...next[index],
        [key]: key === "amount" ? Number(value) : value,
      };
      return { ...prev, lineItems: next };
    });
  };

  const saveReceipt = async () => {
    setLoading(true);
    setError("");
    try {
      const sanitizedReceipt: Receipt = {
        ...receipt,
        lineItems: receipt.lineItems.filter((item) => item.name.trim().length > 0),
      };
      const res = await fetch(`${API_BASE}/api/receipts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(sanitizedReceipt),
      });
      if (!res.ok) {
        const body = (await res.json()) as { error?: string; details?: string };
        const details = body.details ? ` (${body.details})` : "";
        throw new Error(`${body.error ?? "Save failed."}${details}`);
      }
      await fetchReceipts();
      setState("saved");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="container">
      <h1>Receipt Parser</h1>
      <p className="subtle">Upload, review AI extraction, correct, and save.</p>
      <div className="stepper" aria-label="Workflow steps">
        <span className={state === "upload" ? "step active" : "step"}>1. Upload</span>
        <span className={state !== "upload" ? "step active" : "step"}>2. Review</span>
        <span className={state === "saved" ? "step active" : "step"}>3. Saved</span>
      </div>

      {state === "upload" && (
        <section className="card">
          <h2>1) Upload receipt image</h2>
          <p className="subtle">Accepted formats: JPG, JPEG, PNG</p>
          <input
            type="file"
            accept="image/png,image/jpeg"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
          {file && <p className="subtle">Selected file: {file.name}</p>}
          <button onClick={handleParse} disabled={loading}>
            {loading ? "Parsing..." : "Parse receipt"}
          </button>
        </section>
      )}

      {state !== "upload" && (
        <section className="card">
          <h2>2) Review and correct</h2>
          <div className="grid">
            <label>
              Merchant
              <input
                value={receipt.merchant}
                onChange={(e) => setReceipt({ ...receipt, merchant: e.target.value })}
              />
            </label>
            <label>
              Date
              <input
                type="date"
                value={receipt.date ? receipt.date.slice(0, 10) : ""}
                onChange={(e) => setReceipt({ ...receipt, date: e.target.value })}
              />
            </label>
            <label>
              Total
              <input
                type="number"
                step="0.01"
                value={receipt.total}
                onChange={(e) => setReceipt({ ...receipt, total: Number(e.target.value) })}
              />
            </label>
          </div>

          <h3>Line items</h3>
          <p className="subtle">Remove non-item rows like tax/tip/subtotal.</p>
          {receipt.lineItems.map((item, index) => (
            <div className="line-item" key={`${item.name}-${index}`}>
              <input
                placeholder="Item name"
                value={item.name}
                onChange={(e) => updateLineItem(index, "name", e.target.value)}
              />
              <input
                type="number"
                step="0.01"
                value={item.amount}
                onChange={(e) => updateLineItem(index, "amount", e.target.value)}
              />
              <button
                onClick={() =>
                  setReceipt((prev) => ({
                    ...prev,
                    lineItems: prev.lineItems.filter((_, i) => i !== index),
                  }))
                }
                disabled={receipt.lineItems.length <= 1}
              >
                Remove
              </button>
            </div>
          ))}
          <button
            onClick={() =>
              setReceipt((prev) => ({
                ...prev,
                lineItems: [...prev.lineItems, { name: "", amount: 0 }],
              }))
            }
          >
            Add line item
          </button>

          <p className={receipt.confidence !== undefined && receipt.confidence < 0.65 ? "low-conf" : ""}>
            {confidenceText}
          </p>

          {notes.length > 0 && (
            <div className="note-box">
              <strong>Uncertain fields</strong>
              <ul>
                {notes.map((note) => (
                  <li key={note}>{note}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="actions">
            <button
              onClick={saveReceipt}
              disabled={loading || !hasSavableReceipt}
              title={!hasSavableReceipt ? "Merchant and total are required." : ""}
            >
            {loading ? "Saving..." : "Save corrected receipt"}
            </button>
            <button className="secondary" onClick={resetForNewReceipt} disabled={loading}>
              Parse another receipt
            </button>
          </div>
        </section>
      )}

      {state === "saved" && (
        <section className="card">
          <p className="success">Receipt saved successfully.</p>
          <div className="actions">
            <button className="secondary" onClick={resetForNewReceipt}>
              Add new receipt
            </button>
            <button onClick={fetchReceipts} disabled={loadingList}>
              {loadingList ? "Refreshing..." : "Refresh list"}
            </button>
          </div>
        </section>
      )}

      <section className="card">
        <h2>Saved receipts</h2>
        <button onClick={fetchReceipts} disabled={loadingList}>
          {loadingList ? "Refreshing..." : "Refresh list"}
        </button>
        {savedReceipts.length === 0 ? (
          <p className="subtle">No receipts yet.</p>
        ) : (
          <ul className="receipt-list">
            {savedReceipts.map((r) => (
              <li className="receipt-row" key={r.id ?? `${r.merchant}-${r.date}`}>
                <strong>{r.merchant}</strong>
                <span>{r.date ? r.date.slice(0, 10) : "No date"}</span>
                <span>{r.total.toFixed(2)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {!!receipt.rawText && state !== "upload" && (
        <section className="card">
          <h2>Extracted text (raw)</h2>
          <p className="subtle">
            Helpful when fixing uncertain fields from OCR/model output.
          </p>
          <pre className="raw-text">{receipt.rawText}</pre>
        </section>
      )}

      {error && (
        <p className="error">
          {error}
          {state !== "upload" && (
            <>
              {" "}
              You can still edit fields and try saving again.
            </>
          )}
        </p>
      )}
    </main>
  );
}
