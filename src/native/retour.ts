/** Ce que fait le bouton retour du téléphone. */
export type ActionRetour = 'pause' | 'reprendre' | 'spots' | 'title' | 'quitter';

/**
 * Bouton retour : en pleine session il met en pause (jamais de sortie au milieu d'un combo), en
 * pause il fait repartir, pendant le compte à rebours il ramène aux spots ; chaque écran remonte
 * comme sa flèche « ← » (briefing et bilan vers les spots, le reste vers le titre), et au titre on
 * quitte l'appli. `apresSession` : la Bande a été ouverte depuis le bilan d'une session.
 */
export function actionRetour(ecran: string, phase: string, apresSession = false): ActionRetour {
  if (ecran === 'play') {
    if (phase === 'paused') return 'reprendre';
    return phase === 'play' ? 'pause' : 'spots';
  }
  if (ecran === 'title') return 'quitter';
  if (ecran === 'brief' || ecran === 'results') return 'spots';
  if (ecran === 'shop') return apresSession ? 'spots' : 'title';
  return 'title';
}
