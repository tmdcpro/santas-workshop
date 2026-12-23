/* Santa Claws — Illustrated Vintage Parchment "Master Site Plan" Scroll (#1 Upgrade!)
   Uses our real high-resolution vintage drafting parchment illustration (./assets/master-site-plan.webp)
   as the authentic base map — overlaid with crisp interactive brass/wax-seal zone pins,
   a live moving Santa Claws Express train beacon, live AI Elf dots, and custom player-built stamps!
*/

const SVG_W = 1344;
const SVG_H = 756;

// Maps world XZ (-36..36, -22..38) onto the illustrated parchment map area
function worldToParchment(wx, wz) {
  const mx = 165 + ((wx + 36) / 72) * (SVG_W - 330);
  const my = 155 + ((wz + 22) / 60) * (SVG_H - 255);
  return [mx, my];
}

function escXml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// Hand-aligned interactive pin coordinates matching the drawn landmarks on master-site-plan.webp!
const ILLUSTRATED_ZONES = [
  { key: "all", label: "Grand Toy Factory & Clocktower", sub: "3 Floors · Observatory & Lockbox", x: 668, y: 342, color: "#9b2226" },
  { key: "hangar", label: "Sleigh Hangar & Runway", sub: "12 Days Delivery Launchpad", x: 372, y: 274, color: "#8c4a1c" },
  { key: "sawmill", label: "Evergreen Forest & Sawmill", sub: "Waterwheel · Timber & Vault Skills", x: 248, y: 558, color: "#1b4332" },
  { key: "mine", label: "Coal & Crystal Mine", sub: "Tier 0 Forager & Naughty Coal", x: 1090, y: 256, color: "#2b5d82" },
  { key: "foundry", label: "Foundry & Smelting Works", sub: "Boilers · Skybridge & Trestle", x: 1018, y: 454, color: "#b34b1e" },
  { key: "plaza", label: "Town Square & Giving Tree", sub: "Craft Guild · Bounty Forge · Post Office", x: 672, y: 558, color: "#1b6b43" },
  { key: "express", label: "Express Railway Depot", sub: "Santa Claws Express Train Loop", x: 882, y: 468, color: "#9b2226" },
];

// Drawn railway ring waypoints on the parchment artwork for the live animated EXPRESS beacon
const PARCHMENT_RAIL_RING = [
  [540, 200],
  [850, 200],
  [930, 320],
  [882, 468],
  [790, 488],
  [520, 488],
  [445, 360],
  [490, 230],
];

function sampleParchmentRail(u) {
  const n = PARCHMENT_RAIL_RING.length;
  const scaled = ((u % 1) + 1) % 1 * n;
  const i0 = Math.floor(scaled) % n;
  const i1 = (i0 + 1) % n;
  const frac = scaled - Math.floor(scaled);
  const p0 = PARCHMENT_RAIL_RING[i0];
  const p1 = PARCHMENT_RAIL_RING[i1];
  return [p0[0] + (p1[0] - p0[0]) * frac, p0[1] + (p1[1] - p0[1]) * frac];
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
    this.getState = opts.getState || (() => ({ agents: [], placements: [] }));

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
    const { agents = [], placements = [], lockboxCents = 0, niceCount = 0 } = this.getState();

    if (this.statsLine) {
      this.statsLine.textContent = `Active AI Elves: ${agents.length} · Player-Built Structures: ${placements.length} · Locked Pot: $${(lockboxCents / 100).toFixed(2)} (${niceCount} Nice List) · Click any glowing brass pin to fly there`;
    }

    // Crisp Wax-Seal / Brass Tack Pins aligned directly over the illustrated artwork!
    const pinsMarkup = ILLUSTRATED_ZONES.map((z) => {
      return `
        <g class="plan-zone plan-pin" data-zone="${z.key}" style="cursor:pointer">
          <circle cx="${z.x}" cy="${z.y}" r="22" fill="${z.color}" opacity="0.22" class="pin-pulse" />
          <circle cx="${z.x}" cy="${z.y}" r="11.5" fill="${z.color}" stroke="#fff4d6" stroke-width="3" />
          <circle cx="${z.x}" cy="${z.y}" r="3.6" fill="#ffe484" />
          <g class="pin-tooltip" transform="translate(${z.x}, ${z.y - 26})">
            <rect x="-106" y="-22" width="212" height="32" rx="8" fill="rgba(34, 23, 14, 0.92)" stroke="#e8c36c" stroke-width="1.6" />
            <text x="0" y="-8" text-anchor="middle" font-size="11.5" font-weight="700" fill="#fff7e6">${escXml(z.label)}</text>
            <text x="0" y="5" text-anchor="middle" font-size="9.5" fill="#e8c36c">${escXml(z.sub)}</text>
          </g>
        </g>
      `;
    }).join("");

    // Custom Player-Built Architect Stamps overlaid onto the parchment!
    const customMarkup = placements
      .map((p) => {
        const [cx, cy] = worldToParchment(p.x, p.z);
        return `
          <g class="plan-custom" data-x="${p.x}" data-z="${p.z}" style="cursor:pointer">
            <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="13" fill="#1b4332" stroke="#ffe484" stroke-width="2.5" />
            <text x="${cx.toFixed(1)}" y="${(cy + 4.5).toFixed(1)}" text-anchor="middle" font-size="13" font-weight="700" fill="#ffe484">★</text>
            <rect x="${(cx - 64).toFixed(1)}" y="${(cy + 16).toFixed(1)}" width="128" height="20" rx="5" fill="rgba(27,67,50,0.92)" stroke="#e8c36c" stroke-width="1" />
            <text x="${cx.toFixed(1)}" y="${(cy + 30).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="700" fill="#fff8eb">${escXml(p.label.slice(0, 18))}</text>
          </g>
        `;
      })
      .join("");

    // Live AI Elf beacons near their real stations on the illustrated parchment!
    const elfPositions = [
      { x: 668, y: 318, color: "#b3262a" }, // Santa Director (Observatory)
      { x: 618, y: 365, color: "#1b6b43" }, // Holly-Crafter (Assembly/Craft)
      { x: 758, y: 536, color: "#2563eb" }, // Tinsel-Tinkerer (Bounty Forge)
      { x: 718, y: 365, color: "#b7791f" }, // Pip-Apprentice (Foundry)
    ];
    const elfDots = agents
      .map((ag, idx) => {
        const pos = elfPositions[idx % elfPositions.length];
        return `
          <g>
            <circle cx="${pos.x}" cy="${pos.y}" r="7.5" fill="${pos.color}" stroke="#fff8eb" stroke-width="2.2">
              <title>${escXml(ag.name)} — ${escXml(ag.thought || ag.status)}</title>
            </circle>
          </g>
        `;
      })
      .join("");

    this.svgHost.innerHTML = `
      <div class="parchment-map-stage">
        <img src="./assets/master-site-plan.webp" alt="Illustrated Vintage Parchment Master Site Plan of Santa Claws North Pole Industrial Complex" class="parchment-map-img" />
        <svg viewBox="0 0 ${SVG_W} ${SVG_H}" class="site-plan-overlay-svg" aria-label="Interactive Master Site Plan Hotspots">
          ${pinsMarkup}
          ${customMarkup}
          ${elfDots}
          <g id="sitePlanTrainMarker" transform="translate(882, 468)">
            <circle cx="0" cy="0" r="13" fill="#b3262a" opacity="0.28" />
            <circle cx="0" cy="0" r="7.5" fill="#b3262a" stroke="#ffe073" stroke-width="2.6" />
            <rect x="-36" y="-26" width="72" height="17" rx="5" fill="rgba(155, 34, 38, 0.94)" stroke="#ffe073" stroke-width="1.2" />
            <text x="0" y="-14" text-anchor="middle" font-size="9.5" font-weight="700" fill="#fff8eb">EXPRESS</text>
          </g>
        </svg>
      </div>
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

  updateLiveTrain(expressProgressU) {
    if (!this.isOpen || !this.trainDotEl || typeof expressProgressU !== "number") return;
    const [mx, my] = sampleParchmentRail(expressProgressU);
    this.trainDotEl.setAttribute("transform", `translate(${mx.toFixed(1)}, ${my.toFixed(1)})`);
  }
}
