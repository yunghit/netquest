// NetQuest data model. Replaces src/types.ts
export interface Quiz { q: string; options: string[]; answer: number; why: string }
export interface Step { title: string; marks?: number; brief: string; solution?: string }
export interface Module {
  id?: string; order: number; emoji: string; title: string; learn: string;
  code?: string; quiz: Quiz[]; lab?: { task: string; solution: string }; projects?: Step[];
  imageUrl?: string; xp?: number; week?: string;
}

export type QType = "mc" | "short" | "calc" | "label" | "match" | "order" | "fill" | "project";
/** one typed value, e.g. a subnet mask. `tol` = allowed numeric error. `text` forces text (not number) compare. */
export interface CalcPart { label: string; answer: string; alt?: string[]; tol?: number; unit?: string; text?: boolean }
export interface LabelItem { n: number; answer: string; alt?: string[] }
export interface Blank { answer: string; alt?: string[] }
export interface BankQ {
  id?: string; topic: number; type: QType; q?: string; marks?: number; why?: string; hint?: string;
  diagram?: string; image?: string;                 // optional figure (inline SVG html, or file in /notes)
  options?: string[]; answer?: number;              // mc
  model?: string; keywords?: string[][];            // short: model answer + groups of synonyms to look for
  parts?: CalcPart[]; steps?: string;               // calc: several auto-checked boxes + worked solution
  labels?: LabelItem[]; bank?: string[];            // label: numbered targets on the diagram, optional word bank
  pairs?: [string, string][];                       // match
  items?: string[];                                 // order (given in the CORRECT order)
  blanks?: Blank[];                                 // fill (q contains ___ for each blank)
  title?: string; brief?: string; solution?: string; // project
}
export interface Profile {
  xp: number; done: Record<string, boolean>; steps?: Record<string, boolean>;
  qdone?: Record<string, number>;                   // best score 0-100 per bank question
  stars?: Record<string, number>;                   // 0-3 per lesson
  best?: Record<string, number>;                    // best boss / sprint scores
  role: "student" | "admin"; email: string; streak?: number; last?: string;
}
