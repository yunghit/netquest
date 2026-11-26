// NetQuest AI tutor "Pax". NEW file: src/components/Tutor.tsx
// Talks to the Cloudflare Worker at /api/tutor (see worker/index.js). Never holds the Gemini key.
import { Fragment, useEffect, useRef, useState } from "react";
import { auth } from "../firebase";

type Msg = { role: "user" | "model"; text: string; hidden?: boolean };
const BASE = ((import.meta as any).env?.VITE_TUTOR_URL as string | undefined)?.replace(/\/$/, "") ?? "";
const DAILY_CAP = 40;                                  // per device, protects the shared free quota

function today() { return new Date().toISOString().slice(0, 10); }
function used(): number { try { return +(localStorage.getItem("nq-tutor-" + today()) ?? 0); } catch { return 0; } }
function bumpUsed() { try { localStorage.setItem("nq-tutor-" + today(), String(used() + 1)); } catch { /* private mode */ } }

/** tiny, safe formatter: **bold**, `code`, bullet lines, paragraphs (no HTML injection) */
function inline(t: string) {
  return t.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((p, i) =>
    p.startsWith("**") && p.endsWith("**") && p.length > 4 ? <b key={i}>{p.slice(2, -2)}</b>
      : p.startsWith("`") && p.endsWith("`") && p.length > 2 ? <code key={i}>{p.slice(1, -1)}</code> : <Fragment key={i}>{p}</Fragment>);
}
function Rich({ text }: { text: string }) {
  const blocks = text.replace(/\r/g, "").split(/\n{2,}/);
  return <>{blocks.map((b, i) => {
    const lines = b.split("\n").filter(Boolean);
    if (lines.length && lines.every(l => /^\s*([-*•]|\d+[.)])\s+/.test(l)))
      return <ul key={i}>{lines.map((l, k) => <li key={k}>{inline(l.replace(/^\s*([-*•]|\d+[.)])\s+/, ""))}</li>)}</ul>;
    return <p key={i}>{lines.map((l, k) => <Fragment key={k}>{k > 0 && <br />}{inline(l)}</Fragment>)}</p>;
  })}</>;
}

export default function Tutor({ title, context }: { title: string; context: string }) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"ask" | "quiz">("ask");
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLInputElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [msgs, busy, open]);
  useEffect(() => { setMsgs([]); setErr(""); setMode("ask"); }, [title]);

  async function send(text: string, m: "ask" | "quiz" = mode, hidden = false, base: Msg[] = msgs) {
    if (busy || !text.trim()) return;
    if (used() >= DAILY_CAP) { setErr("You've used today's Pax questions on this device. Come back tomorrow!"); return; }
    const next: Msg[] = [...base, { role: "user", text: text.trim(), hidden }];
    setMsgs(next); setInput(""); setErr(""); setBusy(true);
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) throw new Error("Please sign in again.");
      const r = await fetch(`${BASE}/api/tutor`, {
        method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ mode: m, title, context, messages: next.slice(-14).map(({ role, text }) => ({ role, text })) }),
      });
      let j: any = {}; try { j = await r.json(); } catch { /* html from a 404 */ }
      if (r.status === 404 || (!j.reply && !j.error && !r.ok)) throw new Error("Pax isn't switched on for this site yet (the tutor service isn't deployed).");
      if (!r.ok || !j.reply) throw new Error(j.error || "Pax couldn't answer. Try again.");
      bumpUsed(); setMsgs([...next, { role: "model", text: j.reply }]);
    } catch (e: any) { setErr(e.message || "Something went wrong."); setMsgs(next.slice(0, -1)); if (!hidden) setInput(text); }
    finally { setBusy(false); setTimeout(() => box.current?.focus(), 30); }
  }
  function startQuiz() { setMode("quiz"); setMsgs([]); send("Start the quiz.", "quiz", true, []); }
  function switchAsk() { setMode("ask"); setMsgs([]); setErr(""); }

  const visible = msgs.filter(m => !m.hidden);
  return <>
    {!open && <button type="button" className="pax-fab" onClick={() => setOpen(true)} aria-label="Ask Pax, the AI tutor">
      <img src="./mascot.png" alt="" /><span>Ask Pax</span></button>}
    {open && <div className="pax-panel" role="dialog" aria-label="Pax AI tutor">
      <header>
        <img src="./mascot.png" alt="" />
        <div><b>Pax</b><small>AI tutor · answers from this lesson</small></div>
        <button type="button" className="ghost" onClick={() => setOpen(false)} aria-label="Close">✕</button>
      </header>
      <div className="pax-modes">
        <button type="button" className={mode === "ask" ? "act" : ""} onClick={switchAsk}>💬 Ask</button>
        <button type="button" className={mode === "quiz" ? "act" : ""} onClick={startQuiz}>🎯 Quiz me</button>
      </div>
      <div className="pax-log">
        {!visible.length && !busy && <div className="pax-hello">
          <p>Hi, I'm <b>Pax</b>! Ask me anything about <b>{title}</b>, or let me quiz you.</p>
          <div className="pax-chips">
            {["Explain this lesson simply", "What are the 5 most examinable points?", "Give me an exam-style question", "Help me with a calculation"].map(c =>
              <button type="button" key={c} onClick={() => send(c, "ask")}>{c}</button>)}
          </div>
        </div>}
        {visible.map((m, i) => <div key={i} className={"pax-msg " + (m.role === "user" ? "me" : "bot")}><Rich text={m.text} /></div>)}
        {busy && <div className="pax-msg bot pax-typing"><span /><span /><span /></div>}
        {err && <div className="pax-err">{err}</div>}
        <div ref={end} />
      </div>
      <form className="pax-input" onSubmit={e => { e.preventDefault(); send(input); }}>
        <input ref={box} value={input} maxLength={1200} onChange={e => setInput(e.target.value)} disabled={busy}
          placeholder={mode === "quiz" ? "Type your answer…" : "Ask a question about this lesson…"} />
        <button type="submit" disabled={busy || !input.trim()}>Send</button>
      </form>
      <small className="pax-foot">Pax can make mistakes: check important answers against your notes. Don't share personal information.</small>
    </div>}
  </>;
}
