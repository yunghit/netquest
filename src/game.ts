// NetQuest game layer. Replaces src/game.ts
import { addDoc, collection, doc, increment, setDoc, updateDoc } from "firebase/firestore";
import { db } from "./firebase";
import type { Profile } from "./types";

export async function bump(uid: string, p: Profile, gain: number, extra: Record<string, unknown> = {}) {
  const today = new Date().toDateString(), y = new Date(Date.now() - 864e5).toDateString();
  const streak = p.last === today ? p.streak ?? 1 : p.last === y ? (p.streak ?? 0) + 1 : 1;
  await updateDoc(doc(db, "users", uid), { xp: increment(gain), streak, last: today, ...extra });
  await setDoc(doc(db, "leaderboard", uid), { name: p.email.split("@")[0], xp: increment(gain), streak }, { merge: true });
}
export const saveAttempt = (uid: string, examId: string, title: string, score: number, total: number) =>
  addDoc(collection(db, "users", uid, "attempts"), { examId, title, score, total, at: Date.now() });

/* ---------- levels ---------- */
export const LEVELS = ["Cable Rookie", "Packet Pusher", "Switch Tinkerer", "Subnet Scout", "Router Ranger",
  "Protocol Knight", "Gateway Guardian", "Packet Wizard", "Network Architect", "Internet Legend"];
export const levelFloor = (n: number) => 50 * n * (n - 1);          // XP needed to reach level n
export function levelInfo(xp: number) {
  let n = 1; while (xp >= levelFloor(n + 1)) n++;
  const lo = levelFloor(n), hi = levelFloor(n + 1);
  return { level: n, title: LEVELS[Math.min(n - 1, LEVELS.length - 1)], into: xp - lo, span: hi - lo, toNext: hi - xp, pct: Math.round(((xp - lo) / (hi - lo)) * 100) };
}

/* ---------- XP per question type (full marks) ---------- */
export const XP_BASE: Record<string, number> = { mc: 5, fill: 6, match: 8, order: 8, label: 10, calc: 12, short: 10, project: 0 };
export const starsFor = (pct: number) => (pct >= 0.9 ? 3 : pct >= 0.7 ? 2 : pct >= 0.4 ? 1 : 0);

/* ---------- badges ---------- */
const count = (p: Profile, tag: string) => Object.keys(p.qdone ?? {}).filter(k => k.includes(`-${tag}-`) && (p.qdone![k] ?? 0) >= 70).length;
export const BADGES = [
  { img: "badge-1.png", name: "First Steps", ok: (p: Profile) => Object.keys(p.done).length >= 1 },
  { img: "badge-2.png", name: "Halfway Hero", ok: (p: Profile) => Object.keys(p.done).length >= 7 },
  { img: "badge-3.png", name: "Course Clear", ok: (p: Profile) => Object.keys(p.done).length >= 14 },
  { img: "badge-4.png", name: "XP Hunter", ok: (p: Profile) => p.xp >= 1500 },
  { img: "badge-5.png", name: "On Fire", ok: (p: Profile) => (p.streak ?? 0) >= 3 }];
export const EXTRA_BADGES = [
  { emoji: "🧮", name: "Subnet Master (15 calculations)", ok: (p: Profile) => count(p, "calc") >= 15 },
  { emoji: "🏷️", name: "Cable Whisperer (8 label questions)", ok: (p: Profile) => count(p, "label") >= 8 },
  { emoji: "⚔️", name: "Boss Slayer (Gauntlet 80%+)", ok: (p: Profile) => (p.best?.boss ?? 0) >= 80 },
  { emoji: "⚡", name: "Sprinter (Subnet Sprint 9/10)", ok: (p: Profile) => (p.best?.sprint ?? 0) >= 9 }];
