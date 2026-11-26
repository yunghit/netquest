// NetQuest lesson page. Replaces src/pages/Lesson.tsx
import { useEffect, useMemo, useState, type MouseEvent as RMouseEvent } from "react";
import { useParams } from "react-router-dom";
import { doc, getDoc } from "firebase/firestore";
import { db } from "../firebase";
import { bump, starsFor, XP_BASE } from "../game";
import { loadTopic } from "../bankCache";
import type { BankQ, Module, Profile } from "../types";
import { PracticeCard } from "../components/Questions";
import Tutor from "../components/Tutor";

type Stage = { title: string; html: string };
function splitStages(html: string): Stage[] {
  const root = new DOMParser().parseFromString(`<div>${html}</div>`, "text/html").body.firstElementChild!;
  const out: Stage[] = []; let cur: Stage = { title: "Briefing", html: "" };
  Array.from(root.children).forEach(el => {
    if (el.tagName === "H2") { if (cur.html.trim()) out.push(cur); cur = { title: el.textContent || "Stage", html: "" }; }
    else cur.html += el.outerHTML;
  });
  if (cur.html.trim()) out.push(cur);
  return out;
}
/** plain-text version of the lesson notes, used as the tutor's context */
function lessonText(html: string): string {
  const d = new DOMParser().parseFromString(`<div>${html}</div>`, "text/html");
  d.querySelectorAll("img,svg,figure,script,style").forEach(e => e.remove());
  d.querySelectorAll("h2").forEach(e => e.prepend("\n## "));
  d.querySelectorAll("h3,h4").forEach(e => e.prepend("\n### "));
  d.querySelectorAll("td,th").forEach(e => e.append(" | "));
  d.querySelectorAll("p,li,h2,h3,h4,tr,pre,.callout").forEach(e => e.append("\n"));
  return (d.body.textContent || "").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim().slice(0, 55000);
}
const TABS: [string, string, string[]][] = [
  ["mc", "🧠 Quick Fire", ["mc"]], ["label", "🏷️ Label It", ["label"]], ["calc", "🧮 Crunch", ["calc"]],
  ["puz", "🧩 Puzzles", ["match", "order", "fill"]], ["short", "✍️ Explain It", ["short"]], ["lab", "🛠️ Lab", ["project"]],
];

export default function Lesson({ uid, prof }: { uid: string; prof: Profile }) {
  const { id } = useParams(); const lid = id!;
  const [m, setM] = useState<Module | null>(null), [bank, setBank] = useState<BankQ[]>([]);
  const [open, setOpen] = useState<Record<number, boolean>>({ 0: true });
  const [tab, setTab] = useState("warm");
  const [pick, setPick] = useState<Record<string, number>>({});
  const [combo, setCombo] = useState(0); const [toast, setToast] = useState("");
  const [zoom, setZoom] = useState(""); const [reveal, setReveal] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setM(null); window.scrollTo(0, 0);
    getDoc(doc(db, "modules", lid)).then(s => {
      const d = s.data() as Module; setM(d); setTab(d.quiz?.length ? "warm" : "mc");
      loadTopic(d.order).then(setBank);
    });
  }, [lid]);
  const stages = useMemo(() => (m ? splitStages(m.learn) : []), [m]);
  const ctx = useMemo(() => (m ? lessonText(m.learn) : ""), [m]);
  if (!m) return <p className="mu">Loading…</p>;

  const flash = (t: string) => { setToast(t); setTimeout(() => setToast(""), 2200); };
  const readKey = (i: number) => `read_${lid}_${i}`;
  const readCount = stages.filter((_, i) => prof.steps?.[readKey(i)]).length;
  const answerable = bank.filter(b => b.type !== "project");
  const best = (b: BankQ) => prof.qdone?.[b.id!] ?? 0;
  const pct = answerable.length ? answerable.reduce((t, b) => t + best(b), 0) / answerable.length / 100 : 0;
  const stars = starsFor(pct);

  const onResult = async (b: BankQ, frac: number) => {
    const prev = best(b), now = Math.round(frac * 100);
    setCombo(c => (frac === 1 ? c + 1 : 0));
    const nextCombo = frac === 1 ? combo + 1 : 0;
    const comboBonus = frac === 1 && nextCombo >= 3 ? Math.min(nextCombo - 2, 3) : 0;
    if (nextCombo >= 3 && frac === 1) flash(`🔥 Combo x${nextCombo}! +${comboBonus} bonus XP`);
    const gain = now > prev ? Math.round(((now - prev) / 100) * (XP_BASE[b.type] ?? 5)) : 0;
    if (now <= prev && !comboBonus) return;
    const newPct = (answerable.reduce((t, x) => t + (x.id === b.id ? Math.max(prev, now) : best(x)), 0)) / answerable.length / 100;
    const extra: Record<string, unknown> = {};
    if (now > prev) extra[`qdone.${b.id}`] = now;
    if (starsFor(newPct) > (prof.stars?.[lid] ?? 0)) extra[`stars.${lid}`] = starsFor(newPct);
    await bump(uid, prof, gain + comboBonus, extra);
  };

  const warmQ = m.quiz ?? [];
  const choose = async (i: number, a: number) => {
    if (pick[i] !== undefined) return;
    const next = { ...pick, [i]: a }; setPick(next);
    const fin = Object.keys(next).length === warmQ.length && !prof.done[lid];
    const gain = (a === warmQ[i].answer ? 10 : 0) + (fin ? 30 : 0);
    if (gain || fin) await bump(uid, prof, gain, fin ? { [`done.${lid}`]: true } : {});
    if (fin) flash("🏁 Mission complete! +30 XP");
  };
  const cleared = (i: number) => bump(uid, prof, 3, { [`steps.${readKey(i)}`]: true });
  const tabsPresent = TABS.filter(([, , types]) => bank.some(b => types.includes(b.type)));
  const cnt = (types: string[]) => { const l = bank.filter(b => types.includes(b.type)); return `${l.filter(b => best(b) > 0).length}/${l.length}`; };
  const onNotesClick = (e: RMouseEvent) => { const t = e.target as HTMLElement; if (t.tagName === "IMG" && t.classList.contains("note")) setZoom((t as HTMLImageElement).src); };

  return <div className="lesson">
    {toast && <div className="toast">{toast}</div>}
    {zoom && <div className="zoom" onClick={() => setZoom("")}><img src={zoom} alt="" /><span>tap to close</span></div>}
    <div className="card lhead">
      <div><h2>{m.emoji} {m.title}</h2>
        <p className="mu">{m.week ? `${m.week} · ` : ""}Stages read {readCount}/{stages.length}{answerable.length ? ` · Challenges ${answerable.filter(b => best(b) > 0).length}/${answerable.length}` : ""}</p></div>
      <div className="stars" title="Stars from your challenge accuracy">{[1, 2, 3].map(n => <span key={n} className={n <= stars ? "on" : ""}>★</span>)}</div>
    </div>
    <div className="toc">{stages.map((s, i) => <a key={i} href={`#stage-${i}`} className={prof.steps?.[readKey(i)] ? "done" : ""}
      onClick={() => setOpen(o => ({ ...o, [i]: true }))}>{prof.steps?.[readKey(i)] ? "✓ " : ""}{i + 1}. {s.title}</a>)}
      <button type="button" className="ghost" onClick={() => setOpen(Object.fromEntries(stages.map((_, i) => [i, !stages.every((_, k) => open[k])])))}>
        {stages.every((_, k) => open[k]) ? "Collapse all" : "Expand all"}</button></div>

    <div onClick={onNotesClick}>{stages.map((s, i) => <section key={i} id={`stage-${i}`} className={"card stage" + (open[i] ? " open" : "")}>
      <header onClick={() => setOpen(o => ({ ...o, [i]: !o[i] }))}>
        <span className="stage-n">{prof.steps?.[readKey(i)] ? "✓" : i + 1}</span><h3>{s.title}</h3><span className="chev">{open[i] ? "▾" : "▸"}</span></header>
      {open[i] && <><div className="notes" dangerouslySetInnerHTML={{ __html: s.html }} />
        {!prof.steps?.[readKey(i)] ? <button type="button" onClick={() => cleared(i)}>Stage cleared (+3 XP)</button> : <p className="mu">✓ Stage cleared</p>}</>}
    </section>)}</div>

    {m.code && <pre>{m.code}</pre>}

    <div className="card arena"><h2>⚔️ Challenge Arena</h2>
      <p className="mu">Answer to earn XP. You can retry any question: you only earn XP for improving your best score. Chain 3 perfect answers for a 🔥 combo bonus.</p>
      <div className="tabs">
        {warmQ.length > 0 && <button type="button" className={tab === "warm" ? "act" : ""} onClick={() => setTab("warm")}>⚡ Warm-up {Object.keys(pick).length}/{warmQ.length}</button>}
        {tabsPresent.map(([k, label, types]) => <button type="button" key={k} className={tab === k ? "act" : ""} onClick={() => setTab(k)}>{label} {cnt(types)}</button>)}
      </div>
      {tab === "warm" && warmQ.map((q, i) => <div key={i} className="qcard"><p className="qstem"><b>{i + 1}. {q.q}</b></p>
        {q.options.map((t, k) => <button key={k} className={"o " + (pick[i] === undefined ? "" : k === q.answer ? "r" : pick[i] === k ? "w" : "")} onClick={() => choose(i, k)}>{t}</button>)}
        {pick[i] !== undefined && <p className="fb">{q.why}</p>}</div>)}
      {TABS.filter(([k]) => k === tab).map(([k, , types]) => <div key={k}>
        {bank.filter(b => types.includes(b.type)).map(b => b.type === "project"
          ? <div className="qcard" key={b.id}><p className="qstem"><b>{b.title}</b></p><p>{b.brief}</p>
            {reveal[b.id!] ? <pre className="wrap">{b.solution}</pre> : <button type="button" className="ghost" onClick={() => setReveal({ ...reveal, [b.id!]: true })}>Reveal solution</button>}</div>
          : <PracticeCard key={b.id} q={b} qid={b.id!} best={best(b)} onResult={f => onResult(b, f)} />)}
      </div>)}
      {!bank.length && tab !== "warm" && <p className="mu">No practice questions imported for this lesson yet.</p>}
    </div>

    {m.lab && <div className="card"><h3>🧪 Mini lab</h3><p>{m.lab.task}</p>
      {reveal["lab"] ? <pre className="wrap">{m.lab.solution}</pre> : <button type="button" className="ghost" onClick={() => setReveal({ ...reveal, lab: true })}>Reveal answer</button>}</div>}
    <Tutor title={m.title} context={ctx} />
  </div>;
}
