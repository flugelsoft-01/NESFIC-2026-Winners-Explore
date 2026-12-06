const state = {
  winners: [],
  problems: [],
  psMap: new Map(),
  filtered: [],
};

const els = {
  statTotal: document.getElementById("statTotal"),
  statProblems: document.getElementById("statProblems"),
  statSplit: document.getElementById("statSplit"),
  statConfidence: document.getElementById("statConfidence"),
  tabWinners: document.getElementById("tabWinners"),
  tabProblems: document.getElementById("tabProblems"),
  winnersView: document.getElementById("winnersView"),
  problemsView: document.getElementById("problemsView"),
  searchInput: document.getElementById("searchInput"),
  typeFilter: document.getElementById("typeFilter"),
  problemFilter: document.getElementById("problemFilter"),
  confidenceFilter: document.getElementById("confidenceFilter"),
  resetBtn: document.getElementById("resetBtn"),
  resultsCount: document.getElementById("resultsCount"),
  winnersBody: document.getElementById("winnersBody"),
  psSearchInput: document.getElementById("psSearchInput"),
  problemsGrid: document.getElementById("problemsGrid"),
  exportCsvBtn: document.getElementById("exportCsvBtn"),
  detailDialog: document.getElementById("detailDialog"),
  dialogProblemBadge: document.getElementById("dialogProblemBadge"),
  dialogTitle: document.getElementById("dialogTitle"),
  dialogSubtitle: document.getElementById("dialogSubtitle"),
  dialogBody: document.getElementById("dialogBody"),
  closeDialogBtn: document.getElementById("closeDialogBtn"),
};

function confidenceBadgeClass(conf) {
  switch (conf) {
    case "High": return "badge badge-high";
    case "Medium": return "badge badge-medium";
    case "Low": return "badge badge-low";
    default: return "badge badge-not-found";
  }
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

function renderStats() {
  const total = state.winners.length;
  const dept = state.winners.filter((w) => w.challenge_type === "Departmental").length;
  const ind = state.winners.filter((w) => w.challenge_type === "Industry").length;
  const hm = state.winners.filter((w) => w.match_confidence === "High" || w.match_confidence === "Medium").length;

  els.statTotal.textContent = String(total);
  els.statProblems.textContent = String(state.problems.length);
  els.statSplit.textContent = `${dept} / ${ind}`;
  els.statConfidence.textContent = `${hm} / ${total}`;
}

function populateProblemDropdown() {
  for (const ps of state.problems) {
    const opt = document.createElement("option");
    opt.value = ps.problem_id;
    opt.textContent = `${ps.problem_id} — ${ps.problem_title.slice(0, 65)}${ps.problem_title.length > 65 ? "…" : ""}`;
    els.problemFilter.appendChild(opt);
  }
}

function applyFilters() {
  const q = els.searchInput.value.trim().toLowerCase();
  const typeVal = els.typeFilter.value;
  const psVal = els.problemFilter.value;
  const confVal = els.confidenceFilter.value;

  state.filtered = state.winners.filter((w) => {
    if (typeVal !== "ALL" && w.challenge_type !== typeVal) return false;
    if (psVal !== "ALL" && w.problem_id !== psVal) return false;
    if (confVal !== "ALL" && w.match_confidence !== confVal) return false;
    if (!q) return true;
    const haystack = [
      w.problem_id,
      w.problem_title,
      w.department_or_partner,
      w.application_id,
      w.winner_name,
      w.organisation,
      w.education,
      w.current_role_and_affiliation,
      w.expertise_and_domain,
      w.skills,
      w.relevant_background,
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(q);
  });

  renderWinnersTable();
}

function renderWinnersTable() {
  els.resultsCount.textContent = `Showing ${state.filtered.length} of ${state.winners.length} winners`;
  const frag = document.createDocumentFragment();

  for (const w of state.filtered) {
    const tr = document.createElement("tr");

    const tdProb = document.createElement("td");
    tdProb.appendChild(el("div", "cell-title", w.problem_id));
    tdProb.appendChild(el("div", "cell-sub clamp-2", w.problem_title));
    tr.appendChild(tdProb);

    const tdWinner = document.createElement("td");
    tdWinner.appendChild(el("div", "cell-title", w.winner_name));
    tdWinner.appendChild(el("div", "cell-sub", w.application_id));
    tr.appendChild(tdWinner);

    const tdOrg = document.createElement("td");
    tdOrg.textContent = w.organisation || "—";
    tr.appendChild(tdOrg);

    const tdEdu = document.createElement("td");
    tdEdu.appendChild(el("div", "clamp-2", w.education || "Not found"));
    tr.appendChild(tdEdu);

    const tdExp = document.createElement("td");
    tdExp.appendChild(el("div", "cell-title clamp-2", w.expertise_and_domain || "Not found"));
    tdExp.appendChild(el("div", "cell-sub clamp-2", w.skills || ""));
    tr.appendChild(tdExp);

    const tdConf = document.createElement("td");
    tdConf.appendChild(el("span", confidenceBadgeClass(w.match_confidence), w.match_confidence));
    tr.appendChild(tdConf);

    const tdBtn = document.createElement("td");
    const btn = el("button", "btn btn-ghost btn-sm", "View");
    btn.type = "button";
    btn.addEventListener("click", () => openWinnerDialog(w));
    tdBtn.appendChild(btn);
    tr.appendChild(tdBtn);

    frag.appendChild(tr);
  }

  els.winnersBody.replaceChildren(frag);
}

function addDetailBlock(container, heading, text) {
  const block = el("div", "detail-block");
  block.appendChild(el("h4", null, heading));
  block.appendChild(el("p", null, text || "—"));
  container.appendChild(block);
}

function openWinnerDialog(w) {
  const ps = state.psMap.get(w.problem_id);
  els.dialogProblemBadge.textContent = `${w.problem_id} · ${w.challenge_type}`;
  els.dialogTitle.textContent = w.winner_name;
  els.dialogSubtitle.textContent = `${w.application_id} · ${w.organisation || "No organisation listed"} · Confidence: ${w.match_confidence}`;

  const frag = document.createDocumentFragment();
  addDetailBlock(frag, "Problem Statement", `${w.problem_title}${ps ? ` (${ps.department_or_partner})` : ""}`);
  if (ps?.description) {
    addDetailBlock(frag, "Problem Description", ps.description);
  }
  addDetailBlock(frag, "Education", w.education);
  addDetailBlock(frag, "Current Role & Affiliation", w.current_role_and_affiliation);
  addDetailBlock(frag, "Expertise & Domain", w.expertise_and_domain);
  addDetailBlock(frag, "Skills", w.skills);
  addDetailBlock(frag, "Relevant Background", w.relevant_background);
  if (w.notes) {
    addDetailBlock(frag, "Research Notes", w.notes);
  }

  const linksBlock = el("div", "detail-block");
  linksBlock.appendChild(el("h4", null, "Source & Profile Links"));
  const linksRow = el("div", "links-list");
  const validLinks = (w.profile_links || []).filter((u) => /^https?:\/\//i.test(u));
  if (validLinks.length === 0) {
    linksRow.appendChild(el("span", "cell-sub", "No verified public links found."));
  } else {
    for (const url of validLinks) {
      const a = document.createElement("a");
      a.href = url;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.textContent = url;
      linksRow.appendChild(a);
    }
  }
  linksBlock.appendChild(linksRow);
  frag.appendChild(linksBlock);

  els.dialogBody.replaceChildren(frag);
  els.detailDialog.showModal();
}

function renderProblemsGrid() {
  const q = els.psSearchInput.value.trim().toLowerCase();
  const winnerCounts = new Map();
  for (const w of state.winners) {
    winnerCounts.set(w.problem_id, (winnerCounts.get(w.problem_id) || 0) + 1);
  }

  const frag = document.createDocumentFragment();
  for (const ps of state.problems) {
    if (q) {
      const text = `${ps.problem_id} ${ps.problem_title} ${ps.department_or_partner} ${ps.description} ${(ps.tags || []).join(" ")}`.toLowerCase();
      if (!text.includes(q)) continue;
    }
    const card = el("article", "problem-card");
    const top = el("div", "cell-sub", `${ps.problem_id} · ${ps.category} · ${winnerCounts.get(ps.problem_id) || 0} winners`);
    card.appendChild(top);
    card.appendChild(el("h3", null, ps.problem_title));
    card.appendChild(el("p", null, ps.department_or_partner));
    card.appendChild(el("p", null, ps.description));

    const tagsRow = el("div", "tags-row");
    for (const t of ps.tags || []) {
      tagsRow.appendChild(el("span", "tag", t));
    }
    card.appendChild(tagsRow);

    const viewBtn = el("button", "btn btn-ghost btn-sm", "Filter Winners →");
    viewBtn.type = "button";
    viewBtn.addEventListener("click", () => {
      switchTab("winners");
      els.problemFilter.value = ps.problem_id;
      applyFilters();
    });
    card.appendChild(viewBtn);

    frag.appendChild(card);
  }
  els.problemsGrid.replaceChildren(frag);
}

function switchTab(tab) {
  const isWinners = tab === "winners";
  els.tabWinners.classList.toggle("active", isWinners);
  els.tabProblems.classList.toggle("active", !isWinners);
  els.tabWinners.setAttribute("aria-selected", String(isWinners));
  els.tabProblems.setAttribute("aria-selected", String(!isWinners));
  els.winnersView.hidden = !isWinners;
  els.problemsView.hidden = isWinners;
}

function exportFilteredCsv() {
  const cols = [
    "challenge_type", "problem_id", "problem_title", "department_or_partner",
    "application_id", "winner_name", "organisation", "education",
    "current_role_and_affiliation", "expertise_and_domain", "skills",
    "relevant_background", "profile_links", "match_confidence", "notes"
  ];
  const esc = (v) => `"${String(v ?? "").replaceAll('"', '""')}"`;
  const lines = [cols.join(",")];
  for (const r of state.filtered) {
    lines.push(
      cols
        .map((c) => esc(c === "profile_links" ? (r.profile_links || []).join(" | ") : r[c]))
        .join(",")
    );
  }
  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "nesfic26_winners_filtered.csv";
  a.click();
  URL.revokeObjectURL(url);
}

async function init() {
  const [winnersResp, problemsResp] = await Promise.all([
    fetch("nesfic26_winners_enriched.json"),
    fetch("nesfic26_problem_statements.json"),
  ]);
  const winnersJson = await winnersResp.json();
  const problemsJson = await problemsResp.json();

  state.winners = winnersJson.winners || [];
  state.problems = problemsJson.problem_statements || [];
  state.psMap = new Map(state.problems.map((p) => [p.problem_id, p]));

  renderStats();
  populateProblemDropdown();
  applyFilters();
  renderProblemsGrid();
}

els.searchInput.addEventListener("input", applyFilters);
els.typeFilter.addEventListener("change", applyFilters);
els.problemFilter.addEventListener("change", applyFilters);
els.confidenceFilter.addEventListener("change", applyFilters);
els.resetBtn.addEventListener("click", () => {
  els.searchInput.value = "";
  els.typeFilter.value = "ALL";
  els.problemFilter.value = "ALL";
  els.confidenceFilter.value = "ALL";
  applyFilters();
});
els.psSearchInput.addEventListener("input", renderProblemsGrid);
els.tabWinners.addEventListener("click", () => switchTab("winners"));
els.tabProblems.addEventListener("click", () => switchTab("problems"));
els.exportCsvBtn.addEventListener("click", exportFilteredCsv);
els.closeDialogBtn.addEventListener("click", () => els.detailDialog.close());
els.detailDialog.addEventListener("click", (e) => {
  if (e.target === els.detailDialog) els.detailDialog.close();
});

init().catch((err) => {
  els.resultsCount.textContent = `Error loading data: ${err.message}`;
});
