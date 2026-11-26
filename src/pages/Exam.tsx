// NetQuest exam page. Replaces src/pages/Exam.tsx
import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { doc, getDoc } from "firebase/firestore";
import { db } from "../firebase";
import { bump, saveAttempt } from "../game";
import type { BankQ, Profile } from "../types";
import { emptyAnswer, gradeQ, QuestionBody } from "../components/Questions";

const SELF = ["short", "project"];
export default function Exam({ uid, prof }: { uid: string; prof: Profile }) {
  const { id } = useParams();
  const [x, setX] = useState<any>(null), [a, setA] = useState<Record<string, any>>({}), [done, setDone] = useState(false), [left, setLeft] = useState(0);
  const fin = useRef<() => void>(() => {});
  const qs = (): { k: string; q: BankQ; marks: number }[] => (x?.sections ?? []).flatMap((s: any, si: number) =>
    s.questions.map((q: any, qi: number) => ({ k: `${si}-${qi}`, q: { ...q, type: q.type ?? s.type ?? "mc" } as BankQ, marks: q.marks ?? 1 })));
  useEffect(() => {
    getDoc(doc(db, "exams", id!)).then(s => {
      const d = s.data(); setX(d); setLeft((d?.minutes ?? 120) * 60);
      const init: Record<string, any> = {};
      (d?.sections ?? []).forEach((sec: any, si: number) => sec.questions.forEach((q: any, qi: number) =>
        { init[`${si}-${qi}`] = emptyAnswer({ ...q, type: q.type ?? sec.type ?? "mc" }, `${id}${si}${qi}`); }));
      setA(init);
    });
  }, [id]);
  const score = () => qs().reduce((t, { k, q, marks }) => t + (SELF.includes(q.type) ? 0 : gradeQ(q, a[k]).frac * marks), 0);
  const total = () => qs().reduce((t, { q, marks }) => t + (SELF.includes(q.type) ? 0 : marks), 0);
  const finish = () => {
    if (done) return; setDone(true); const sc = Math.round(score() * 10) / 10;
    bump(uid, prof, Math.round(sc * 3)); saveAttempt(uid, id!, x.title, sc, total());
  };
  fin.current = finish;
  useEffect(() => {
    if (!x || done) return;
    const t = setInterval(() => setLeft(l => { if (l <= 1) { fin.current(); return 0; } return l - 1; }), 1000);
    return () => clearInterval(t);
  }, [x, done]);
  if (!x) return <p className="mu">Loading…</p>;
  return <div>
    <div className="card exhead"><h2>📝 {x.title}</h2>
      <b>⏱ {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}</b>
      {done && <b> · Auto-marked: {Math.round(score() * 10) / 10}/{total()}</b>}
      {x.instructions && <p className="mu">{x.instructions}</p>}</div>
    {x.sections.map((s: any, si: number) => <div className="card" key={si}><h3>{s.name}</h3>{s.note && <p className="mu"><i>{s.note}</i></p>}
      {s.questions.map((raw: any, qi: number) => {
        const k = `${si}-${qi}`, q: BankQ = { ...raw, type: raw.type ?? s.type ?? "mc" };
        const g = done && !SELF.includes(q.type) ? gradeQ(q, a[k]) : null;
        return <div key={k} className="qcard"><p className="qstem"><b>{qi + 1}. {q.type === "fill" ? "Fill in the blanks" : q.q}</b> <span className="mk">[{raw.marks ?? 1}]</span>
          {g && <span className="mk"> → {Math.round(g.frac * (raw.marks ?? 1) * 10) / 10}</span>}</p>
          <QuestionBody q={q} qid={`${id}${k}`} a={a[k]} setA={v => !done && setA({ ...a, [k]: v })} locked={done} flags={g?.flags} />
          {done && SELF.includes(q.type) && <><b>Model answer (mark yourself)</b><pre className="wrap">{q.model ?? q.solution}</pre></>}
          {done && g && q.steps && <><b>Worked solution</b><pre className="wrap">{q.steps}</pre></>}
          {done && g && q.why && <p>{q.why}</p>}</div>;
      })}</div>)}
    {!done && <button type="button" onClick={finish}>Submit exam</button>}
    {done && <p>Written (short-answer) questions are not auto-marked: compare yours with the model answers and award yourself marks.</p>}
  </div>;
}
