/**
 * Hand-crafted crisp pixel-art SVG icons (zero system emojis!)
 * for the SOUL Hotbar (1-6), Gold Coin, Action Orbs, and all Talent Tree nodes.
 */

function svgWrap(body: string, size = 16): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges" style="width:100%;height:100%;display:block;image-rendering:pixelated">${body}</svg>`;
}

export const PIXEL_ICONS: Record<string, string> = {
  // === HOTBAR 1-6 ===
  sword: svgWrap(`
    <rect x="11" y="1" width="3" height="3" fill="#e0f7fa"/>
    <rect x="10" y="2" width="2" height="3" fill="#b0bec5"/>
    <rect x="8" y="4" width="3" height="3" fill="#eceff1"/>
    <rect x="6" y="6" width="3" height="3" fill="#cfd8dc"/>
    <rect x="5" y="8" width="2" height="2" fill="#90a4ae"/>
    <rect x="3" y="7" width="2" height="5" fill="#ffd54f"/>
    <rect x="4" y="10" width="5" height="2" fill="#ffab00"/>
    <rect x="2" y="11" width="3" height="3" fill="#8d6e63"/>
    <rect x="1" y="13" width="2" height="2" fill="#ffd54f"/>
    <rect x="9" y="9" width="5" height="5" fill="#3949ab"/>
    <rect x="10" y="10" width="3" height="3" fill="#ffd54f"/>
  `),

  fire_staff: svgWrap(`
    <rect x="10" y="1" width="4" height="4" fill="#ff3d00"/>
    <rect x="11" y="2" width="2" height="2" fill="#ffea00"/>
    <rect x="9" y="3" width="2" height="2" fill="#ff9100"/>
    <rect x="8" y="5" width="3" height="2" fill="#ffd54f"/>
    <rect x="7" y="7" width="2" height="2" fill="#8d6e63"/>
    <rect x="5" y="9" width="2" height="2" fill="#6d4c41"/>
    <rect x="3" y="11" width="2" height="2" fill="#8d6e63"/>
    <rect x="2" y="13" width="2" height="2" fill="#5d4037"/>
  `),

  bow: svgWrap(`
    <rect x="9" y="1" width="3" height="2" fill="#8d6e63"/>
    <rect x="11" y="3" width="2" height="3" fill="#a1887f"/>
    <rect x="12" y="6" width="2" height="4" fill="#6d4c41"/>
    <rect x="11" y="10" width="2" height="3" fill="#a1887f"/>
    <rect x="9" y="13" width="3" height="2" fill="#8d6e63"/>
    <rect x="9" y="3" width="1" height="10" fill="#fff8e1"/>
    <rect x="3" y="7" width="9" height="2" fill="#ffd54f"/>
    <rect x="1" y="6" width="3" height="4" fill="#80d8ff"/>
  `),

  egg_bazooka: svgWrap(`
    <rect x="2" y="6" width="8" height="5" fill="#546e7a"/>
    <rect x="3" y="7" width="6" height="3" fill="#78909c"/>
    <rect x="1" y="5" width="2" height="7" fill="#37474f"/>
    <rect x="4" y="11" width="3" height="3" fill="#8d6e63"/>
    <rect x="10" y="5" width="4" height="7" fill="#fff8e1"/>
    <rect x="11" y="4" width="2" height="9" fill="#fffde7"/>
    <rect x="11" y="7" width="2" height="2" fill="#ffd54f"/>
    <rect x="14" y="6" width="1" height="5" fill="#ffe082"/>
  `),

  potion: svgWrap(`
    <rect x="6" y="1" width="4" height="2" fill="#a1887f"/>
    <rect x="5" y="3" width="6" height="2" fill="#cfd8dc"/>
    <rect x="4" y="5" width="8" height="2" fill="#ef5350"/>
    <rect x="3" y="7" width="10" height="6" fill="#d32f2f"/>
    <rect x="4" y="13" width="8" height="2" fill="#b71c1c"/>
    <rect x="5" y="8" width="2" height="3" fill="#ff8a80"/>
  `),

  chicken_leg: svgWrap(`
    <rect x="3" y="3" width="7" height="6" fill="#d87a30"/>
    <rect x="4" y="2" width="5" height="8" fill="#e68a38"/>
    <rect x="5" y="4" width="2" height="2" fill="#ffcc80"/>
    <rect x="9" y="8" width="3" height="3" fill="#fff8e1"/>
    <rect x="11" y="10" width="3" height="2" fill="#f5f5f5"/>
    <rect x="12" y="12" width="2" height="2" fill="#fff8e1"/>
  `),

  coin: svgWrap(`
    <rect x="4" y="2" width="8" height="12" fill="#ffb300"/>
    <rect x="2" y="4" width="12" height="8" fill="#ffd54f"/>
    <rect x="5" y="4" width="6" height="8" fill="#ffca28"/>
    <rect x="7" y="5" width="2" height="6" fill="#fff8e1"/>
  `),

  jump: svgWrap(`
    <rect x="7" y="1" width="2" height="3" fill="#fff59d"/>
    <rect x="5" y="4" width="6" height="2" fill="#80d8ff"/>
    <rect x="3" y="6" width="10" height="2" fill="#40c4ff"/>
    <rect x="6" y="8" width="4" height="6" fill="#e1f5fe"/>
    <rect x="4" y="12" width="8" height="2" fill="#00b0ff"/>
  `),

  // === TALENT ICONS ===
  heart: svgWrap(`
    <rect x="3" y="3" width="4" height="3" fill="#ef5350"/>
    <rect x="9" y="3" width="4" height="3" fill="#ef5350"/>
    <rect x="2" y="5" width="12" height="4" fill="#d32f2f"/>
    <rect x="4" y="9" width="8" height="3" fill="#c62828"/>
    <rect x="6" y="12" width="4" height="2" fill="#b71c1c"/>
    <rect x="4" y="4" width="2" height="2" fill="#ff8a80"/>
  `),

  bag: svgWrap(`
    <rect x="5" y="2" width="6" height="2" fill="#ffd54f"/>
    <rect x="6" y="4" width="4" height="2" fill="#5d4037"/>
    <rect x="3" y="6" width="10" height="8" fill="#8d6e63"/>
    <rect x="4" y="7" width="8" height="6" fill="#a1887f"/>
    <rect x="6" y="8" width="4" height="3" fill="#ffd54f"/>
  `),

  stone: svgWrap(`
    <rect x="4" y="2" width="8" height="3" fill="#90a4ae"/>
    <rect x="2" y="5" width="12" height="6" fill="#78909c"/>
    <rect x="3" y="11" width="10" height="3" fill="#546e7a"/>
    <rect x="5" y="4" width="4" height="3" fill="#cfd8dc"/>
  `),

  boots: svgWrap(`
    <rect x="5" y="2" width="5" height="7" fill="#43a047"/>
    <rect x="4" y="9" width="9" height="4" fill="#2e7d32"/>
    <rect x="3" y="13" width="11" height="2" fill="#ffd54f"/>
    <rect x="10" y="4" width="4" height="2" fill="#fff59d"/>
    <rect x="11" y="7" width="3" height="2" fill="#80d8ff"/>
  `),

  target: svgWrap(`
    <rect x="4" y="2" width="8" height="12" fill="#ef5350"/>
    <rect x="2" y="4" width="12" height="8" fill="#ef5350"/>
    <rect x="4" y="4" width="8" height="8" fill="#fff8e1"/>
    <rect x="6" y="6" width="4" height="4" fill="#d32f2f"/>
    <rect x="7" y="7" width="2" height="2" fill="#ffd54f"/>
  `),

  burst: svgWrap(`
    <rect x="7" y="1" width="2" height="14" fill="#ff9100"/>
    <rect x="1" y="7" width="14" height="2" fill="#ff9100"/>
    <rect x="4" y="4" width="8" height="8" fill="#ff3d00"/>
    <rect x="6" y="6" width="4" height="4" fill="#ffea00"/>
  `),

  lungs: svgWrap(`
    <rect x="7" y="2" width="2" height="5" fill="#80d8ff"/>
    <rect x="2" y="5" width="5" height="8" fill="#29b6f6"/>
    <rect x="9" y="5" width="5" height="8" fill="#29b6f6"/>
    <rect x="3" y="6" width="2" height="4" fill="#e1f5fe"/>
    <rect x="10" y="6" width="2" height="4" fill="#e1f5fe"/>
  `),

  moon: svgWrap(`
    <rect x="5" y="2" width="6" height="2" fill="#b388ff"/>
    <rect x="3" y="4" width="4" height="8" fill="#ce93d8"/>
    <rect x="5" y="12" width="6" height="2" fill="#b388ff"/>
    <rect x="7" y="4" width="3" height="2" fill="#ede7f6"/>
    <rect x="7" y="10" width="3" height="2" fill="#ede7f6"/>
  `),

  skull: svgWrap(`
    <rect x="4" y="2" width="8" height="8" fill="#eceff1"/>
    <rect x="3" y="4" width="10" height="5" fill="#cfd8dc"/>
    <rect x="5" y="5" width="2" height="2" fill="#ff1744"/>
    <rect x="9" y="5" width="2" height="2" fill="#ff1744"/>
    <rect x="5" y="10" width="6" height="4" fill="#b0bec5"/>
    <rect x="6" y="11" width="1" height="3" fill="#263238"/>
    <rect x="9" y="11" width="1" height="3" fill="#263238"/>
  `),

  shield: svgWrap(`
    <rect x="3" y="2" width="10" height="7" fill="#ffd54f"/>
    <rect x="4" y="3" width="8" height="6" fill="#3949ab"/>
    <rect x="5" y="9" width="6" height="3" fill="#ffd54f"/>
    <rect x="7" y="12" width="2" height="2" fill="#ffab00"/>
    <rect x="7" y="4" width="2" height="5" fill="#fff59d"/>
    <rect x="5" y="6" width="6" height="2" fill="#fff59d"/>
  `),

  blade: svgWrap(`
    <rect x="11" y="1" width="3" height="3" fill="#80d8ff"/>
    <rect x="8" y="4" width="4" height="4" fill="#e1f5fe"/>
    <rect x="5" y="7" width="4" height="4" fill="#40c4ff"/>
    <rect x="2" y="11" width="4" height="4" fill="#ffd54f"/>
  `),

  arc: svgWrap(`
    <rect x="4" y="2" width="8" height="2" fill="#80d8ff"/>
    <rect x="10" y="4" width="3" height="6" fill="#40c4ff"/>
    <rect x="6" y="10" width="6" height="3" fill="#ffd54f"/>
    <rect x="3" y="7" width="4" height="4" fill="#fff9c4"/>
  `),

  flame: svgWrap(`
    <rect x="7" y="1" width="2" height="3" fill="#ffea00"/>
    <rect x="5" y="4" width="6" height="4" fill="#ff9100"/>
    <rect x="3" y="7" width="10" height="6" fill="#ff3d00"/>
    <rect x="5" y="9" width="6" height="4" fill="#ffea00"/>
    <rect x="6" y="12" width="4" height="2" fill="#fff9c4"/>
  `),

  arrow: svgWrap(`
    <rect x="10" y="2" width="4" height="4" fill="#80d8ff"/>
    <rect x="7" y="5" width="4" height="4" fill="#ffd54f"/>
    <rect x="4" y="8" width="4" height="4" fill="#ffe082"/>
    <rect x="2" y="11" width="3" height="3" fill="#ef5350"/>
  `),
};

export function iconHtml(name: string, sizePx = 26): string {
  const svg = PIXEL_ICONS[name] ?? PIXEL_ICONS.sword;
  return `<span class="px-icon" style="width:${sizePx}px;height:${sizePx}px;display:inline-flex;align-items:center;justify-content:center">${svg}</span>`;
}
