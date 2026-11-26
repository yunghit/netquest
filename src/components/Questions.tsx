// NetQuest question engine. NEW file: src/components/Questions.tsx
import { useMemo, useState } from "react";
import type { BankQ, CalcPart } from "../types";

export type Ans = any;

/* ---------- helpers ---------- */
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
export function seeded<T>(arr: T[], seed: string): T[] {
  const a = [...arr]; let s = hash(seed) || 1;
  const rnd = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
export const norm = (s: string) => (s ?? "").toLowerCase().replace(/[\s,]+/g, "").replace(/[“”"'`]/g, "").trim();
const isNum = (s: string) => /^-?\d+(\.\d+)?$/.test(s.trim());
const toNum = (s: string) => parseFloat(s.replace(/[,\s]/g, "").replace(/[a-z%/]+$/i, ""));
function partOk(p: { answer: string; alt?: string[]; tol?: number; text?: boolean }, given: string): boolean {
  const g = (given ?? "").trim(); if (!g) return false;
  const all = [p.answer, ...(p.alt ?? [])];
  if (all.some(x => norm(x) === norm(g))) return true;
  if (!p.text && isNum(p.answer)) {
    const v = toNum(g); if (isNaN(v)) return false;
    return all.some(x => isNum(x) && Math.abs(parseFloat(x) - v) <= (p.tol ?? 1e-9));
  }
  return false;
}

export function emptyAnswer(q: BankQ, seed = ""): Ans {
  switch (q.type) {
    case "mc": return null;
    case "short": return "";
    case "calc": return (q.parts ?? []).map(() => "");
    case "label": return (q.labels ?? []).map(() => "");
    case "fill": return (q.blanks ?? []).map(() => "");
    case "match": return (q.pairs ?? []).map(() => "");
    case "order": {
      const it = q.items ?? []; let s = seeded(it, seed + (q.q ?? ""));
      if (s.length > 1 && s.every((x, i) => x === it[i])) s = [...s.slice(1), s[0]];
      return s;
    }
    default: return null;
  }
}
/** fraction 0..1 and per-part flags */
export function gradeQ(q: BankQ, a: Ans): { frac: number; flags: boolean[] } {
  let flags: boolean[] = [];
  switch (q.type) {
    case "mc": flags = [a === q.answer]; break;
    case "calc": flags = (q.parts ?? []).map((p, i) => partOk(p, a?.[i])); break;
    case "label": flags = (q.labels ?? []).map((l, i) => partOk({ answer: l.answer, alt: l.alt, text: true }, a?.[i])); break;
    case "fill": flags = (q.blanks ?? []).map((b, i) => partOk(b, a?.[i])); break;
    case "match": flags = (q.pairs ?? []).map((p, i) => a?.[i] === p[1]); break;
    case "order": flags = (q.items ?? []).map((x, i) => a?.[i] === x); break;
    case "short": {
      const g = String(a ?? "").toLowerCase();
      flags = (q.keywords ?? []).map(grp => grp.some(k => g.includes(k.toLowerCase())));
      break;
    }
    default: return { frac: 0, flags: [] };
  }
  const frac = flags.length ? flags.filter(Boolean).length / flags.length : 0;
  return { frac, flags };
}

/* ---------- body: the inputs for each type ---------- */
export function QuestionBody({ q, a, setA, locked, flags, qid }: { q: BankQ; a: Ans; setA: (v: Ans) => void; locked?: boolean; flags?: boolean[]; qid: string }) {
  const mark = (i: number) => (flags ? (flags[i] ? " ok" : " no") : "");
  const rights = useMemo(() => seeded((q.pairs ?? []).map(p => p[1]), qid + "r"), [qid]);
  const bank = useMemo(() => (q.bank ? seeded(q.bank, qid + "b") : null), [qid]);
  const fig = <>
    {q.diagram && <div className="qdiag" dangerouslySetInnerHTML={{ __html: q.diagram }} />}
    {q.image && <img className="note" src={`./notes/${q.image}`} alt="" />}
  </>;
  const setAt = (i: number, v: string) => { const n = [...a]; n[i] = v; setA(n); };
  switch (q.type) {
    case "mc": return <>{fig}{(q.options ?? []).map((t, i) =>
      <button key={i} disabled={locked} className={"o " + (flags ? (i === q.answer ? "r" : a === i ? "w" : "") : a === i ? "sel" : "")} onClick={() => setA(i)}>{t}</button>)}</>;
    case "short": return <>{fig}<textarea rows={4} disabled={locked} value={a} placeholder="Write your answer in full sentences first…" onChange={e => setA(e.target.value)} /></>;
    case "calc": return <>{fig}<div className="parts">{(q.parts ?? []).map((p: CalcPart, i) =>
      <label key={i} className={"part" + mark(i)}><span>{p.label}</span>
        <input disabled={locked} value={a[i] ?? ""} autoCapitalize="off" autoCorrect="off" spellCheck={false} onChange={e => setAt(i, e.target.value)} />
        {p.unit && <em>{p.unit}</em>}
        {flags && !flags[i] && <small className="reveal">answer: {p.answer}</small>}</label>)}</div></>;
    case "label": return <>{fig}<div className="parts">{(q.labels ?? []).map((l, i) =>
      <label key={i} className={"part" + mark(i)}><span><b className="pin">{l.n}</b></span>
        {bank
          ? <select disabled={locked} value={a[i] ?? ""} onChange={e => setAt(i, e.target.value)}><option value="">— choose —</option>{bank.map(b => <option key={b}>{b}</option>)}</select>
          : <input disabled={locked} value={a[i] ?? ""} spellCheck={false} onChange={e => setAt(i, e.target.value)} />}
        {flags && !flags[i] && <small className="reveal">answer: {l.answer}</small>}</label>)}</div></>;
    case "match": return <>{fig}<div className="parts">{(q.pairs ?? []).map((p, i) =>
      <label key={i} className={"part" + mark(i)}><span>{p[0]}</span>
        <select disabled={locked} value={a[i] ?? ""} onChange={e => setAt(i, e.target.value)}><option value="">— match —</option>{rights.map(r => <option key={r}>{r}</option>)}</select>
        {flags && !flags[i] && <small className="reveal">answer: {p[1]}</small>}</label>)}</div></>;
    case "order": return <>{fig}<ol className="ord">{(a as string[]).map((t, i) =>
      <li key={t} className={mark(i).trim()}><span>{t}</span>{!locked && <span className="mv">
        <button type="button" className="ghost" disabled={i === 0} onClick={() => { const n = [...a]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; setA(n); }}>▲</button>
        <button type="button" className="ghost" disabled={i === a.length - 1} onClick={() => { const n = [...a]; [n[i + 1], n[i]] = [n[i], n[i + 1]]; setA(n); }}>▼</button></span>}
        {flags && !flags[i] && <small className="reveal">should be: {(q.items ?? [])[i]}</small>}</li>)}</ol></>;
    case "fill": {
      const bits = (q.q ?? "").split("___");
      return <>{fig}<p className="fillp">{bits.map((t, i) => <span key={i}>{t}{i < bits.length - 1 &&
        <input className={"blank" + mark(i)} disabled={locked} value={a[i] ?? ""} spellCheck={false} onChange={e => setAt(i, e.target.value)} />}</span>)}</p>
        {flags && (q.blanks ?? []).map((b, i) => !flags[i] && <small key={i} className="reveal">blank {i + 1}: {b.answer}</small>)}</>;
    }
    default: return fig;
  }
}

/* ---------- practice card: answer -> check -> feedback -> retry ---------- */
export function PracticeCard({ q, qid, best, onResult, noRetry }: { q: BankQ; qid: string; best?: number; onResult: (frac: number) => void; noRetry?: boolean }) {
  const [a, setA] = useState<Ans>(() => emptyAnswer(q, qid));
  const [res, setRes] = useState<{ frac: number; flags: boolean[] } | null>(null);
  const [hint, setHint] = useState(false);
  const [round, setRound] = useState(0);
  const ready = q.type === "mc" ? a !== null : q.type === "short" ? String(a).trim().length > 3 : q.type === "order" ? true : (a as string[]).some(x => String(x).trim());
  const done = !!res;
  const check = (v: Ans) => { const r = gradeQ(q, v); setRes(r); onResult(r.frac); };
  return <div className={"qcard" + (done ? (res!.frac === 1 ? " good" : res!.frac > 0 ? " part" : " bad") : "")}>
    <p className="qstem"><b>{q.type === "fill" ? "Fill in the blanks" : q.q}</b>{q.marks ? <span className="mk"> [{q.marks}]</span> : null}</p>
    <QuestionBody q={q} qid={qid + round} a={a} locked={done} flags={done ? res!.flags : undefined}
      setA={v => { setA(v); if (q.type === "mc" && !done) check(v); }} />
    {!done && q.hint && (hint ? <p className="hint">💡 {q.hint}</p> : <button type="button" className="ghost" onClick={() => setHint(true)}>Need a hint?</button>)}
    {!done && q.type !== "mc" && <div className="qact"><button type="button" disabled={!ready} onClick={() => check(a)}>{q.type === "short" ? "Check against model" : "Check answer"}</button></div>}
    {done && <div className="fb">
      <p className="verdict">{res!.frac === 1 ? "✅ Correct!" : res!.frac > 0 ? `🟡 ${Math.round(res!.frac * 100)}% right` : q.type === "short" ? "🔴 No key ideas found yet: compare with the model answer" : "❌ Not quite"}
        {best !== undefined && best > 0 && best < 100 && <span className="mu"> (best so far {best}%)</span>}</p>
      {q.type === "short" && <p className="mu">Key ideas found: {res!.flags.filter(Boolean).length}/{res!.flags.length}. Keywords are only a guide, so read the model answer and judge yourself.</p>}
      {q.model && <><b>Model answer</b><pre className="wrap">{q.model}</pre></>}
      {q.steps && <><b>Worked solution</b><pre className="wrap">{q.steps}</pre></>}
      {q.why && <p>{q.why}</p>}
      {!noRetry && res!.frac < 1 && q.type !== "short" && <button type="button" className="ghost" onClick={() => { setRound(r => r + 1); setA(emptyAnswer(q, qid + (round + 1))); setRes(null); setHint(false); }}>↻ Try again (XP only for improvement)</button>}
    </div>}
  </div>;
}
