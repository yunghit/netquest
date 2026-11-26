// NetQuest: NEW file src/bankCache.ts
// Caches each lesson's question bank in memory for the browser session so Firestore reads stay low
// (free plan = 50,000 reads/day). Admin import clears it.
import { collection, getDocs, query, where } from "firebase/firestore";
import { db } from "./firebase";
import type { BankQ } from "./types";

const cache = new Map<number, Promise<BankQ[]>>();
export function loadTopic(topic: number): Promise<BankQ[]> {
  if (!cache.has(topic)) {
    cache.set(topic, getDocs(query(collection(db, "questions"), where("topic", "==", topic)))
      .then(s => s.docs.map(x => ({ ...(x.data() as BankQ), id: x.id })).sort((a, b) => (a.id ?? "").localeCompare(b.id ?? "")))
      .catch(e => { cache.delete(topic); throw e; }));
  }
  return cache.get(topic)!;
}
export const clearBankCache = () => cache.clear();
