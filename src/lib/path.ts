/** The road to playing jazz: every topic in order, with what it is good for. */
import { skillReport, type SkillReport } from './learning';
import type { Progress } from './progress-model';
import { SKILLS, type SkillId } from './questions';

export interface Station {
  skill: SkillId;
  name: string;
  /** What it gives him at the piano. */
  goal: string;
  /** Lessons that taught it. */
  lessons: number[];
  /** Mini lesson (src/content/minis/<slug>.md), for topics no lesson has reached. */
  mini?: string;
  /** Another place to practise it. */
  extra?: { href: string; label: string };
}
export interface Stage {
  title: string;
  stations: Station[];
}

type Row = [skill: SkillId, goal: string, lessons?: number[], extra?: Station['extra']];
const station = ([skill, goal, lessons = [], extra]: Row): Station => {
  const s = SKILLS.find((x) => x.id === skill)!;
  return { skill, name: s.name, goal, lessons, mini: s.mini, extra };
};

export const STAGES: Stage[] = [
  {
    title: 'Τα θεμέλια',
    stations: ([
      ['note', 'Διαβάζεις ένα lead sheet χωρίς να μετράς γραμμές', [], { href: '/drill/', label: 'Δρόμος Πενταγράμμου' }],
      ['iv', 'Χτίζεις μόνος σου κάθε συγχορδία και κλίμακα', [1]],
      ['keys', 'Ξέρεις ποιες νότες έχει κάθε τονικότητα', [3, 4, 5]],
      ['ch', 'Βλέπεις ένα σύμβολο και βρίσκεις τις νότες', [2, 5]],
    ] as Row[]).map(station),
  },
  {
    title: 'Η αρμονία μιας τονικότητας',
    stations: ([
      ['deg', 'Σκέφτεσαι με αριθμούς, άρα μεταφέρεις ένα κομμάτι σε άλλη τονικότητα', [6]],
      ['fn', 'Καταλαβαίνεις πού πάει η αρμονία πριν φτάσει', [7]],
      ['gt', 'Παίζεις ii–V–I με δύο νότες στο δεξί', [9]],
    ] as Row[]).map(station),
  },
  {
    title: 'Για να αυτοσχεδιάζεις',
    stations: ([
      ['sc', 'Οι πρώτες νότες για solo που δουλεύουν παντού', [3, 4, 6, 7]],
      ['rh', 'Ακούγεσαι jazz ακόμα και με λίγες νότες', [8]],
      ['ear', 'Παίζεις αυτό που ακούς στο μυαλό σου', [], { href: '/practice/#ear', label: 'Ακουστική εξάσκηση' }],
      ['mode', 'Ξέρεις ποιες νότες ταιριάζουν σε κάθε συγχορδία'],
    ] as Row[]).map(station),
  },
  {
    title: 'Ο ήχος της jazz',
    stations: ([
      ['ten', 'Βάζεις χρώμα πάνω από απλές συγχορδίες'],
      ['voic', 'Το αριστερό σου συνοδεύει όπως στους δίσκους'],
      ['min', 'Παίζεις και το δεύτερο μισό του Autumn Leaves'],
    ] as Row[]).map(station),
  },
  {
    title: 'Μέσα στα κομμάτια',
    stations: ([
      ['sec', 'Εξηγείς τις «ξένες» συγχορδίες στα standards'],
      ['form', 'Παίζεις ένα blues με άλλους από την πρώτη μέρα'],
      ['tri', 'Αλλάζεις μια γνωστή αρμονία με δικό σου τρόπο'],
      ['alt', 'Δημιουργείς ένταση και τη λύνεις'],
    ] as Row[]).map(station),
  },
];
export const STATIONS: Station[] = STAGES.flatMap((s) => s.stations);

export type StationState = 'done' | 'going' | 'new';
/** Done means known well past the first level. */
export const stationState = (r: SkillReport): StationState => (r.answers === 0 ? 'new' : r.verdict === 'good' && r.level >= 2 ? 'done' : 'going');

/** Where he is on the road: the first station that is not done. */
export const nextStation = (p: Progress, now: number): Station | undefined => STATIONS.find((s) => stationState(skillReport(p, s.skill, now)) !== 'done');
