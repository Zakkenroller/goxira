/* The live reference page of the design system. The theme toggle is in ../theme.js. */
addEventListener("themechange", () => renderGoban(showOwnership));

// 2. Crisp Procedural 9x9 Goban SVG (Demonstrates Production Rendering Standards)
let showOwnership = false;
const ownBtn = document.getElementById("ownershipToggle");
ownBtn.addEventListener("click", () => {
  showOwnership = !showOwnership;
  ownBtn.textContent = showOwnership ? "Hide KataGo Ownership" : "Show KataGo Ownership";
  renderGoban(showOwnership);
});

const stones = [
  // [col 0-8, row 0-8, 'B'|'W', isLast]
  [2, 2, "B", false], [6, 2, "W", false],
  [6, 6, "B", false], [2, 6, "W", false],
  [4, 4, "B", false], [4, 2, "W", false],
  [5, 3, "B", false], [5, 2, "W", false],
  [4, 3, "B", false], [3, 3, "W", false],
  [5, 4, "B", true],  [3, 4, "W", false],
  [6, 4, "B", false], [3, 5, "W", false]
];

function renderGoban(withOwnership) {
  const cs = getComputedStyle(document.documentElement);
  const wood = cs.getPropertyValue("--goban-wood").trim();
  const woodEdge = cs.getPropertyValue("--goban-wood-edge").trim();
  const gridCol = cs.getPropertyValue("--goban-grid").trim();
  const coordCol = cs.getPropertyValue("--goban-coord").trim();
  const blackFill = cs.getPropertyValue("--stone-black").trim();
  const blackRim = cs.getPropertyValue("--stone-black-rim").trim();
  const whiteFill = cs.getPropertyValue("--stone-white").trim();
  const whiteRim = cs.getPropertyValue("--stone-white-rim").trim();
  const vermilion = cs.getPropertyValue("--accent-vermilion").trim();
  const ownB = cs.getPropertyValue("--katago-own-black").trim();
  const ownW = cs.getPropertyValue("--katago-own-white").trim();

  const size = 9;
  const pad = 34;
  const step = 36;
  const boardW = pad * 2 + step * (size - 1);
  const letters = "ABCDEFGHJ";
  let parts = [];

  // Wood surface + crisp 1px edge
  parts.push(`<rect x="14" y="14" width="${boardW - 28}" height="${boardW - 28}" fill="${wood}" stroke="${woodEdge}" stroke-width="1"/>`);

  // Subtle grid lines & coordinates
  for (let i = 0; i < size; i++) {
    const p = pad + i * step;
    parts.push(`<line x1="${pad}" y1="${p}" x2="${pad + step * (size - 1)}" y2="${p}" stroke="${gridCol}" stroke-width="0.9"/>`);
    parts.push(`<line x1="${p}" y1="${pad}" x2="${p}" y2="${pad + step * (size - 1)}" stroke="${gridCol}" stroke-width="0.9"/>`);
    parts.push(`<text x="${p}" y="10" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="9" fill="${coordCol}">${letters[i]}</text>`);
    parts.push(`<text x="6" y="${p + 3}" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="9" fill="${coordCol}">${size - i}</text>`);
  }

  // Hoshi star points
  [[2,2],[6,2],[4,4],[2,6],[6,6]].forEach(([c, r]) => {
    parts.push(`<circle cx="${pad + c * step}" cy="${pad + r * step}" r="2.6" fill="${gridCol}"/>`);
  });

  // Restrained KataGo Ownership Squares (never neon)
  if (withOwnership) {
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const x = pad + c * step;
        const y = pad + r * step;
        const isBlackZone = (c >= 4 && r >= 3) || (c <= 2 && r <= 2);
        const isWhiteZone = (c <= 3 && r >= 4) || (c >= 4 && r <= 2);
        if (isBlackZone) {
          parts.push(`<rect x="${x - 6}" y="${y - 6}" width="12" height="12" fill="${ownB}"/>`);
        } else if (isWhiteZone) {
          parts.push(`<rect x="${x - 6}" y="${y - 6}" width="12" height="12" fill="${ownW}"/>`);
        }
      }
    }
  }

  // Matte Stones
  stones.forEach(([c, r, color, isLast]) => {
    const cx = pad + c * step;
    const cy = pad + r * step;
    if (color === "B") {
      parts.push(`<circle cx="${cx}" cy="${cy}" r="15.5" fill="${blackFill}" stroke="${blackRim}" stroke-width="0.9"/>`);
    } else {
      parts.push(`<circle cx="${cx}" cy="${cy}" r="15.5" fill="${whiteFill}" stroke="${whiteRim}" stroke-width="1"/>`);
    }
    if (isLast) {
      parts.push(`<circle cx="${cx}" cy="${cy}" r="5.5" fill="none" stroke="${vermilion}" stroke-width="1.8"/>`);
    }
  });

  document.getElementById("gobanMount").innerHTML = `
    <svg viewBox="0 0 ${boardW} ${boardW}" width="100%" style="display:block; max-width:440px; margin:0 auto;" role="img" aria-label="9x9 Go board study diagram">
      ${parts.join("")}
    </svg>
  `;
}

renderGoban(false);
