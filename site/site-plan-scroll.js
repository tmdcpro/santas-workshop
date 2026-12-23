/* Santa Claws — Interactive Vintage Parchment "Master Site Plan" Scroll (Concept #4)
   Renders a live top-down architectural drafting blueprint synchronized with the 3D Voxel Complex:
   - Shows all core districts, Santa Claws Express railway loop + live moving train dot,
     live AI Elves, and every player-placed City-Builder structure.
   - Clicking any zone flies the 3D camera (or warps the 3rd-person Elf) right there.
   - Includes "Commission New Blueprint" shortcut to activate Architect & Builder Build Mode.
*/

const SVG_W = 860;
const SVG_H = 520;

// Maps world XZ (-36..36, -24..38) cleanly onto the vintage drafting canvas
function worldToMap(wx, wz) {
  const mx = 75 + ((wx + 36) / 72) * (SVG_W - 150);
  const my = 58 + ((wz + 22) / 62) * (SVG_H - 110);
  return [mx, my];
}

function escXml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export class MasterSitePlanScroll {
  constructor(opts) {
    this.modalEl = document.getElementById("sitePlanModal");
    this.svgHost = document.getElementById("sitePlanSvgHost");
    this.openBtn = document.getElementById("openSitePlanBtn");
    this.closeBtn = document.getElementById("closeSitePlanBtn");
    this.commissionBtn = document.getElementById("commissionBlueprintBtn");
    this.statsLine = document.getElementById("sitePlanStatsLine");

    this.onNavigateZone = opts.onNavigateZone || (() => {});
    this.onCommissionBuild = opts.onCommissionBuild || (() => {});
    this.getState = opts.getState || (() => ({ agents: [], placements: [], trainPos: { x: 0, z: 30 } }));

    this.trainDotEl = null;
    this.isOpen = false;

    if (this.openBtn) this.openBtn.addEventListener("click", () => this.open());
    if (this.closeBtn) this.closeBtn.addEventListener("click", () => this.close());
    if (this.modalEl) {
      this.modalEl.addEventListener("click", (ev) => {
        if (ev.target === this.modalEl) this.close();
      });
    }
    if (this.commissionBtn) {
      this.commissionBtn.addEventListener("click", () => {
        this.close();
        this.onCommissionBuild();
      });
    }
    window.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape" && this.isOpen) this.close();
    });
  }

  open() {
    if (!this.modalEl) return;
    this.isOpen = true;
    this.render();
    this.modalEl.classList.remove("hidden");
  }

  close() {
    if (!this.modalEl) return;
    this.isOpen = false;
    this.modalEl.classList.add("hidden");
  }

  render() {
    if (!this.svgHost) return;
    const { agents = [], placements = [], expressCurve, lockboxCents = 0, niceCount = 0 } = this.getState();

    if (this.statsLine) {
      this.statsLine.textContent = `Active AI Elves: ${agents.length} · Custom Structures Built: ${placements.length} · Locked Pot: $${(lockboxCents / 100).toFixed(2)} (${niceCount} Nice List)`;
    }

    // Build SVG polyline path for the live Santa Claws Express Railway Loop!
    let railPoints = "";
    if (expressCurve) {
      const pts = [];
      for (let i = 0; i <= 72; i++) {
        const p = expressCurve.getPointAt(i / 72);
        const [mx, my] = worldToMap(p.x, p.z);
        pts.push(`${mx.toFixed(1)},${my.toFixed(1)}`);
      }
      railPoints = pts.join(" ");
    }

    // Core Named Complex Districts (clickable!)
    const zones = [
      { key: "all", label: "GRAND TOY FACTORY", sub: "3 Floors · Observatory & Lockbox", x: 0, z: -1, w: 126, h: 68, fill: "#e6d2aa", stroke: "#5c3b1e" },
      { key: "foundry", label: "FOUNDRY WING", sub: "Boilers · Skybridge", x: 16.5, z: -1.5, w: 72, h: 52, fill: "#dfc0a0", stroke: "#7f2d20" },
      { key: "mine", label: "COAL & CRYSTAL MINE", sub: "Trestle · Naughty Coal", x: 27.5, z: -2.5, w: 82, h: 54, fill: "#d7d4cc", stroke: "#4a5568" },
      { key: "sawmill", label: "FOREST & SAWMILL", sub: "Waterwheel · Timber", x: -23.5, z: -3.0, w: 80, h: 52, fill: "#d5e0cc", stroke: "#1b4332" },
      { key: "hangar", label: "SLEIGH HANGAR", sub: "12 Days Launchpad", x: -23.0, z: 14.5, w: 80, h: 52, fill: "#e8d6be", stroke: "#8a2b2e" },
      { key: "plaza", label: "TOWN SQUARE", sub: "Giving Tree & Guilds", x: 0, z: 16.5, w: 94, h: 58, fill: "#dce8d5", stroke: "#1b4332" },
      { key: "express", label: "EXPRESS DEPOT", sub: "Santa Claws Railway", x: 0, z: 33.0, w: 92, h: 36, fill: "#e7d2b5", stroke: "#7f2d20" },
    ];

    const zoneMarkup = zones
      .map((z) => {
        const [cx, cy] = worldToMap(z.x, z.z);
        return `
          <g class="plan-zone" data-zone="${z.key}" style="cursor:pointer">
            <rect x="${(cx - z.w / 2).toFixed(1)}" y="${(cy - z.h / 2).toFixed(1)}" width="${z.w}" height="${z.h}" rx="6"
                  fill="${z.fill}" stroke="${z.stroke}" stroke-width="2" />
            <text x="${cx.toFixed(1)}" y="${(cy - 3).toFixed(1)}" text-anchor="middle" font-size="10" font-weight="700" fill="#2c1e12">${escXml(z.label)}</text>
            <text x="${cx.toFixed(1)}" y="${(cy + 11).toFixed(1)}" text-anchor="middle" font-size="8.2" fill="#5e4934">${escXml(z.sub)}</text>
          </g>
        `;
      })
      .join("");

    // Render Player-Built Structures on the Parchment Map!
    const customMarkup = placements
      .map((p) => {
        const [cx, cy] = worldToMap(p.x, p.z);
        return `
          <g class="plan-custom" data-x="${p.x}" data-z="${p.z}" style="cursor:pointer">
            <rect x="${(cx - 14).toFixed(1)}" y="${(cy - 11).toFixed(1)}" width="28" height="22" rx="4"
                  fill="#c7e5d2" stroke="#1b4332" stroke-width="1.8" stroke-dasharray="3 2" />
            <text x="${cx.toFixed(1)}" y="${(cy + 3).toFixed(1)}" text-anchor="middle" font-size="8" font-weight="700" fill="#1b4332">★</text>
            <text x="${cx.toFixed(1)}" y="${(cy + 21).toFixed(1)}" text-anchor="middle" font-size="8" font-weight="700" fill="#1b4332">${escXml(p.label.slice(0, 16))}</text>
          </g>
        `;
      })
      .join("");

    // Render Live AI Elves on the Map!
    const agentCoords = [
      { id: "santa-director", x: 0, z: -2.2, color: "#9b2226" },
      { id: "elf-holly", x: -3.2, z: -1.5, color: "#1b6b43" },
      { id: "elf-tinsel", x: 3.6, z: 2.2, color: "#2563eb" },
      { id: "elf-pip", x: -4.2, z: 1.5, color: "#b7791f" },
    ];
    const agentDots = agents
      .map((ag, idx) => {
        const pos = agentCoords[idx % agentCoords.length];
        const [cx, cy] = worldToMap(pos.x, pos.z);
        return `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="4.5" fill="${pos.color}" stroke="#fff8eb" stroke-width="1.4"><title>${escXml(ag.name)}: ${escXml(ag.thought || ag.status)}</title></circle>`;
      })
      .join("");

    this.svgHost.innerHTML = `
      <svg viewBox="0 0 ${SVG_W} ${SVG_H}" class="site-plan-svg" role="img" aria-label="Santa Claws Master Site Plan Blueprint">
        <defs>
          <pattern id="draftGrid" width="24" height="24" patternUnits="userSpaceOnUse">
            <path d="M 24 0 L 0 0 0 24" fill="none" stroke="rgba(120, 88, 52, 0.12)" stroke-width="0.8" />
          </pattern>
        </defs>
        <rect x="6" y="6" width="${SVG_W - 12}" height="${SVG_H - 12}" rx="10" fill="#f7edd8" stroke="#8a6840" stroke-width="2.2" />
        <rect x="14" y="14" width="${SVG_W - 28}" height="${SVG_H - 28}" rx="6" fill="url(#draftGrid)" stroke="rgba(120, 88, 52, 0.45)" stroke-width="1" />

        <!-- Title Cartouche -->
        <text x="${SVG_W / 2}" y="35" text-anchor="middle" font-family="Fraunces, Georgia, serif" font-size="16" font-weight="700" fill="#3a2715">
          MASTER SITE PLAN — SANTA CLAWS NORTH POLE INDUSTRIAL COMPLEX
        </text>

        <!-- Mountain Contours along North Horizon -->
        <path d="M 45 78 Q 160 44 280 72 T 520 66 T 815 80" fill="none" stroke="rgba(90, 74, 58, 0.35)" stroke-width="1.5" stroke-dasharray="6 4" />
        <text x="690" y="64" font-size="8.5" font-style="italic" fill="#6b563f">FROSTBITE ALPINE PEAKS</text>

        <!-- Overhead Skybridge & Minecart Trestle Schematic Lines -->
        <line x1="${worldToMap(5, -1.5)[0]}" y1="${worldToMap(5, -1.5)[1]}" x2="${worldToMap(15, -1.5)[0]}" y2="${worldToMap(15, -1.5)[1]}" stroke="#8c5a2b" stroke-width="5" />
        <line x1="${worldToMap(18, -2)[0]}" y1="${worldToMap(18, -2)[1]}" x2="${worldToMap(26, -2.5)[0]}" y2="${worldToMap(26, -2.5)[1]}" stroke="#525a66" stroke-width="3" stroke-dasharray="4 2" />

        <!-- Santa Claws Express Railway Loop -->
        ${
          railPoints
            ? `<polyline points="${railPoints}" fill="none" stroke="#6d3a24" stroke-width="4.2" opacity="0.72" />
               <polyline points="${railPoints}" fill="none" stroke="#f7edd8" stroke-width="1.6" stroke-dasharray="5 5" />`
            : ""
        }

        <!-- Core Interactive Zones -->
        ${zoneMarkup}

        <!-- Player-Built Structures -->
        ${customMarkup}

        <!-- Live AI Elves -->
        ${agentDots}

        <!-- Live Moving Santa Claws Express Train Marker -->
        <g id="sitePlanTrainMarker">
          <circle cx="430" cy="420" r="6.5" fill="#b3262a" stroke="#ffd86b" stroke-width="2" />
          <text x="430" y="407" text-anchor="middle" font-size="8.5" font-weight="700" fill="#8f1d21">EXPRESS</text>
        </g>

        <!-- Vintage Compass Rose (Top-Left) -->
        <g transform="translate(62, 82)">
          <circle cx="0" cy="0" r="22" fill="rgba(247,237,216,0.9)" stroke="#7c5c38" stroke-width="1.4" />
          <polygon points="0,-18 4,-4 0,-7 -4,-4" fill="#9b2226" />
          <polygon points="0,18 4,4 0,7 -4,4" fill="#5c442a" />
          <polygon points="18,0 4,4 7,0 4,-4" fill="#5c442a" />
          <polygon points="-18,0 -4,4 -7,0 -4,-4" fill="#5c442a" />
          <text x="0" y="-25" text-anchor="middle" font-size="9" font-weight="700" fill="#5c442a">N</text>
        </g>

        <!-- Drafting Legend (Bottom-Right) -->
        <g transform="translate(650, 424)">
          <rect x="0" y="0" width="184" height="68" rx="5" fill="rgba(247,237,216,0.94)" stroke="#8a6840" stroke-width="1.2" />
          <text x="10" y="16" font-size="8.5" font-weight="700" fill="#3a2715">LEGEND (CLICK ANY ZONE TO FLY)</text>
          <circle cx="16" cy="31" r="4" fill="#b3262a" stroke="#ffd86b" stroke-width="1.4" />
          <text x="27" y="34" font-size="8.2" fill="#4f3b26">Santa Claws Express (Live)</text>
          <rect x="12" y="42" width="10" height="8" rx="2" fill="#c7e5d2" stroke="#1b4332" stroke-width="1.2" />
          <text x="27" y="49" font-size="8.2" fill="#4f3b26">Player-Built Structure (★)</text>
          <line x1="11" y1="60" x2="23" y2="60" stroke="#6d3a24" stroke-width="2.5" stroke-dasharray="3 2" />
          <text x="27" y="63" font-size="8.2" fill="#4f3b26">North Pole Railway Track</text>
        </g>
      </svg>
    `;

    this.trainDotEl = this.svgHost.querySelector("#sitePlanTrainMarker");
    this.svgHost.querySelectorAll(".plan-zone").forEach((el) => {
      el.addEventListener("click", () => {
        const key = el.getAttribute("data-zone");
        this.close();
        this.onNavigateZone(key);
      });
    });
    this.svgHost.querySelectorAll(".plan-custom").forEach((el) => {
      el.addEventListener("click", () => {
        const x = Number(el.getAttribute("data-x"));
        const z = Number(el.getAttribute("data-z"));
        this.close();
        this.onNavigateZone({ x, z });
      });
    });
  }

  updateLiveTrain(trainWorldPos) {
    if (!this.isOpen || !this.trainDotEl || !trainWorldPos) return;
    const [mx, my] = worldToMap(trainWorldPos.x, trainWorldPos.z);
    const circle = this.trainDotEl.querySelector("circle");
    const txt = this.trainDotEl.querySelector("text");
    if (circle) {
      circle.setAttribute("cx", mx.toFixed(1));
      circle.setAttribute("cy", my.toFixed(1));
    }
    if (txt) {
      txt.setAttribute("x", mx.toFixed(1));
      txt.setAttribute("y", (my - 11).toFixed(1));
    }
  }
}
