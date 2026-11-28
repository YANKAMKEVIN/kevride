# KEVRIDE — Les spots de Port-Cobalt

Jeu de skate à figures et combos, jouable dans le navigateur, au clavier, à la manette ou au doigt sur téléphone.

**Jouer :** https://yankamkevin.github.io/kevride/

## Le jeu

Tu as deux minutes par session pour enchaîner les figures sur six spots de Port-Cobalt, du Quai des Mouettes à La Cuvette. Chaque spot a cinq objectifs : deux scores, un combo, cinq bombes de peinture à ramasser, et un défi propre au spot (gap, grind long, manual, rotation 540, Double Kickflip, spécial). Les étoiles débloquent les spots suivants, et les pièces gagnées paient les riders, les planches et l'entraînement.

- **Figures :** flips (double flip si tu réappuies), grabs tenus, rotations par demi-tours, grinds et slides sur rails et ledges, manuals avec jauge d'équilibre, spécial propre à chaque rider quand la jauge est pleine.
- **Combos :** base × multiplicateur, encaissés à la réception, perdus à la chute. Répéter la même figure rapporte de moins en moins.
- **Carrière :** 4 riders, 6 planches, 4 stats à entraîner, carnet de figures, records par spot.
- **Sauvegarde :** automatique, versionnée, avec copie de secours, export et import dans les réglages.

## Commandes

| Action | Clavier | Tactile |
| --- | --- | --- |
| Pousser / freiner, direction des figures | Flèches, ZQSD ou WASD | Joystick |
| Ollie (maintenir pour charger) | Espace | SAUT |
| Flip | J | FLIP |
| Grab | K | GRAB |
| Grind / manual | L | GRIND |
| Pause | Échap | ⏸ |

Mode gaucher et aide à la réception dans les réglages.

## Technique

- Vite + TypeScript strict, aucune dépendance de jeu (seulement deux polices).
- Simulation à pas fixe (1/120 s), déterministe, séparée du rendu : `src/game` (terrain, rider, figures, combos, session, bot), `src/career`, `src/save`, `src/render`, `src/audio`, `src/input`, `src/ui`.
- Rendu Canvas 2D : décors en parallaxe mis en cache, rider procédural animé, particules, plafond de résolution et qualité automatique pour les téléphones.
- Son et musique synthétisés en WebAudio.

## Tests et CI

```bash
npm ci
npm test        # 109 tests : physique, figures, combos, terrain, sauvegarde, carrière,
                # faisabilité prouvée des 30 objectifs, carrière complète simulée
npm run build
npm run e2e     # parcours complet dans Chromium, bureau puis téléphone tactile
npm run ci      # tout d'un coup
```

La CI GitHub Actions bloque sur le typage, le lint, les tests, le build et le parcours navigateur, puis publie sur GitHub Pages.
