# NetQuest (COMP 331 Computer Networks)
Gamified study app: lecture notes with every diagram, label-the-diagram / calculation / written-answer practice, timed exams, Subnet Sprint, Boss Gauntlet, and **Pax**, an AI tutor (Google Gemini) that answers from each lesson's notes and quizzes the student.

* **Frontend:** React + TypeScript + Vite (`src/`), hash routing, Firebase Auth + Firestore.
* **Backend:** one Cloudflare Worker (`worker/index.js`) that serves the built site and handles `POST /api/tutor` (verifies the Firebase login, then calls Gemini). Secrets: `GEMINI_API_KEY`, `FIREBASE_PROJECT_ID`.
* **Hosting:** Cloudflare (`wrangler.jsonc`), built from GitHub with `npm run build` then `npx wrangler deploy`.

Full step-by-step (accounts, Firebase, rules, Gemini key, GitHub, Cloudflare): see `SETUP_NETQUEST.md` in the kit.
Build-time variables (Cloudflare "Build variables"): `VITE_FB_API_KEY`, `VITE_FB_AUTH_DOMAIN`, `VITE_FB_PROJECT_ID`, `VITE_FB_APP_ID`, `VITE_CLD_CLOUD`, `VITE_CLD_PRESET`. Optional for the APK: `VITE_TUTOR_URL`.
Content (lessons, question banks, exams) is imported from the Admin page, not stored in the repo.
