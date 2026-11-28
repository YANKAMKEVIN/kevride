/** Illustrations peintes (déposées dans src/assets/art). Absentes : rendu procédural de repli. */
const files = import.meta.glob('../assets/art/*.{webp,jpg,png}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

const byId: Record<string, string> = {};
for (const [path, url] of Object.entries(files)) {
  const id = path.split('/').pop()!.replace(/\.(webp|jpg|png)$/, '');
  byId[id] = url;
}

export const ART_IDS = Object.keys(byId);

export function artUrl(id: string): string | null {
  return byId[id] ?? null;
}

const images = new Map<string, HTMLImageElement>();
/** Image chargée et prête à dessiner, ou null (chargement lancé en arrière-plan). */
export function artImage(id: string): HTMLImageElement | null {
  const url = artUrl(id);
  if (!url) return null;
  let img = images.get(id);
  if (!img) {
    img = new Image();
    img.decoding = 'async';
    img.src = url;
    images.set(id, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}
