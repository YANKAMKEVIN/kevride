# KEVRIDE — Les spots de Port-Cobalt

Jeu de skate à figures et combos, jouable dans le navigateur, au clavier, à la manette ou au doigt sur téléphone.

**Jouer :** https://yankamkevin.github.io/kevride/

## Le jeu

Tu as deux minutes par session pour enchaîner les figures sur six spots de Port-Cobalt, du Quai des Mouettes à La Cuvette. Chaque spot a cinq objectifs : deux scores, un combo, cinq bombes de peinture à ramasser, et un défi propre au spot (gap, grind long, manual, rotation 540, Double Kickflip, spécial). Les étoiles débloquent les spots suivants, et les pièces gagnées paient les riders, les planches et l'entraînement.

- **Figures :** flips (double flip si tu réappuies), grabs tenus, rotations par demi-tours, grinds et slides sur rails et ledges, manuals avec jauge d'équilibre, spécial propre à chaque rider quand la jauge est pleine.
- **Combos :** base × multiplicateur, encaissés à la réception, perdus à la chute. Répéter la même figure rapporte de moins en moins.
- **Carrière :** 4 riders, 6 planches, 4 stats à entraîner, carnet de figures, records par spot.
- **Sauvegarde :** automatique, versionnée, avec copie de secours, export et import dans les réglages.

## Premier lancement et accueil (version 1.3)

- **Un seul gros bouton sous le pouce** (centré à 75 % de la hauteur, 320 × 64 px) : « Jouer » pour un nouveau joueur, puis « Spot N » (le spot qui attend). Spots, La Bande, Carnet et Réglages passent en boutons discrets.
- **Un toucher pour rider** : un nouveau joueur part directement sur le Quai des Mouettes. Ensuite, deux touchers (briefing puis « C'est parti ! »).
- **Premier geste guidé** : une main fantôme appuie sur SAUT (Espace au clavier), le bouton est éclairé et le reste assombri. Elle laisse passer le doigt et disparaît pour toujours au premier ollie (drapeau `firstMove` dans la sauvegarde v3).
- **Bilan** : 8 titres de victoire qui varient, une phrase qui nomme la performance, des éléments qui arrivent toutes les 0,3 s (sans délai en mouvement réduit) et la prochaine récompense en dernier. Sans étoile, le bilan est court, dit ce qui a manqué et « Rejouer » reste sous le pouce.
- **Lisibilité** : texte d'encre sur le corail (6,1:1), tous les textes à 4,5:1 au moins, étoiles pleines ★ ou creuses ☆ (la forme dit l'état, pas seulement la couleur), toutes les cibles à 44 px au moins.

## Le combo qui claque (version 1.4)

- **Tampon de combo** : quand un combo est encaissé, un grand mot frappe l'écran avec ses points, selon cinq paliers : « PROPRE ! » dès 300 points, « SOLIDE ! », « ÉNORME ! », « DINGUE ! » et « LÉGENDAIRE ! » à partir de 15 000. Plus le palier est haut, plus le tampon est chargé et reste longtemps.
- **Gamelle** : son propre tampon, qui tremble, avec les points perdus barrés.
- **Score qui défile** jusqu'à sa nouvelle valeur (0,35 à 0,9 s selon le gain). La boîte rebondit, et le multiplicateur du combo saute à chaque hausse.
- **Sensations** : coup de zoom de la caméra et motif de vibration gradués selon le palier, et un motif sec pour la gamelle. En mouvement réduit, ni zoom ni rebond.
- **Téléphone en paysage** : le bouton pause (désormais 44 px) passe dans la ligne du haut et ne chevauche plus la jauge du spécial.

Le code : `src/ui/stamp.ts` (module pur), `src/ui/hud.ts`, `src/render/camera.ts` (`punch`). Les contrôles : `tests/stamp.test.ts` et le parcours mobile de `e2e/playthrough.mjs` (tampon vu, pause sans chevauchement).

## Premier plan peint (version 1.5)

Les immeubles du premier plan étaient des silhouettes violettes unies posées sur les décors peints : ils juraient. Ils sont maintenant repeints dans le même style que l'illustration : chaque immeuble prend un enduit du port (ocre, terre cuite, sable, rose) fondu dans la palette du spot, les toits reçoivent un liseré doré du couchant, les façades sont éclairées en haut et ombrées au pied, avec des coups de pinceau, des fenêtres en rangées et des volets bleu canard (fenêtres allumées la nuit). Calculs purs dans `src/render/paint.ts`, testés dans `tests/paint.test.ts`.

## Le quai peint (version 1.6)

- Le sol n'est plus une bande grise et unie sous les décors peints : c'est un vieux quai de pierre chaude, fondu dans la couleur du sol de chaque spot.
- Grandes dalles en rangs décalés, joints sombres et irréguliers, une nuance par dalle, une arête éclairée et quelques coups de pinceau d'usure.
- Au bord, une margelle de pierre claire, avec ses joints et son ombre, sur laquelle glisse la lumière du couchant (celle des néons la nuit).
- Les dalles sont fixées au monde : elles défilent avec le décor, sans scintiller, et suivent les pentes.

![Avant / après : le quai peint](docs/captures/quai-avant-apres.webp)

Le code : `src/render/quay.ts`. Les contrôles : `tests/quay.test.ts` et le parcours mobile `e2e/playthrough.mjs`, qui lit les pixels du sol et vérifie qu'il est nuancé et en pierre chaude.

## Kev comme sur l'écran titre

Le rider dessiné en jeu reprend le look de l'illustration titre : sweat corail trop grand (capuche rabattue, cordons crème, poignets côtelés, t-shirt blanc qui dépasse), baggy bleu roi coupé au-dessus du mollet, chaussettes blanches à deux rayures, baskets crème à semelle gomme, casquette bleu roi, boucles qui débordent, oeil mi-clos et bracelet turquoise. Les trois autres riders profitent des mêmes vêtements avec leurs couleurs et leur coiffure (`hairStyle`).

![Écran titre, Kev avant, Kev après, puis en jeu](docs/captures/kev-titre-avant-apres.webp)

Le code : `src/render/rider.ts` (`leg`, `arm`, `torso`, `drawHead`, `shoe`), les couleurs dans `src/career/riders.ts`. Le contrôle : `tests/riders.test.ts`.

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

## Appli Android

L'APK se télécharge depuis le téléphone : <https://github.com/yankamkevin/kevride/releases/latest/download/kevride.apk> (l'ouvrir, puis autoriser l'installation).

- Plein écran, toujours en paysage, écran toujours allumé, icône et écran de démarrage tirés du jeu lui-même (le rider en plein saut sur les toits de Port-Cobalt).
- Bouton retour :
  - en session, il met en pause ; en pause, il fait repartir ;
  - pendant le compte à rebours, il ramène aux spots ;
  - chaque écran remonte comme sa flèche « ← » : briefing et bilan vers les spots, le reste vers le titre ;
  - au titre, il quitte l'appli.
- Quand l'appli passe derrière, la session se met en pause, le son se coupe et le profil est sauvegardé.
- Tout est embarqué : l'appli marche hors ligne.

La CI (`.github/workflows/android.yml`) construit l'APK, le fait jouer au doigt sur un émulateur Android (`e2e/android.mjs` : bouton SAUT, joystick, bouton retour, arrière-plan, rotation) puis le publie dans les Releases à chaque fusion. Signature : secrets `ANDROID_KEYSTORE_BASE64` et `ANDROID_KEYSTORE_PASSWORD`, créés par `bash mobile/creer-cle.sh`.

## Appli iOS

Le même jeu existe en appli iPhone et iPad (Capacitor), construite et lancée sur un simulateur iPhone à chaque PR (`.github/workflows/ios.yml`, `e2e/ios.mjs`).

- **Usages d'iOS** : plein écran sans barre d'état, indicateur d'accueil discret (un premier glisser du bas ne quitte pas la partie par mégarde), interface hors de l'encoche et de la barre d'accueil (`env(safe-area-inset-*)`), pas de rebond de la page. Le **glisser depuis le bord gauche** fait ce que fait le bouton retour d'Android ; l'appli ne se ferme jamais d'elle-même (règle de l'App Store). En arrière-plan, la partie se met en pause.
- **Icône et démarrage** : `npm run mobile:icones-ios` (même source que l'icône Android).
- **Version** : `npm run mobile:ios` reprend la version de `package.json` (et le numéro de build, comme le versionCode d'Android).

```bash
npm run mobile:ios      # jeu construit -> ios/ (Mac avec Xcode pour la suite)
open ios/App/App.xcodeproj
```

**Ce qu'il reste à faire de ton côté (Kevin)** : sans compte Apple Developer (99 $ par an), l'appli n'est pas signée ; elle tourne sur le simulateur mais ne s'installe ni sur un vrai iPhone, ni sur TestFlight, ni sur l'App Store. Avec le compte, il faudra créer l'identifiant `dev.kevin.kevride` dans App Store Connect et ajouter aux secrets du dépôt le certificat de distribution et une clé d'API App Store Connect ; la CI pourra alors publier sur TestFlight.

## Technique

- Vite + TypeScript strict, aucune dépendance de jeu (seulement deux polices).
- Simulation à pas fixe (1/120 s), déterministe, séparée du rendu : `src/game` (terrain, rider, figures, combos, session, bot), `src/career`, `src/save`, `src/render`, `src/audio`, `src/input`, `src/ui`.
- Rendu Canvas 2D : décors en parallaxe mis en cache, rider procédural animé, particules, plafond de résolution et qualité automatique pour les téléphones.
- Son et musique synthétisés en WebAudio.

## Tests et CI

```bash
npm ci
npm test        # physique, figures, combos, terrain, sauvegarde et migrations, carrière,
                # faisabilité prouvée des 30 objectifs, carrière complète simulée,
                # premier geste guidé, bilan, palette (contrastes et daltonisme)
npm run build
npm run e2e     # parcours complet dans Chromium, bureau puis téléphone tactile,
                # puis la grille top 10 (e2e/grille.mjs) : bouton d'accueil, touchers avant
                # de jouer, premier geste en moins de 10 s, main, contrastes, cibles de 44 px
                # (E2E_PORT=5xxx pour changer de port)
npm run ci      # tout d'un coup
```

La CI GitHub Actions bloque sur le typage, le lint, les tests, le build et le parcours navigateur, puis publie sur GitHub Pages.
