/* The Nice & Naughty List Scroll Controller
   Uses live FastAPI endpoints (/api/list/*) when available, and gracefully falls back
   to localStorage + static snapshot when hosted statically on GitHub Pages.
*/

const SCROLL_STORAGE_KEY = "santa_claws_scroll_v1";
const FREE_LIMIT = 2;

let selectedSide = "NICE";
let apiMode = false;

const SEED_SCROLL = {
  nice: [
    { entry_id: "seed_n1", display_name: "Aunt Clara", list_side: "NICE", note: "Baked pies for the whole block" },
    { entry_id: "seed_n2", display_name: "Dr. Patel", list_side: "NICE", note: "Stayed late at the clinic all winter" },
    { entry_id: "seed_n3", display_name: "Maya & Leo", list_side: "NICE", note: "Shoveled the neighbor's driveway" },
  ],
  naughty: [
    { entry_id: "seed_b1", display_name: "Cousin Kevin", list_side: "NAUGHTY", note: "Ate the last gingerbread cookie" },
    { entry_id: "seed_b2", display_name: "Reply-All Greg", list_side: "NAUGHTY", note: "Scheduled a 4:59 PM Friday meeting" },
  ],
  localQuotas: {}, // submitterEmail -> { used, bonus }
};

function loadLocalScroll() {
  try {
    const raw = localStorage.getItem(SCROLL_STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (_) {}
  return JSON.parse(JSON.stringify(SEED_SCROLL));
}

function saveLocalScroll(data) {
  try {
    localStorage.setItem(SCROLL_STORAGE_KEY, JSON.stringify(data));
  } catch (_) {}
}

function esc(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderScroll(data) {
  const niceEl = document.getElementById("niceInkList");
  const naughtyEl = document.getElementById("naughtyInkList");
  const niceCnt = document.getElementById("niceCountBadge");
  const naughtyCnt = document.getElementById("naughtyCountBadge");

  const niceItems = data.nice || [];
  const naughtyItems = data.naughty || [];

  if (niceCnt) niceCnt.textContent = `${niceItems.length} names`;
  if (naughtyCnt) naughtyCnt.textContent = `${naughtyItems.length} names`;

  if (niceEl) {
    niceEl.innerHTML =
      niceItems
        .map(
          (e) => `
      <li class="ink-entry">
        <div class="ink-name">${esc(e.display_name)}</div>
        ${e.note ? `<div class="ink-note">— ${esc(e.note)}</div>` : ""}
      </li>`
        )
        .join("") || `<li class="muted">Be the first to inscribe a name on the Nice List!</li>`;
  }

  if (naughtyEl) {
    naughtyEl.innerHTML =
      naughtyItems
        .map(
          (e) => `
      <li class="ink-entry">
        <div class="ink-name">${esc(e.display_name)}</div>
        ${e.note ? `<div class="ink-note">— ${esc(e.note)}</div>` : ""}
      </li>`
        )
        .join("") || `<li class="muted">Everyone's been suspiciously well-behaved so far…</li>`;
  }
}

function showScrollNotice(msg, type) {
  const el = document.getElementById("scrollNotice");
  if (!el) return;
  el.textContent = msg;
  el.className = `notice show ${type}`;
}

window.chooseListSide = function (side) {
  selectedSide = side;
  const nBtn = document.getElementById("btnSideNice");
  const bBtn = document.getElementById("btnSideNaughty");
  if (nBtn) nBtn.className = `side-choice ${side === "NICE" ? "active-nice" : ""}`;
  if (bBtn) bBtn.className = `side-choice ${side === "NAUGHTY" ? "active-naughty" : ""}`;
  const subBtn = document.getElementById("inscribeBtn");
  if (subBtn) {
    subBtn.textContent = side === "NICE" ? "Inscribe on The Nice List →" : "Inscribe on The Naughty List →";
    subBtn.className = `btn btn-block ${side === "NICE" ? "btn-primary" : "btn-accent"}`;
  }
};

window.submitToScroll = async function (ev) {
  ev.preventDefault();
  const displayName = document.getElementById("scrollDisplayName").value.trim();
  const recipientEmail = document.getElementById("scrollRecipientEmail").value.trim().toLowerCase();
  const submitterEmail = (document.getElementById("scrollSubmitterEmail").value.trim().toLowerCase()) || recipientEmail;
  const note = document.getElementById("scrollNote").value.trim();

  if (!displayName) {
    showScrollNotice("Enter any public display name to inscribe on the scroll.", "error");
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipientEmail)) {
    showScrollNotice("Please enter a valid private email address so gifts (or Virtual Coal) can be delivered.", "error");
    return;
  }

  if (apiMode) {
    try {
      const res = await fetch("/api/list/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          display_name: displayName,
          list_side: selectedSide,
          recipient_email: recipientEmail,
          submitter_email: submitterEmail,
          note,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showScrollNotice(data.detail || "Could not add name.", "error");
        return;
      }
      document.getElementById("scrollDisplayName").value = "";
      document.getElementById("scrollNote").value = "";
      showScrollNotice(
        `Inscribed "${displayName}" on the ${selectedSide} List! (${data.remaining_slots} name slot${data.remaining_slots === 1 ? "" : "s"} remaining for your email.)`,
        "success"
      );
      await refreshScroll();
      return;
    } catch (_) {}
  }

  // Static GitHub Pages fallback (browser-local demo + preserves 2-free-name rule cleanly)
  const local = loadLocalScroll();
  const q = local.localQuotas[submitterEmail] || { used: 0, bonus: 0 };
  if (q.used >= FREE_LIMIT + q.bonus) {
    showScrollNotice(
      `You've used your ${FREE_LIMIT} free names! Support Santa Claws below to unlock additional bonus names.`,
      "error"
    );
    return;
  }
  q.used += 1;
  local.localQuotas[submitterEmail] = q;
  const entry = { entry_id: "loc_" + Date.now(), display_name: displayName, list_side: selectedSide, note };
  if (selectedSide === "NICE") local.nice.unshift(entry);
  else local.naughty.unshift(entry);
  saveLocalScroll(local);
  renderScroll(local);
  document.getElementById("scrollDisplayName").value = "";
  document.getElementById("scrollNote").value = "";
  const rem = Math.max(0, FREE_LIMIT + q.bonus - q.used);
  showScrollNotice(
    `Inscribed "${displayName}" on the ${selectedSide} List! Email kept 100% private. (${rem} free slot${rem === 1 ? "" : "s"} left.)`,
    "success"
  );
};

window.unlockDonorSlots = async function () {
  const cfg = window.SANTA_CLAWS_CONFIG || {};
  if (cfg.checkoutUrl) {
    window.open(cfg.checkoutUrl, "_blank", "noopener");
    return;
  }
  const email = (
    document.getElementById("scrollSubmitterEmail").value.trim() ||
    document.getElementById("scrollRecipientEmail").value.trim() ||
    ""
  ).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    showScrollNotice("Enter your email in the form above first so we know which account gets the bonus slots.", "error");
    return;
  }
  if (apiMode) {
    const res = await fetch("/api/list/donate-slots", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ submitter_email: email, donation_cents: 500, external_ref: "demo_donor_5usd" }),
    });
    if (res.ok) {
      const d = await res.json();
      showScrollNotice(`Thank you! Recorded $5.00 contribution (70% locked for Christmas) and unlocked +${d.added_slots} extra name slots!`, "success");
      loadTopSleighBar();
      return;
    }
  }
  const local = loadLocalScroll();
  const q = local.localQuotas[email] || { used: 0, bonus: 0 };
  q.bonus += 5;
  local.localQuotas[email] = q;
  saveLocalScroll(local);
  showScrollNotice("Preview Mode: Unlocked +5 bonus name slots for this email! (Attach your Ko-fi/Stripe link in site/config.js for live checkout.)", "success");
};

async function refreshScroll() {
  try {
    const res = await fetch("/api/list/public");
    if (res.ok) {
      apiMode = true;
      const data = await res.json();
      if (data.nice_count === 0 && data.naughty_count === 0) {
        renderScroll(SEED_SCROLL);
      } else {
        renderScroll(data);
      }
      return;
    }
  } catch (_) {}
  renderScroll(loadLocalScroll());
}

async function loadTopSleighBar() {
  try {
    const r = await fetch("/api/sleigh-meter");
    const d = r.ok ? await r.json() : await (await fetch("./sleigh-meter.json", { cache: "no-store" })).json();
    const el = document.getElementById("topLockboxPot");
    if (el) el.textContent = "$" + ((d.giving_lockbox_cents || 0) / 100).toFixed(2);
  } catch (_) {}
}

document.addEventListener("DOMContentLoaded", () => {
  window.chooseListSide("NICE");
  refreshScroll();
  loadTopSleighBar();
});
