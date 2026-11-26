// NetQuest nav. Replaces src/components/Nav.tsx
import { NavLink } from "react-router-dom";
import { signOut } from "firebase/auth";
import { auth } from "../firebase";
import { BADGES, EXTRA_BADGES, levelInfo } from "../game";
import type { Profile } from "../types";

const student: [string, string, string][] = [
  ["/", "🏠", "Home"], ["/sprint", "⚡", "Sprint"], ["/boss", "⚔️", "Boss"],
  ["/materials", "📎", "Files"], ["/leaderboard", "🏆", "Ranks"], ["/history", "🕘", "History"],
];
const admin: [string, string, string][] = [
  ["/admin", "🛠️", "Dashboard"], ["/learn", "📚", "Student view"], ["/materials", "📎", "Files"], ["/leaderboard", "🏆", "Ranks"],
];

export default function Nav({ prof }: { prof: Profile }) {
  const isAdmin = prof.role === "admin";
  const items = isAdmin ? admin : student;
  const xp = prof.xp ?? 0;
  const lv = levelInfo(xp);
  return (
    <header className="top">
      <div className="brand">
        <img src="/icon.png" alt="NetQuest" />
        <div className="brand-copy">
          <b>NetQuest{isAdmin && <span style={{ fontSize: 10, padding: "3px 8px", borderRadius: 99, background: "var(--a1)", color: "#fff", marginLeft: 7, letterSpacing: "0.08em" }}>ADMIN</span>}</b>
          <small><span className="brand-kicker">NETWORK LAB</span><span aria-hidden="true"> · </span>{isAdmin ? prof.email : "COMP 331"}</small>
        </div>
        <button type="button" className="ghost" aria-label="Sign out of NetQuest" onClick={() => signOut(auth)}>Sign out</button>
      </div>
      {!isAdmin && (
        <div className="xp" aria-label={`Level ${lv.level} ${lv.title}, ${xp} experience points`}>
          <span className="xp-level">LV {lv.level} · {lv.title}</span>
          <div className="bar" aria-hidden="true"><i style={{ width: `${lv.pct}%` }} /></div>
          <span>{xp} XP <span aria-hidden="true">·</span> 🔥 {prof.streak ?? 0}</span>
        </div>
      )}
      <nav aria-label="Primary navigation">
        {items.map(([to, icon, title]) => <NavLink key={to} to={to} end><span aria-hidden="true">{icon}</span> {title}</NavLink>)}
      </nav>
      {!isAdmin && (
        <div className="badges" aria-label="Badges">
          {BADGES.map(b => <img key={b.name} title={b.name} alt={b.name} src={`/${b.img}`} style={{ opacity: b.ok(prof) ? 1 : 0.22, filter: b.ok(prof) ? "none" : "grayscale(1)" }} />)}
          {EXTRA_BADGES.map(b => <span key={b.name} className="ebadge" title={b.name} style={{ opacity: b.ok(prof) ? 1 : 0.22, filter: b.ok(prof) ? "none" : "grayscale(1)" }}>{b.emoji}</span>)}
        </div>
      )}
    </header>
  );
}
