/**
 * Bilan d'une session : titre qui varie, phrase qui nomme la performance (ou ce qui a manqué),
 * prochaine récompense. Module pur : il ne lit que des nombres et le profil.
 */
import { SPOTS, objectiveLabel, type Objective, type Spot } from '../game/levels';
import { BOARDS, RIDERS } from './riders';
import { starCount, type Profile } from './profile';

/** Titres de victoire : ils changent d'une session à l'autre. */
export const WIN_TITLES = [
  'Session de feu !',
  'Plaqué net !',
  'Port-Cobalt applaudit',
  'Quel style !',
  'Les mouettes en restent baba',
  'Ride en or',
  'Le spot est à toi',
  'Combo de légende',
] as const;
export const FAIL_TITLE = 'Pas d’étoile cette fois';

/** Ce que le bilan sait de la session (sans dépendre de la simulation). */
export interface SessionSummary {
  spot: Spot;
  score: number;
  bestCombo: number;
  bails: number;
  tags: number;
  /** Nombre de bombes du spot. */
  tagsTotal: number;
  newObjectives: string[];
  newBest: boolean;
  /** Record du spot avant cette session (0 s'il n'y en avait pas). */
  prevBest: number;
}

/** Une victoire : au moins une étoile gagnée ou un nouveau record. */
export const isWin = (s: SessionSummary): boolean => s.newObjectives.length > 0 || s.newBest;

export function sessionTitle(seed: number, s: SessionSummary): string {
  if (!isWin(s)) return FAIL_TITLE;
  return WIN_TITLES[Math.abs(Math.floor(seed + s.score)) % WIN_TITLES.length]!;
}

const nb = (n: number): string => Math.round(n).toLocaleString('fr-FR');
const pl = (n: number, one: string, many: string): string => `${nb(n)} ${n > 1 ? many : one}`;

/** L'objectif de score le plus proche qui reste à décrocher, pour dire ce qui a manqué. */
function closestScore(s: SessionSummary, done: (id: string) => boolean): (Objective & { kind: 'score' }) | null {
  for (const o of s.spot.objectives) if (o.kind === 'score' && !done(o.id)) return o;
  return null;
}

/** Une phrase qui nomme ce que le joueur a fait, ou ce qui lui a manqué. */
export function performanceLine(s: SessionSummary, done: (id: string) => boolean): string {
  if (isWin(s)) {
    const stars = s.newObjectives.length ? `${pl(s.newObjectives.length, 'étoile décrochée', 'étoiles décrochées')}` : 'Nouveau record';
    const combo = s.bestCombo > 0 ? `, meilleur combo de ${nb(s.bestCombo)} points` : '';
    const bombs = s.tagsTotal > 0 && s.tags === s.tagsTotal ? `, les ${s.tagsTotal} bombes ramassées` : '';
    const clean = s.bails === 0 ? ', sans une seule chute' : '';
    const record = s.newObjectives.length && s.newBest && s.prevBest > 0 ? ` et record battu de ${nb(s.score - s.prevBest)} points` : '';
    return `${stars}${record}${combo}${bombs}${clean}.`;
  }
  const target = closestScore(s, done);
  const gap = target ? target.target - s.score : s.prevBest - s.score;
  const missing = target ? `Il manquait ${pl(gap, 'point', 'points')} pour « ${objectiveLabel(target)} »` : gap > 0 ? `Il manquait ${pl(gap, 'point', 'points')} pour battre ton record` : 'Record égalé, pas battu';
  const why = s.bails > 0 ? ` : ${pl(s.bails, 'chute a', 'chutes ont')} effacé tes combos en cours.` : ' : enchaîne plus de figures avant de te poser.';
  return `${missing}${why}`;
}

/** Ce qui attend le joueur : affiché en dernier sur le bilan. */
export function nextReward(p: Profile): string {
  const stars = starCount(p);
  const locked = SPOTS.find((sp) => sp.unlock > stars);
  if (locked) return `Encore ${pl(locked.unlock - stars, 'étoile', 'étoiles')} pour ouvrir ${locked.name}.`;
  const rider = RIDERS.find((r) => !p.riders.includes(r.id));
  if (rider) return rider.price <= p.cash ? `${rider.name} peut rejoindre ta bande dès maintenant.` : `Encore ${nb(rider.price - p.cash)} pièces pour recruter ${rider.name}.`;
  const board = BOARDS.find((b) => !p.boards.includes(b.id));
  if (board) return board.price <= p.cash ? `La planche ${board.name} t’attend à la boutique.` : `Encore ${nb(board.price - p.cash)} pièces pour la planche ${board.name}.`;
  const total = SPOTS.reduce((n, sp) => n + sp.objectives.length, 0);
  return stars < total ? `Plus que ${pl(total - stars, 'étoile', 'étoiles')} pour boucler Port-Cobalt.` : 'Port-Cobalt n’a plus de secrets pour toi : bats tes records !';
}
