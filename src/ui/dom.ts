type Attrs = Record<string, string | number | boolean | ((e: Event) => void) | undefined>;

/** Petit constructeur DOM typé : h('button', { class: 'btn', onclick }, 'Texte'). */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs = {}, ...children: (Node | string | null | false | undefined)[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v as EventListener);
    else if (k === 'class') el.className = String(v);
    else if (k === 'html') el.innerHTML = String(v);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of children) {
    if (c === null || c === false || c === undefined) continue;
    el.append(typeof c === 'string' ? document.createTextNode(c) : c);
  }
  return el;
}

export function fmt(n: number): string {
  return Math.round(n).toLocaleString('fr-FR');
}

export function starsHtml(n: number, max = 5): string {
  let s = '';
  // Étoile pleine ou creuse : la forme dit l'état, pas seulement la couleur.
  for (let i = 0; i < max; i++) s += i < n ? '★' : '<span class="off">☆</span>';
  return s;
}

export function clock(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
