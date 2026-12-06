import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyDYtWkSbcHD7OjJm0HOwLWrpebtAHY9JjE",
  authDomain: "nesfic-2026-winners.firebaseapp.com",
  projectId: "nesfic-2026-winners",
  storageBucket: "nesfic-2026-winners.firebasestorage.app",
  messagingSenderId: "106767129148",
  appId: "1:106767129148:web:6eefd87a80031319de4139",
  measurementId: "G-771B402LTN",
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const googleProvider = new GoogleAuthProvider();

const state = {
  winners: [],
  problems: [],
  psMap: new Map(),
  filtered: [],
  winnersPage: 1,
  winnersPageSize: 25,
  problemsPage: 1,
  problemsPageSize: 12,
  authUser: null,
  userProfile: null,
  isAdmin: false,
  authReady: false,
};

const els = {
  statTotal: document.getElementById("statTotal"),
  statProblems: document.getElementById("statProblems"),
  statSplit: document.getElementById("statSplit"),
  statConfidence: document.getElementById("statConfidence"),
  accessBanner: document.getElementById("accessBanner"),
  authHeaderSlot: document.getElementById("authHeaderSlot"),
  tabWinners: document.getElementById("tabWinners"),
  tabProblems: document.getElementById("tabProblems"),
  tabAdmin: document.getElementById("tabAdmin"),
  winnersView: document.getElementById("winnersView"),
  problemsView: document.getElementById("problemsView"),
  adminView: document.getElementById("adminView"),
  searchInput: document.getElementById("searchInput"),
  typeFilter: document.getElementById("typeFilter"),
  problemFilter: document.getElementById("problemFilter"),
  confidenceFilter: document.getElementById("confidenceFilter"),
  pageSizeSelect: document.getElementById("pageSizeSelect"),
  resetBtn: document.getElementById("resetBtn"),
  resultsCount: document.getElementById("resultsCount"),
  winnersBody: document.getElementById("winnersBody"),
  winnersPagination: document.getElementById("winnersPagination"),
  psSearchInput: document.getElementById("psSearchInput"),
  psResultsCount: document.getElementById("psResultsCount"),
  problemsGrid: document.getElementById("problemsGrid"),
  problemsPagination: document.getElementById("problemsPagination"),
  adminStatusFilter: document.getElementById("adminStatusFilter"),
  refreshAdminBtn: document.getElementById("refreshAdminBtn"),
  adminCount: document.getElementById("adminCount"),
  adminUsersBody: document.getElementById("adminUsersBody"),
  exportCsvBtn: document.getElementById("exportCsvBtn"),
  detailDialog: document.getElementById("detailDialog"),
  dialogProblemBadge: document.getElementById("dialogProblemBadge"),
  dialogTitle: document.getElementById("dialogTitle"),
  dialogSubtitle: document.getElementById("dialogSubtitle"),
  dialogBody: document.getElementById("dialogBody"),
  closeDialogBtn: document.getElementById("closeDialogBtn"),
  accessPage: document.getElementById("accessPage"),
  dashboardContent: document.getElementById("dashboardContent"),
  backToDirectoryBtn: document.getElementById("backToDirectoryBtn"),
  accessPageTitle: document.getElementById("accessPageTitle"),
  accessPageSubtitle: document.getElementById("accessPageSubtitle"),
  stepIndicator1: document.getElementById("stepIndicator1"),
  stepIndicator2: document.getElementById("stepIndicator2"),
  stepIndicator3: document.getElementById("stepIndicator3"),
  authStepSignIn: document.getElementById("authStepSignIn"),
  modalGoogleSignInBtn: document.getElementById("modalGoogleSignInBtn"),
  authErrorMsg: document.getElementById("authErrorMsg"),
  registrationForm: document.getElementById("registrationForm"),
  regEmail: document.getElementById("regEmail"),
  regName: document.getElementById("regName"),
  regOrg: document.getElementById("regOrg"),
  regDesignation: document.getElementById("regDesignation"),
  regPurpose: document.getElementById("regPurpose"),
  submitRegBtn: document.getElementById("submitRegBtn"),
  regSignOutBtn: document.getElementById("regSignOutBtn"),
  regErrorMsg: document.getElementById("regErrorMsg"),
  authStepPending: document.getElementById("authStepPending"),
  pendingUserSummary: document.getElementById("pendingUserSummary"),
  refreshStatusBtn: document.getElementById("refreshStatusBtn"),
  pendingBackBtn: document.getElementById("pendingBackBtn"),
  pendingSignOutBtn: document.getElementById("pendingSignOutBtn"),
  authStepRejected: document.getElementById("authStepRejected"),
  rejectedBackBtn: document.getElementById("rejectedBackBtn"),
  rejectedSignOutBtn: document.getElementById("rejectedSignOutBtn"),
  authStepApproved: document.getElementById("authStepApproved"),
  approvedUserSummary: document.getElementById("approvedUserSummary"),
  continueToDirectoryBtn: document.getElementById("continueToDirectoryBtn"),
};

function isAdminUser() {
  return Boolean(state.authUser && state.isAdmin);
}

function isApprovedUser() {
  if (!state.authUser) return false;
  if (isAdminUser()) return true;
  return state.userProfile?.status === "approved";
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

function confidenceBadgeClass(conf) {
  switch (conf) {
    case "High": return "badge badge-high";
    case "Medium": return "badge badge-medium";
    case "Low": return "badge badge-low";
    default: return "badge badge-not-found";
  }
}

function statusBadgeClass(status) {
  switch (status) {
    case "approved": return "badge badge-approved";
    case "pending": return "badge badge-pending";
    case "rejected": return "badge badge-rejected";
    default: return "badge badge-neutral";
  }
}

function renderAuthUI() {
  els.authHeaderSlot.replaceChildren();
  els.tabAdmin.hidden = !isAdminUser();

  if (!state.authUser) {
    const btn = el("button", "btn btn-auth", "Sign in with Google");
    btn.type = "button";
    btn.addEventListener("click", openAuthModal);
    els.authHeaderSlot.appendChild(btn);

    els.accessBanner.className = "access-banner";
    els.accessBanner.replaceChildren(
      el("span", null, "🔒 Members-Only Links & Profiles: Sign in with Google and complete registration (subject to admin approval) to open winner dossiers, external links, and exports.")
    );
    const bBtn = el("button", "btn btn-sm btn-primary", "Sign In / Register");
    bBtn.type = "button";
    bBtn.addEventListener("click", openAuthModal);
    els.accessBanner.appendChild(bBtn);
    return;
  }

  const pill = el("div", "user-pill");
  if (state.authUser.photoURL) {
    const img = document.createElement("img");
    img.className = "user-avatar";
    img.src = state.authUser.photoURL;
    img.alt = "";
    pill.appendChild(img);
  }
  const roleLabel = isAdminUser()
    ? "Admin"
    : state.userProfile?.status === "approved"
    ? "Approved"
    : state.userProfile?.status === "pending"
    ? "Pending"
    : state.userProfile?.status === "rejected"
    ? "Rejected"
    : "Unregistered";
  pill.appendChild(el("span", null, `${state.authUser.displayName || state.authUser.email} (${roleLabel})`));
  els.authHeaderSlot.appendChild(pill);

  const outBtn = el("button", "btn btn-secondary btn-sm", "Sign Out");
  outBtn.type = "button";
  outBtn.addEventListener("click", handleSignOut);
  els.authHeaderSlot.appendChild(outBtn);

  if (isApprovedUser()) {
    els.accessBanner.className = "access-banner approved";
    els.accessBanner.replaceChildren(
      el("span", null, `✓ Signed in as ${state.authUser.email}${isAdminUser() ? " (Admin)" : " (Approved)"} — Full access to winner dossiers, links, and exports unlocked.`)
    );
  } else {
    els.accessBanner.className = "access-banner";
    const msg = !state.userProfile
      ? "Signed in with Google. Please complete the registration form to request access."
      : state.userProfile.status === "pending"
      ? "Registration pending approval by the site administrator."
      : "Your access request was not approved.";
    els.accessBanner.replaceChildren(el("span", null, `🔒 ${msg}`));
    const actBtn = el("button", "btn btn-sm btn-primary", !state.userProfile ? "Complete Registration" : "View Status");
    actBtn.type = "button";
    actBtn.addEventListener("click", openAuthModal);
    els.accessBanner.appendChild(actBtn);
  }
}

function setStepState(stepEl, mode) {
  stepEl.classList.remove("active", "done");
  if (mode === "active" || mode === "done") stepEl.classList.add(mode);
}

function updateAccessPageContent() {
  els.authErrorMsg.hidden = true;
  els.regErrorMsg.hidden = true;
  els.authStepSignIn.hidden = true;
  els.registrationForm.hidden = true;
  els.authStepPending.hidden = true;
  els.authStepRejected.hidden = true;
  els.authStepApproved.hidden = true;

  if (!state.authUser) {
    setStepState(els.stepIndicator1, "active");
    setStepState(els.stepIndicator2, "");
    setStepState(els.stepIndicator3, "");
    els.accessPageTitle.textContent = "Sign In & Registration";
    els.accessPageSubtitle.textContent = "Browse the directory freely. Sign in and get approved to view detailed winner profiles, external links, and CSV exports.";
    els.authStepSignIn.hidden = false;
  } else if (isApprovedUser()) {
    setStepState(els.stepIndicator1, "done");
    setStepState(els.stepIndicator2, "done");
    setStepState(els.stepIndicator3, "done");
    els.accessPageTitle.textContent = "Access Approved";
    els.accessPageSubtitle.textContent = "Your account is active.";
    els.approvedUserSummary.textContent = `Signed in as ${state.authUser.email}. You have full access to winner profiles, external links, and CSV exports.`;
    els.authStepApproved.hidden = false;
  } else if (!state.userProfile) {
    setStepState(els.stepIndicator1, "done");
    setStepState(els.stepIndicator2, "active");
    setStepState(els.stepIndicator3, "");
    els.accessPageTitle.textContent = "Complete Registration";
    els.accessPageSubtitle.textContent = "Submit your details for administrator review.";
    els.regEmail.value = state.authUser.email || "";
    els.regName.value = state.authUser.displayName || "";
    els.registrationForm.hidden = false;
  } else if (state.userProfile.status === "pending") {
    setStepState(els.stepIndicator1, "done");
    setStepState(els.stepIndicator2, "done");
    setStepState(els.stepIndicator3, "active");
    els.accessPageTitle.textContent = "Approval Pending";
    els.accessPageSubtitle.textContent = "Your registration is awaiting review by the site administrator.";
    els.pendingUserSummary.textContent = `Signed in as ${state.userProfile.name} (${state.userProfile.email}) — ${state.userProfile.organisation}.`;
    els.authStepPending.hidden = false;
  } else {
    setStepState(els.stepIndicator1, "done");
    setStepState(els.stepIndicator2, "done");
    setStepState(els.stepIndicator3, "");
    els.accessPageTitle.textContent = "Access Not Approved";
    els.accessPageSubtitle.textContent = "Please contact the site administrator.";
    els.authStepRejected.hidden = false;
  }
}

function showAccessPage() {
  updateAccessPageContent();
  els.dashboardContent.hidden = true;
  els.accessPage.hidden = false;
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function hideAccessPage() {
  els.accessPage.hidden = true;
  els.dashboardContent.hidden = false;
}

function openAuthModal() {
  showAccessPage();
}

function requireApprovedAccess(onAllowed) {
  if (isApprovedUser()) {
    onAllowed();
    return true;
  }
  openAuthModal();
  return false;
}

async function fetchUserProfile(user) {
  if (!user) {
    state.userProfile = null;
    state.isAdmin = false;
    return;
  }

  try {
    await getDocs(query(collection(db, "users"), limit(1)));
    state.isAdmin = true;
  } catch {
    state.isAdmin = false;
  }

  if (state.isAdmin) {
    const adminRef = doc(db, "users", user.uid);
    const snap = await getDoc(adminRef);
    if (!snap.exists()) {
      const adminDoc = {
        email: (user.email || "").toLowerCase(),
        name: user.displayName || "Admin",
        photoURL: user.photoURL || "",
        organisation: "Flugelsoft Labs",
        designation: "Administrator",
        purpose: "Site Administration",
        status: "approved",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      await setDoc(adminRef, adminDoc);
      state.userProfile = adminDoc;
    } else {
      state.userProfile = snap.data();
    }
    return;
  }

  const ref = doc(db, "users", user.uid);
  const snap = await getDoc(ref);
  state.userProfile = snap.exists() ? snap.data() : null;
}

async function handleGoogleSignIn() {
  els.authErrorMsg.hidden = true;
  try {
    await signInWithPopup(auth, googleProvider);
  } catch (err) {
    els.authErrorMsg.textContent = `Sign-in failed: ${err.message}`;
    els.authErrorMsg.hidden = false;
  }
}

async function handleSignOut() {
  await signOut(auth);
  if (els.detailDialog.open) els.detailDialog.close();
  hideAccessPage();
  switchTab("winners");
}

async function handleRegistrationSubmit(e) {
  e.preventDefault();
  if (!state.authUser) return;
  els.regErrorMsg.hidden = true;

  const name = els.regName.value.trim();
  const organisation = els.regOrg.value.trim();
  const designation = els.regDesignation.value.trim();
  const purpose = els.regPurpose.value.trim();

  if (!name || !organisation || !purpose) {
    els.regErrorMsg.textContent = "Please fill in all required fields.";
    els.regErrorMsg.hidden = false;
    return;
  }

  els.submitRegBtn.disabled = true;
  try {
    const payload = {
      email: state.authUser.email.toLowerCase(),
      name,
      photoURL: state.authUser.photoURL || "",
      organisation,
      designation,
      purpose,
      status: "pending",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      createdAtServer: serverTimestamp(),
    };
    await setDoc(doc(db, "users", state.authUser.uid), payload);
    state.userProfile = payload;
    renderAuthUI();
    openAuthModal();
  } catch (err) {
    els.regErrorMsg.textContent = `Registration failed: ${err.message}`;
    els.regErrorMsg.hidden = false;
  } finally {
    els.submitRegBtn.disabled = false;
  }
}

async function loadAdminUsers() {
  if (!isAdminUser()) return;
  els.adminCount.textContent = "Loading users…";
  const statusVal = els.adminStatusFilter.value;
  try {
    const usersCol = collection(db, "users");
    const q = statusVal === "ALL"
      ? query(usersCol, orderBy("createdAt", "desc"))
      : query(usersCol, where("status", "==", statusVal));
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => ({ uid: d.id, ...d.data() }));
    list.sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));

    els.adminCount.textContent = `Showing ${list.length} user(s)`;
    const frag = document.createDocumentFragment();
    for (const u of list) {
      const tr = document.createElement("tr");

      const tdUser = document.createElement("td");
      tdUser.appendChild(el("div", "cell-title", u.name || "—"));
      tdUser.appendChild(el("div", "cell-sub", u.email || ""));
      tr.appendChild(tdUser);

      const tdOrg = document.createElement("td");
      tdOrg.appendChild(el("div", "cell-title", u.organisation || "—"));
      tdOrg.appendChild(el("div", "cell-sub", u.designation || ""));
      tr.appendChild(tdOrg);

      const tdPurpose = document.createElement("td");
      tdPurpose.textContent = u.purpose || "—";
      tr.appendChild(tdPurpose);

      const tdStatus = document.createElement("td");
      tdStatus.appendChild(el("span", statusBadgeClass(u.status), u.status));
      tr.appendChild(tdStatus);

      const tdActions = document.createElement("td");
      const group = el("div", "action-group");
      if (u.uid !== state.authUser?.uid) {
        if (u.status !== "approved") {
          const approveBtn = el("button", "btn btn-success btn-sm", "Approve");
          approveBtn.type = "button";
          approveBtn.addEventListener("click", () => updateUserStatus(u.uid, "approved"));
          group.appendChild(approveBtn);
        }
        if (u.status !== "rejected") {
          const rejectBtn = el("button", "btn btn-danger btn-sm", "Reject");
          rejectBtn.type = "button";
          rejectBtn.addEventListener("click", () => updateUserStatus(u.uid, "rejected"));
          group.appendChild(rejectBtn);
        }
      } else {
        group.appendChild(el("span", "cell-sub", "Admin"));
      }
      tdActions.appendChild(group);
      tr.appendChild(tdActions);

      frag.appendChild(tr);
    }
    els.adminUsersBody.replaceChildren(frag);
  } catch (err) {
    els.adminCount.textContent = `Error loading users: ${err.message}`;
  }
}

async function updateUserStatus(uid, nextStatus) {
  if (!isAdminUser()) return;
  await updateDoc(doc(db, "users", uid), {
    status: nextStatus,
    reviewedBy: state.authUser?.email?.toLowerCase() || "admin",
    reviewedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });
  await loadAdminUsers();
}

function renderPagination(container, currentPage, totalItems, pageSize, onPageChange) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startIdx = totalItems === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endIdx = Math.min(totalItems, safePage * pageSize);

  const info = el("div", "results-meta", `Showing ${startIdx}–${endIdx} of ${totalItems} (Page ${safePage} of ${totalPages})`);
  const pagesWrap = el("div", "pagination-pages");

  const prevBtn = el("button", "page-btn", "‹ Prev");
  prevBtn.type = "button";
  prevBtn.disabled = safePage <= 1;
  prevBtn.addEventListener("click", () => onPageChange(safePage - 1));
  pagesWrap.appendChild(prevBtn);

  const maxVisible = 7;
  let startPage = Math.max(1, safePage - Math.floor(maxVisible / 2));
  let endPage = Math.min(totalPages, startPage + maxVisible - 1);
  if (endPage - startPage + 1 < maxVisible) {
    startPage = Math.max(1, endPage - maxVisible + 1);
  }

  for (let p = startPage; p <= endPage; p++) {
    const pBtn = el("button", p === safePage ? "page-btn active" : "page-btn", String(p));
    pBtn.type = "button";
    pBtn.addEventListener("click", () => onPageChange(p));
    pagesWrap.appendChild(pBtn);
  }

  const nextBtn = el("button", "page-btn", "Next ›");
  nextBtn.type = "button";
  nextBtn.disabled = safePage >= totalPages;
  nextBtn.addEventListener("click", () => onPageChange(safePage + 1));
  pagesWrap.appendChild(nextBtn);

  container.replaceChildren(info, pagesWrap);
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

  state.winnersPage = 1;
  renderWinnersTable();
}

function renderWinnersTable() {
  const total = state.filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / state.winnersPageSize));
  state.winnersPage = Math.min(state.winnersPage, totalPages);

  const start = (state.winnersPage - 1) * state.winnersPageSize;
  const slice = state.filtered.slice(start, start + state.winnersPageSize);

  els.resultsCount.textContent = `Showing ${slice.length} of ${total} matching winners (${state.winners.length} total)`;
  const frag = document.createDocumentFragment();

  for (const w of slice) {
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
    btn.addEventListener("click", () => requireApprovedAccess(() => openWinnerDialog(w)));
    tdBtn.appendChild(btn);
    tr.appendChild(tdBtn);

    frag.appendChild(tr);
  }

  els.winnersBody.replaceChildren(frag);
  renderPagination(els.winnersPagination, state.winnersPage, total, state.winnersPageSize, (p) => {
    state.winnersPage = p;
    renderWinnersTable();
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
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

  const matching = state.problems.filter((ps) => {
    if (!q) return true;
    const text = `${ps.problem_id} ${ps.problem_title} ${ps.department_or_partner} ${ps.description} ${(ps.tags || []).join(" ")}`.toLowerCase();
    return text.includes(q);
  });

  const total = matching.length;
  const totalPages = Math.max(1, Math.ceil(total / state.problemsPageSize));
  state.problemsPage = Math.min(state.problemsPage, totalPages);
  const start = (state.problemsPage - 1) * state.problemsPageSize;
  const slice = matching.slice(start, start + state.problemsPageSize);

  els.psResultsCount.textContent = `Showing ${slice.length} of ${total} problem statements`;
  const frag = document.createDocumentFragment();
  for (const ps of slice) {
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
      requireApprovedAccess(() => {
        switchTab("winners");
        els.problemFilter.value = ps.problem_id;
        applyFilters();
      });
    });
    card.appendChild(viewBtn);

    frag.appendChild(card);
  }
  els.problemsGrid.replaceChildren(frag);
  renderPagination(els.problemsPagination, state.problemsPage, total, state.problemsPageSize, (p) => {
    state.problemsPage = p;
    renderProblemsGrid();
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
}

function switchTab(tab) {
  const isWinners = tab === "winners";
  const isProblems = tab === "problems";
  const isAdmin = tab === "admin" && isAdminUser();

  els.tabWinners.classList.toggle("active", isWinners);
  els.tabProblems.classList.toggle("active", isProblems);
  els.tabAdmin.classList.toggle("active", isAdmin);

  els.tabWinners.setAttribute("aria-selected", String(isWinners));
  els.tabProblems.setAttribute("aria-selected", String(isProblems));
  els.tabAdmin.setAttribute("aria-selected", String(isAdmin));

  els.winnersView.hidden = !isWinners;
  els.problemsView.hidden = !isProblems;
  els.adminView.hidden = !isAdmin;

  if (isAdmin) loadAdminUsers();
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

// Gate any link click on the home page for unauthenticated/unapproved users
document.addEventListener("click", (e) => {
  const anchor = e.target.closest("a[href]");
  if (!anchor) return;
  if (!isApprovedUser()) {
    e.preventDefault();
    openAuthModal();
  }
});

onAuthStateChanged(auth, async (user) => {
  state.authUser = user;
  state.authReady = true;
  await fetchUserProfile(user);
  renderAuthUI();
  if (!els.accessPage.hidden) {
    if (isApprovedUser()) {
      hideAccessPage();
    } else {
      updateAccessPageContent();
    }
  }
});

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
els.pageSizeSelect.addEventListener("change", () => {
  state.winnersPageSize = Number(els.pageSizeSelect.value) || 25;
  state.winnersPage = 1;
  renderWinnersTable();
});
els.resetBtn.addEventListener("click", () => {
  els.searchInput.value = "";
  els.typeFilter.value = "ALL";
  els.problemFilter.value = "ALL";
  els.confidenceFilter.value = "ALL";
  els.pageSizeSelect.value = "25";
  state.winnersPageSize = 25;
  applyFilters();
});
els.psSearchInput.addEventListener("input", () => {
  state.problemsPage = 1;
  renderProblemsGrid();
});
els.tabWinners.addEventListener("click", () => switchTab("winners"));
els.tabProblems.addEventListener("click", () => switchTab("problems"));
els.tabAdmin.addEventListener("click", () => switchTab("admin"));
els.adminStatusFilter.addEventListener("change", loadAdminUsers);
els.refreshAdminBtn.addEventListener("click", loadAdminUsers);
els.exportCsvBtn.addEventListener("click", () => requireApprovedAccess(exportFilteredCsv));
els.closeDialogBtn.addEventListener("click", () => els.detailDialog.close());
els.detailDialog.addEventListener("click", (e) => {
  if (e.target === els.detailDialog) els.detailDialog.close();
});
els.backToDirectoryBtn.addEventListener("click", hideAccessPage);
els.pendingBackBtn.addEventListener("click", hideAccessPage);
els.rejectedBackBtn.addEventListener("click", hideAccessPage);
els.continueToDirectoryBtn.addEventListener("click", hideAccessPage);
els.modalGoogleSignInBtn.addEventListener("click", handleGoogleSignIn);
els.registrationForm.addEventListener("submit", handleRegistrationSubmit);
els.regSignOutBtn.addEventListener("click", handleSignOut);
els.pendingSignOutBtn.addEventListener("click", handleSignOut);
els.rejectedSignOutBtn.addEventListener("click", handleSignOut);
els.refreshStatusBtn.addEventListener("click", async () => {
  await fetchUserProfile(state.authUser);
  renderAuthUI();
  openAuthModal();
});

init().catch((err) => {
  els.resultsCount.textContent = `Error loading data: ${err.message}`;
});
