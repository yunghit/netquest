// NetQuest admin. Replaces src/pages/Admin.tsx
// New: one "Import content" button that accepts MANY json files at once (lessons, question banks, exams).
// Every item has a stable id, so importing the same file twice overwrites instead of duplicating.
import AdminStats from "./AdminStats"; import AdminTeam from "./AdminTeam";
import { useEffect, useState } from "react";
import { addDoc, collection, deleteDoc, doc, getDocs, orderBy, query, setDoc, writeBatch } from "firebase/firestore";
import { db, uploadImage } from "../firebase"; import { clearBankCache } from "../bankCache"; import type { Module } from "../types";
const blank = { order: 99, emoji: "📘", title: "", learn: "", code: "", quiz: [] as Module["quiz"], lab: undefined as Module["lab"], imageUrl: "" };
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
export default function Admin() {
  const [list, setList] = useState<Module[]>([]); const [f, setF] = useState<Module>(blank); const [quiz, setQuiz] = useState("[]"); const [msg, setMsg] = useState(""); const [log, setLog] = useState<string[]>([]);
  const load = () => getDocs(query(collection(db, "modules"), orderBy("order"))).then(s => setList(s.docs.map(d => ({ ...(d.data() as Module), id: d.id }))));
  useEffect(() => { load(); }, []);
  const save = async () => { try { const data = { ...f, quiz: JSON.parse(quiz) }; delete (data as any).id; f.id ? await setDoc(doc(db, "modules", f.id), data) : await addDoc(collection(db, "modules"), data); setF(blank); setQuiz("[]"); setMsg("Saved ✅"); load(); } catch (e: any) { setMsg(e.message); } };
  const importMany = async (files: FileList) => {
    const out: string[] = []; setLog([]);
    for (const file of Array.from(files)) {
      try {
        const d = JSON.parse(await file.text());
        if (Array.isArray(d)) { for (const m of d) { const { id, ...rest } = m; await setDoc(doc(db, "modules", id ?? slug(m.title)), rest); } out.push(`✅ ${file.name}: ${d.length} lesson(s)`); }
        else if (d.bank) { for (let i = 0; i < d.bank.length; i += 400) { const b = writeBatch(db); d.bank.slice(i, i + 400).forEach((q: any, k: number) => { const { id, ...rest } = q; b.set(doc(db, "questions", id ?? `${slug(file.name)}-${i + k}`), rest); }); await b.commit(); } out.push(`✅ ${file.name}: ${d.bank.length} question(s)`); }
        else if (d.sections) { await setDoc(doc(db, "exams", d.id ?? slug(d.title)), (({ id, ...r }) => r)(d)); out.push(`✅ ${file.name}: exam "${d.title}"`); }
        else out.push(`⚠️ ${file.name}: not recognised (needs a lesson array, {bank:[…]} or {sections:[…]})`);
      } catch (e: any) { out.push(`❌ ${file.name}: ${e.message}`); }
      setLog([...out]);
    }
    clearBankCache(); load();
  };
  const set = (k: keyof Module) => (e: any) => setF({ ...f, [k]: k === "order" ? +e.target.value : e.target.value });
  return <div><AdminStats /><AdminTeam />
    <div className="card"><h3>📥 Import content</h3><p className="mu">Select <b>many</b> files at once: lesson files, question banks and exams. Safe to repeat: items overwrite by id.</p>
      <input type="file" accept=".json" multiple onChange={e => e.target.files?.length && importMany(e.target.files)} />
      {log.map((l, i) => <div key={i}>{l}</div>)}</div>
    <div className="card"><h3>{f.id ? "Edit" : "New"} lesson</h3><input placeholder="Title" value={f.title} onChange={set("title")} /><input placeholder="Emoji" value={f.emoji} onChange={set("emoji")} /><input type="number" placeholder="Order" value={f.order} onChange={set("order")} />
      <textarea rows={4} placeholder="Lesson (HTML)" value={f.learn} onChange={set("learn")} /><textarea rows={4} placeholder="Code" value={f.code} onChange={set("code")} />
      <textarea rows={4} placeholder='Warm-up quiz JSON: [{"q":"","options":["a","b"],"answer":0,"why":""}]' value={quiz} onChange={e => setQuiz(e.target.value)} />
      <input type="file" accept="image/*" onChange={async e => e.target.files?.[0] && setF({ ...f, imageUrl: await uploadImage(e.target.files[0]) })} />{f.imageUrl && <small>Image uploaded ✅</small>}
      <button type="button" onClick={save}>Save</button><p>{msg}</p></div>
    {list.map(m => <div className="card" key={m.id}>{m.emoji} {m.title} <small className="mu">({m.id})</small><button type="button" onClick={() => { setF(m); setQuiz(JSON.stringify(m.quiz)); }}>Edit</button><button type="button" onClick={async () => { await deleteDoc(doc(db, "modules", m.id!)); load(); }}>Delete</button></div>)}</div>;
}
