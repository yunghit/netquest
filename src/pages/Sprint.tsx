// NetQuest Subnet Sprint. NEW file: src/pages/Sprint.tsx
import { useState } from "react";
import { bump } from "../game";
import type { Profile } from "../types";
import { norm } from "../components/Questions";

const ri = (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1));
const ip2n = (o: number[]) => (((o[0] << 24) | (o[1] << 16) | (o[2] << 8) | o[3]) >>> 0);
const n2ip = (n: number) => [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join(".");
const mask = (p: number) => (p === 0 ? 0 : (0xffffffff << (32 - p)) >>> 0);
const bin8 = (n: number) => n.toString(2).padStart(8, "0");
type Item = { q: string; a: string; alt?: string[]; why: string };
function make(): Item {
  const kind = ri(0, 8), p = ri(17, 30), o = [ri(11, 223), ri(0, 255), ri(0, 255), ri(1, 254)];
  while (o[0] === 127 || (o[0] === 10) ) o[0] = ri(11, 223);
  const ip = ip2n(o), nm = mask(p), net = (ip & nm) >>> 0, bc = (net | (~nm >>> 0)) >>> 0, addr = `${n2ip(ip)}/${p}`;
  switch (kind) {
    case 0: return { q: `How many USABLE host addresses in a /${p} network?`, a: String(2 ** (32 - p) - 2), why: `2^${32 - p} − 2 = ${2 ** (32 - p) - 2}` };
    case 1: return { q: `Dotted-decimal subnet mask for /${p}?`, a: n2ip(nm), why: `${p} ones then zeros → ${n2ip(nm)}` };
    case 2: return { q: `Network address of ${addr}?`, a: n2ip(net), why: `AND the address with ${n2ip(nm)}` };
    case 3: return { q: `Broadcast address of ${addr}?`, a: n2ip(bc), why: `Set all host bits to 1 → ${n2ip(bc)}` };
    case 4: return { q: `First usable host in ${addr}?`, a: n2ip(net + 1), why: `Network ${n2ip(net)} + 1` };
    case 5: return { q: `Last usable host in ${addr}?`, a: n2ip(bc - 1), why: `Broadcast ${n2ip(bc)} − 1` };
    case 6: { const d = ri(1, 254); return { q: `Convert ${d} to 8-bit binary.`, a: bin8(d), why: `${d} = ${bin8(d)}` }; }
    case 7: { const d = ri(1, 254); return { q: `Convert ${bin8(d)} to decimal.`, a: String(d), why: `${bin8(d)} = ${d}` }; }
    default: { const h = ri(5, 900); let pre = 30; while (2 ** (32 - pre) - 2 < h) pre--; return { q: `Longest prefix (smallest subnet) that fits ${h} hosts? (answer like /26)`, a: `/${pre}`, alt: [String(pre)], why: `Need 2^n − 2 ≥ ${h} → n=${32 - pre} host bits → /${pre}` }; }
  }
}
export default function Sprint({ uid, prof }: { uid: string; prof: Profile }) {
  const [qs, setQs] = useState<Item[]>(() => Array.from({ length: 10 }, make)), [i, setI] = useState(0), [v, setV] = useState(""), [res, setRes] = useState<boolean | null>(null), [sc, setSc] = useState(0), [end, setEnd] = useState(false), [t0, setT0] = useState(Date.now());
  const q = qs[i];
  const check = () => { if (res !== null || !v.trim()) return; const ok = [q.a, ...(q.alt ?? [])].some(x => norm(x) === norm(v)); setRes(ok); if (ok) setSc(s => s + 1); };
  const next = () => { if (i + 1 >= qs.length) { setEnd(true); bump(uid, prof, sc, sc > (prof.best?.sprint ?? 0) ? { "best.sprint": sc } : {}); } else { setI(i + 1); setV(""); setRes(null); } };
  const again = () => { setQs(Array.from({ length: 10 }, make)); setI(0); setV(""); setRes(null); setSc(0); setEnd(false); setT0(Date.now()); };
  if (end) return <div className="card"><h2>⚡ Sprint finished: {sc}/10</h2><p>+{sc} XP · best {Math.max(sc, prof.best?.sprint ?? 0)}/10 · {Math.round((Date.now() - t0) / 1000)}s</p><button type="button" onClick={again}>Run again</button></div>;
  return <div className="card"><h2>⚡ Subnet Sprint</h2><div className="bar"><i style={{ width: `${(i / 10) * 100}%` }} /></div>
    <p className="mu">Question {i + 1}/10 · score {sc}. Fresh numbers every run, so you cannot memorise it.</p>
    <p className="qstem"><b>{q.q}</b></p>
    <input value={v} disabled={res !== null} autoFocus autoCapitalize="off" spellCheck={false} onChange={e => setV(e.target.value)} onKeyDown={e => e.key === "Enter" && (res === null ? check() : next())} placeholder="Type your answer and press Enter" />
    {res === null ? <button type="button" onClick={check}>Check</button> : <>
      <p className="verdict">{res ? "✅ Correct" : `❌ Answer: ${q.a}`}</p><p className="mu">{q.why}</p><button type="button" onClick={next}>{i + 1 >= qs.length ? "Finish" : "Next →"}</button></>}
  </div>;
}
