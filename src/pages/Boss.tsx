// NetQuest boss gauntlet. Replaces src/pages/Boss.tsx
import { useEffect, useState } from "react";
import { collection, getDocs } from "firebase/firestore";
import { db } from "../firebase";
import { bump, saveAttempt } from "../game";
import { loadTopic } from "../bankCache";
import type { BankQ, Module, Profile } from "../types";
import { PracticeCard } from "../components/Questions";

const OK = ["mc", "calc", "label", "fill", "match", "order"];
const N = 12;
export default function Boss({ uid, prof }: { uid: string; prof: Profile }) {
  const [qs, setQs] = useState<BankQ[]>([]), [i, setI] = useState(0), [sc, setSc] = useState(0), [cur, setCur] = useState<number | null>(null), [run, setRun] = useState(0);
  useEffect(() => {
    (async () => {
      // pick 5 random lessons per fight (cached in memory) instead of downloading the whole bank
      const mods = await getDocs(collection(db, "modules"));
      const orders = mods.docs.map(d => (d.data() as Module).order).filter(o => o > 0).sort(() => Math.random() - 0.5).slice(0, 5);
      let pool: BankQ[] = (await Promise.all(orders.map(loadTopic))).flat().filter(q => OK.includes(q.type));
      if (pool.length < N) mods.docs.forEach(d => ((d.data() as Module).quiz ?? []).forEach((z, k) => pool.push({ id: `${d.id}-w${k}`, topic: 0, type: "mc", q: z.q, options: z.options, answer: z.answer, why: z.why })));
      // one-per-type round-robin so the gauntlet is mixed
      const by: Record<string, BankQ[]> = {}; pool.sort(() => Math.random() - 0.5).forEach(q => (by[q.type] ??= []).push(q));
      const out: BankQ[] = []; const keys = Object.keys(by);
      while (out.length < N && keys.some(k => by[k].length)) keys.forEach(k => { const q = by[k].pop(); if (q && out.length < N) out.push(q); });
      setQs(out.sort(() => Math.random() - 0.5)); setI(0); setSc(0); setCur(null);
    })();
  }, [run]);
  if (!qs.length) return <p className="mu">Summoning the boss…</p>;
  if (i >= qs.length) {
    const pct = Math.round((sc / qs.length) * 100), xp = Math.round(sc * 8);
    return <div className="card boss-end"><h2>{pct >= 80 ? "🏆 Boss defeated!" : "💥 The boss survived…"}</h2>
      <p>{sc.toFixed(1)}/{qs.length} points ({pct}%) · +{xp} XP</p>
      <button type="button" onClick={() => { bump(uid, prof, xp, pct > (prof.best?.boss ?? 0) ? { "best.boss": pct } : {}); saveAttempt(uid, "boss", "Boss Gauntlet", Math.round(sc * 10) / 10, qs.length); setRun(r => r + 1); }}>Claim XP &amp; fight again</button></div>;
  }
  const q = qs[i];
  return <div><div className="card"><h2>⚔️ Network Gauntlet</h2><div className="bar"><i style={{ width: `${(i / qs.length) * 100}%` }} /></div>
    <p className="mu">Question {i + 1} of {qs.length} · score {sc.toFixed(1)}. No retries, so make it count.</p></div>
    <PracticeCard key={q.id + i} q={q} qid={q.id ?? String(i)} noRetry onResult={f => setCur(f)} />
    {cur !== null && <button type="button" onClick={() => { setSc(sc + cur); setCur(null); setI(i + 1); }}>{i + 1 === qs.length ? "Finish" : "Next →"}</button>}</div>;
}
