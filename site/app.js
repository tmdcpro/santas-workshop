/* Santa Claws — Secret Santa & Holiday Gift Studio (100% Client-Side, Privacy-First) */

const STORAGE_KEY = "santa_claws_studio_v1";

const state = {
  eventName: "Holiday Gift Exchange 2026",
  exchangeBudget: "$25",
  participants: [], // { id, name, wish }
  exclusions: [],   // { a, b, bidirectional }
  matches: [],      // { giver, receiver, wish, link }
  budgetLimit: 300,
  gifts: [],        // { id, recipient, item, est, actual, status }
};

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (_) {}
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    Object.assign(state, parsed);
  } catch (_) {}
}

function uid() {
  return Math.random().toString(36).slice(2, 9);
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function encodeRevealPayload(obj) {
  const json = JSON.stringify(obj);
  const bytes = new TextEncoder().encode(json);
  let bin = "";
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function decodeRevealPayload(token) {
  const norm = token.replace(/-/g, "+").replace(/_/g, "/");
  const padded = norm + "=".repeat((4 - (norm.length % 4)) % 4);
  const bin = atob(padded);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes));
}

function solveSecretSanta(participants, exclusions) {
  if (participants.length < 3) {
    return { ok: false, error: "Add at least 3 guests first so no one can deduce who drew them." };
  }
  const blocked = new Set();
  for (const ex of exclusions) {
    blocked.add(`${ex.a}::${ex.b}`);
    if (ex.bidirectional) blocked.add(`${ex.b}::${ex.a}`);
  }

  const ids = participants.map((p) => p.id);
  const byId = Object.fromEntries(participants.map((p) => [p.id, p]));

  const pool = [...ids];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  const assignment = new Map();
  const used = new Set();

  function backtrack(idx) {
    if (idx === ids.length) return true;
    const giverId = ids[idx];
    for (const recvId of pool) {
      if (used.has(recvId)) continue;
      if (recvId === giverId) continue;
      if (blocked.has(`${giverId}::${recvId}`)) continue;
      used.add(recvId);
      assignment.set(giverId, recvId);
      if (backtrack(idx + 1)) return true;
      used.delete(recvId);
      assignment.delete(giverId);
    }
    return false;
  }

  if (!backtrack(0)) {
    return {
      ok: false,
      error: "No valid match exists with those exclusion rules. Try removing one exclusion pair.",
    };
  }

  const baseUrl = window.location.origin + window.location.pathname;
  const matches = ids.map((giverId) => {
    const giver = byId[giverId];
    const receiver = byId[assignment.get(giverId)];
    const token = encodeRevealPayload({
      event: state.eventName,
      budget: state.exchangeBudget,
      giver: giver.name,
      receiver: receiver.name,
      wish: receiver.wish || "Surprise me!",
    });
    return {
      giver: giver.name,
      receiver: receiver.name,
      wish: receiver.wish || "",
      link: `${baseUrl}#reveal=${token}`,
    };
  });
  return { ok: true, matches };
}

/* Tab & Guided Navigation */
window.switchTab = function (target, scrollToTabs = false) {
  document.querySelectorAll(".tab-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.tab === target);
  });
  document.querySelectorAll(".tab-panel").forEach((p) => {
    p.classList.toggle("active", p.id === `panel-${target}`);
  });
  if (scrollToTabs) {
    const bar = document.getElementById("toolTabs");
    if (bar) bar.scrollIntoView({ behavior: "smooth", block: "start" });
  }
};

function initTabs() {
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => window.switchTab(btn.dataset.tab));
  });
}

window.startSecretSanta = function () {
  window.switchTab("draw", true);
  setTimeout(() => {
    const input = document.getElementById("pName");
    if (input) input.focus();
  }, 220);
};

window.tryInstantDemo = function () {
  window.switchTab("draw");
  window.loadSampleParty();
  window.runDraw();
  const step2 = document.getElementById("step2Card");
  if (step2) step2.scrollIntoView({ behavior: "smooth", block: "start" });
};

function updateCountdown() {
  const target = new Date((window.SANTA_CLAWS_CONFIG && window.SANTA_CLAWS_CONFIG.targetDateIso) || "2026-12-25T00:00:00Z");
  const now = new Date();
  const diffDays = Math.max(0, Math.ceil((target - now) / (1000 * 60 * 60 * 24)));
  const el = document.getElementById("daysToXmas");
  if (el) el.textContent = diffDays === 0 ? "Christmas Day!" : `${diffDays} days`;
}

/* Guided Progress Indicators */
function updateProgressBadges() {
  const count = state.participants.length;
  const tag = document.getElementById("guestProgressTag");
  const s1 = document.getElementById("step1Badge");
  const s2 = document.getElementById("step2Badge");
  const drawBtn = document.getElementById("runDrawBtn");

  if (count >= 3) {
    tag.textContent = `Ready! ${count} guests added`;
    tag.className = "status-tag";
    s1.classList.add("done");
    s1.textContent = "✓";
    drawBtn.disabled = false;
  } else {
    tag.textContent = `${count} of 3 minimum guests`;
    tag.className = "status-tag warn";
    s1.classList.remove("done");
    s1.textContent = "1";
    drawBtn.disabled = false;
  }

  if (state.matches.length > 0) {
    s2.classList.add("done");
    s2.textContent = "✓";
  } else {
    s2.classList.remove("done");
    s2.textContent = "2";
  }
}

/* Render Secret Santa UI */
function renderParticipants() {
  const list = document.getElementById("participantsList");
  const selA = document.getElementById("exA");
  const selB = document.getElementById("exB");

  if (!state.participants.length) {
    list.innerHTML = `<li class="muted">No guests yet — type a name above or click <strong>Fill 5 Sample Guests</strong> to test immediately.</li>`;
  } else {
    list.innerHTML = state.participants
      .map(
        (p) => `
      <li class="item-row">
        <div class="item-main">
          <strong>${escapeHtml(p.name)}</strong>
          <div class="item-sub">${p.wish ? `Wish hint: ${escapeHtml(p.wish)}` : "No wish hint added"}</div>
        </div>
        <button class="btn btn-ghost btn-sm" onclick="removeParticipant('${p.id}')">Remove</button>
      </li>`
      )
      .join("");
  }

  const opts = state.participants.map((p) => `<option value="${p.id}">${escapeHtml(p.name)}</option>`).join("");
  selA.innerHTML = opts || `<option value="">Add guests first</option>`;
  selB.innerHTML = opts || `<option value="">Add guests first</option>`;
  if (state.participants.length > 1) selB.selectedIndex = 1;

  renderExclusions();
  renderMatches();
  updateProgressBadges();
}

function renderExclusions() {
  const list = document.getElementById("exclusionsList");
  const countLabel = document.getElementById("exclusionCountLabel");
  if (countLabel) {
    countLabel.textContent = `${state.exclusions.length} rule${state.exclusions.length === 1 ? "" : "s"}`;
  }
  const byId = Object.fromEntries(state.participants.map((p) => [p.id, p.name]));
  if (!state.exclusions.length) {
    list.innerHTML = `<li class="muted">No exclusion pairs set.</li>`;
    return;
  }
  list.innerHTML = state.exclusions
    .map(
      (ex, idx) => `
    <li class="item-row">
      <span class="item-main"><strong>${escapeHtml(byId[ex.a] || "?")}</strong> ${ex.bidirectional ? "↔ cannot draw each other ↔" : "→ cannot draw →"} <strong>${escapeHtml(byId[ex.b] || "?")}</strong></span>
      <button class="btn btn-ghost btn-sm" onclick="removeExclusion(${idx})">Remove</button>
    </li>`
    )
    .join("");
}

function renderMatches() {
  const box = document.getElementById("matchesBox");
  if (!state.matches.length) {
    box.innerHTML = `<p class="muted" style="margin:0">Once you have 3+ guests above, click <strong>Generate Private Links →</strong>. You'll get one secret link per guest — click <strong>Preview Unwrap Card</strong> on any link to see exactly what your guests will experience.</p>`;
    return;
  }
  box.innerHTML = `
    <ul class="item-list">
      ${state.matches
        .map(
          (m, idx) => `
        <li class="item-row">
          <div class="item-main">
            <strong>Send to ${escapeHtml(m.giver)}</strong>
            <div class="item-sub">Match stays hidden from you — only ${escapeHtml(m.giver)} sees who they drew</div>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <button class="btn btn-primary btn-sm" onclick="copyRevealLink(${idx})">Copy Invite Message</button>
            <a class="btn btn-ghost btn-sm" href="${escapeHtml(m.link)}" target="_blank">Preview Unwrap Card</a>
          </div>
        </li>`
        )
        .join("")}
    </ul>`;
}

function showDrawNotice(msg, type) {
  const el = document.getElementById("drawNotice");
  el.textContent = msg;
  el.className = `notice show ${type}`;
}

window.addParticipant = function () {
  const nameEl = document.getElementById("pName");
  const wishEl = document.getElementById("pWish");
  const name = nameEl.value.trim();
  if (!name) return;
  state.participants.push({ id: uid(), name, wish: wishEl.value.trim() });
  state.matches = [];
  nameEl.value = "";
  wishEl.value = "";
  nameEl.focus();
  saveState();
  renderParticipants();
};

window.removeParticipant = function (id) {
  state.participants = state.participants.filter((p) => p.id !== id);
  state.exclusions = state.exclusions.filter((ex) => ex.a !== id && ex.b !== id);
  state.matches = [];
  saveState();
  renderParticipants();
};

window.addExclusion = function () {
  const a = document.getElementById("exA").value;
  const b = document.getElementById("exB").value;
  if (!a || !b || a === b) return;
  state.exclusions.push({ a, b, bidirectional: true });
  state.matches = [];
  saveState();
  renderExclusions();
};

window.removeExclusion = function (idx) {
  state.exclusions.splice(idx, 1);
  state.matches = [];
  saveState();
  renderExclusions();
};

window.loadSampleParty = function () {
  const a = uid(), b = uid(), c = uid(), d = uid(), e = uid();
  state.eventName = "Winter Cabin Gift Exchange";
  state.exchangeBudget = "$25";
  state.participants = [
    { id: a, name: "Clara", wish: "Pour-over coffee beans or cozy wool socks" },
    { id: b, name: "Mateo", wish: "Sci-fi paperback or dark chocolate" },
    { id: c, name: "Priya", wish: "Indoor herb kit or spiced chai blend" },
    { id: d, name: "Noah", wish: "Board game expansion or cedar candle" },
    { id: e, name: "Elena", wish: "Sketchbook or matcha whisk set" },
  ];
  state.exclusions = [{ a, b, bidirectional: true }];
  state.matches = [];
  document.getElementById("eventNameInput").value = state.eventName;
  document.getElementById("exchangeBudgetInput").value = state.exchangeBudget;
  saveState();
  renderParticipants();
  showDrawNotice("Loaded 5 sample guests with 1 couple exclusion (Clara ↔ Mateo).", "success");
};

window.runDraw = function () {
  state.eventName = document.getElementById("eventNameInput").value.trim() || "Holiday Gift Exchange";
  state.exchangeBudget = document.getElementById("exchangeBudgetInput").value.trim() || "$25";
  const res = solveSecretSanta(state.participants, state.exclusions);
  if (!res.ok) {
    showDrawNotice(res.error, "error");
    return;
  }
  state.matches = res.matches;
  saveState();
  renderMatches();
  updateProgressBadges();
  showDrawNotice(`Done! Generated ${res.matches.length} private reveal links — click "Preview Unwrap Card" on any row to see what your guests receive.`, "success");
};

window.copyRevealLink = async function (idx) {
  const m = state.matches[idx];
  if (!m) return;
  const text = `Hi ${m.giver}! Tap your private Secret Santa link for ${state.eventName} (${state.exchangeBudget}): ${m.link}`;
  try {
    await navigator.clipboard.writeText(text);
    showDrawNotice(`Copied private invite message for ${m.giver} — paste it into a text or email!`, "success");
  } catch (_) {
    prompt("Copy private invite link:", m.link);
  }
};

window.copyAllLinks = async function () {
  if (!state.matches.length) {
    showDrawNotice("Generate your private links first before copying.", "error");
    return;
  }
  const lines = state.matches.map((m) => `${m.giver}: ${m.link}`).join("\n");
  try {
    await navigator.clipboard.writeText(lines);
    showDrawNotice("Copied all private reveal links to your clipboard.", "success");
  } catch (_) {
    prompt("Copy all links:", lines);
  }
};

/* Gift Budget Planner */
window.loadSampleBudget = function () {
  state.budgetLimit = 250;
  state.gifts = [
    { id: uid(), recipient: "Mom", item: "Cast-iron teapot & loose leaf tea", est: 55, actual: 52, status: "Wrapped" },
    { id: uid(), recipient: "Alex", item: "Pour-over coffee kit", est: 45, actual: 48, status: "Bought" },
    { id: uid(), recipient: "Sam", item: "Board game expansion", est: 35, actual: 0, status: "Idea" },
  ];
  saveState();
  renderBudget();
};

function renderBudget() {
  document.getElementById("budgetLimitInput").value = state.budgetLimit;
  const totalEst = state.gifts.reduce((s, g) => s + Number(g.est || 0), 0);
  const totalActual = state.gifts.reduce((s, g) => s + Number(g.actual || 0), 0);
  const spentRef = totalActual > 0 ? totalActual : totalEst;
  const remaining = state.budgetLimit - spentRef;
  const pct = state.budgetLimit > 0 ? Math.min(100, (spentRef / state.budgetLimit) * 100) : 0;

  document.getElementById("budgetTotalDisplay").textContent = `$${Number(state.budgetLimit).toFixed(2)}`;
  document.getElementById("budgetPlannedDisplay").textContent = `$${totalEst.toFixed(2)}`;
  document.getElementById("budgetActualDisplay").textContent = `$${totalActual.toFixed(2)}`;
  document.getElementById("budgetRemainingDisplay").textContent = `${remaining < 0 ? "-" : ""}$${Math.abs(remaining).toFixed(2)}`;

  const fill = document.getElementById("budgetMeterFill");
  fill.style.width = `${pct}%`;
  fill.classList.toggle("over", remaining < 0);

  const list = document.getElementById("giftsList");
  if (!state.gifts.length) {
    list.innerHTML = `<li class="muted">No gifts tracked yet — add a person above or click <strong>Load Example List</strong>.</li>`;
    return;
  }
  list.innerHTML = state.gifts
    .map(
      (g) => `
    <li class="item-row">
      <div class="item-main">
        <strong>${escapeHtml(g.recipient)}</strong> — ${escapeHtml(g.item)}
        <div class="item-sub">Budgeted: $${Number(g.est).toFixed(2)} · Actual: $${Number(g.actual).toFixed(2)}</div>
      </div>
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
        <button class="btn btn-ghost btn-sm" onclick="cycleGiftStatus('${g.id}')"><span class="status-tag ${g.status === "Wrapped" ? "done" : g.status === "Bought" ? "warn" : ""}">${g.status}</span></button>
        <button class="btn btn-ghost btn-sm" onclick="removeGift('${g.id}')">Remove</button>
      </div>
    </li>`
    )
    .join("");
}

window.updateBudgetLimit = function () {
  const val = parseFloat(document.getElementById("budgetLimitInput").value);
  if (!Number.isNaN(val) && val >= 0) {
    state.budgetLimit = val;
    saveState();
    renderBudget();
  }
};

window.addGift = function () {
  const recipient = document.getElementById("gRecipient").value.trim();
  const item = document.getElementById("gItem").value.trim();
  const est = parseFloat(document.getElementById("gEst").value || "0") || 0;
  const actual = parseFloat(document.getElementById("gActual").value || "0") || 0;
  if (!recipient || !item) return;
  state.gifts.push({ id: uid(), recipient, item, est, actual, status: actual > 0 ? "Bought" : "Idea" });
  document.getElementById("gRecipient").value = "";
  document.getElementById("gItem").value = "";
  document.getElementById("gEst").value = "";
  document.getElementById("gActual").value = "";
  saveState();
  renderBudget();
};

window.cycleGiftStatus = function (id) {
  const order = ["Idea", "Bought", "Wrapped"];
  const g = state.gifts.find((x) => x.id === id);
  if (!g) return;
  g.status = order[(order.indexOf(g.status) + 1) % order.length];
  saveState();
  renderBudget();
};

window.removeGift = function (id) {
  state.gifts = state.gifts.filter((g) => g.id !== id);
  saveState();
  renderBudget();
};

window.exportBudgetCsv = function () {
  const header = "Recipient,Gift Idea,Budgeted,Actual,Status\n";
  const rows = state.gifts
    .map((g) => `"${g.recipient.replace(/"/g, '""')}","${g.item.replace(/"/g, '""')}",${g.est},${g.actual},${g.status}`)
    .join("\n");
  const blob = new Blob([header + rows], { type: "text/csv;charset=utf-8;" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "santa-claws-holiday-budget.csv";
  a.click();
};

/* Live Sleigh Meter Loader */
async function loadSleighMeter() {
  try {
    const res = await fetch("./sleigh-meter.json", { cache: "no-store" });
    if (!res.ok) return;
    const d = await res.json();
    const fmt = (c) => "$" + ((c || 0) / 100).toFixed(2);
    document.getElementById("sleighLockedVal").textContent = fmt(d.giving_lockbox_cents);
    document.getElementById("sleighRaisedVal").textContent = fmt(d.total_net_raised_cents);
    document.getElementById("sleighDriftVal").textContent = `${d.conservation_drift_cents || 0}¢ drift`;
    document.getElementById("sleighSkillsVal").textContent = String(d.crystallized_skills_count || 0);
    if (d.merkle_head_hash) {
      document.getElementById("merkleProofLine").textContent =
        `Ed25519 Signed Merkle Root (${d.node_id}): ${d.merkle_head_hash.slice(0, 24)}… · Last synced ${d.exported_at_utc}`;
    }
    if (Array.isArray(d.recipients) && d.recipients.length) {
      document.getElementById("charityRecipientsList").innerHTML = d.recipients
        .map(
          (r) => `
        <li class="item-row">
          <div class="item-main">
            <strong>${escapeHtml(r.name)}</strong> <span class="status-tag">${escapeHtml(r.category)}</span>
            <div class="item-sub">${escapeHtml(r.description)}</div>
          </div>
          <span class="item-sub">${r.votes || 0} community votes</span>
        </li>`
        )
        .join("");
    }
  } catch (_) {}

  const cfg = window.SANTA_CLAWS_CONFIG || {};
  const cta = document.getElementById("supportPotBtn");
  if (cfg.checkoutUrl) {
    cta.href = cfg.checkoutUrl;
    cta.textContent = "Tip / Support the Christmas Giving Pot";
  } else {
    cta.href = cfg.repoUrl || "https://github.com/tmdcpro/santas-workshop";
    cta.textContent = "Inspect Open-Source Ledger & Star on GitHub";
  }
}

/* Private Reveal Hash Mode */
function checkRevealMode() {
  const hash = window.location.hash || "";
  if (!hash.startsWith("#reveal=")) return false;
  try {
    const data = decodeRevealPayload(hash.slice("#reveal=".length));
    document.getElementById("mainWorkspace").classList.add("hidden");
    const stage = document.getElementById("revealStage");
    stage.classList.remove("hidden");
    document.getElementById("revealEvent").textContent = data.event || "Holiday Gift Exchange";
    document.getElementById("revealGiver").textContent = `Hello, ${data.giver}!`;
    document.getElementById("revealBudget").textContent = `Suggested gift budget: ${data.budget || "$25"}`;
    document.getElementById("revealOpenBtn").onclick = () => {
      document.getElementById("revealEnvelopeClosed").classList.add("hidden");
      document.getElementById("revealMatchBox").classList.remove("hidden");
      document.getElementById("revealReceiver").textContent = data.receiver;
      document.getElementById("revealWish").textContent = data.wish ? `Wish hint: ${data.wish}` : "";
    };
    return true;
  } catch (_) {
    return false;
  }
}

document.addEventListener("DOMContentLoaded", () => {
  loadState();
  updateCountdown();
  if (checkRevealMode()) return;

  initTabs();
  document.getElementById("eventNameInput").value = state.eventName;
  document.getElementById("exchangeBudgetInput").value = state.exchangeBudget;
  renderParticipants();
  renderBudget();
  loadSleighMeter();
});
