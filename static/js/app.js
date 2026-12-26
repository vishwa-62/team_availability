const state = { members: [], statusFilter: "all", roleFilter: "all", sort: "default", search: "", pending: new Set() };
const isStaticHost = window.location.hostname.endsWith("github.io") || window.location.protocol === "file:";
const staticMembersKey = "teampulse-static-members";
const defaultStaticMembers = [
  { id: 1, name: "Aarav Sharma", role: "Project Manager", available: true },
  { id: 2, name: "Maya Patel", role: "Frontend Developer", available: true },
  { id: 3, name: "Liam Chen", role: "Backend Developer", available: false },
  { id: 4, name: "Sophia Martinez", role: "Full Stack Developer", available: true },
  { id: 5, name: "Noah Williams", role: "UI/UX Designer", available: false },
  { id: 6, name: "Emma Thompson", role: "Software Tester", available: true },
  { id: 7, name: "Oliver Brown", role: "Database Administrator", available: false },
  { id: 8, name: "Zoe Wilson", role: "DevOps Engineer", available: true }
];

function getStaticMembers() {
  try {
    const saved = JSON.parse(localStorage.getItem(staticMembersKey));
    if (Array.isArray(saved) && saved.length) return saved;
  } catch (_) {}
  localStorage.setItem(staticMembersKey, JSON.stringify(defaultStaticMembers));
  return defaultStaticMembers.map(member => ({ ...member }));
}

function saveStaticMembers(members) {
  localStorage.setItem(staticMembersKey, JSON.stringify(members));
}

const elements = {
  grid: document.getElementById("membersGrid"), loading: document.getElementById("loadingState"),
  error: document.getElementById("errorState"), empty: document.getElementById("emptyState"),
  search: document.getElementById("searchInput"), role: document.getElementById("roleFilter"),
  sort: document.getElementById("sortSelect"), toast: document.getElementById("toastContainer")
};

function initials(name) {
  return name.split(" ").map(part => part[0]).slice(0, 2).join("").toUpperCase();
}

function toast(message, type = "success") {
  const item = document.createElement("div");
  item.className = `toast ${type}`;
  item.textContent = message;
  elements.toast.appendChild(item);
  setTimeout(() => item.remove(), 4200);
}

async function fetchMembers({ quiet = false } = {}) {
  if (isStaticHost) {
    state.members = getStaticMembers();
    renderAll();
    elements.error.hidden = true;
    elements.loading.hidden = true;
    return true;
  }
  try {
    const response = await fetch("/members", { cache: "no-store" });
    if (!response.ok) throw new Error(`Server returned ${response.status}`);
    const members = await response.json();
    state.members = members;
    renderAll();
    return true;
  } catch (error) {
    elements.loading.hidden = true;
    elements.grid.hidden = true;
    elements.empty.hidden = true;
    elements.error.hidden = false;
    if (!quiet) toast("Could not load team data.", "error");
    return false;
  }
}

function updateStats() {
  const total = state.members.length;
  const available = state.members.filter(member => member.available).length;
  const unavailable = total - available;
  const percentage = total ? Math.round(available / total * 100) : 0;
  document.getElementById("totalStat").textContent = total;
  document.getElementById("availableStat").textContent = available;
  document.getElementById("unavailableStat").textContent = unavailable;
  document.getElementById("percentageStat").textContent = `${percentage}%`;
  document.getElementById("chartPercentage").textContent = `${percentage}%`;
  document.getElementById("chartAvailable").textContent = available;
  document.getElementById("chartUnavailable").textContent = unavailable;
  const chart = document.getElementById("availabilityChart");
  chart.style.background = `conic-gradient(var(--green) 0 ${percentage}%, #d9dee4 ${percentage}% 100%)`;
  chart.setAttribute("aria-label", `${available} available and ${unavailable} unavailable`);
}

function populateRoles() {
  const previous = elements.role.value || state.roleFilter;
  const roles = [...new Set(state.members.map(member => member.role))].sort();
  elements.role.innerHTML = '<option value="all">All roles</option>' +
    roles.map(role => `<option value="${escapeHtml(role)}">${escapeHtml(role)}</option>`).join("");
  elements.role.value = roles.includes(previous) ? previous : "all";
  state.roleFilter = elements.role.value;
}

function escapeHtml(value) {
  const node = document.createElement("div");
  node.textContent = value;
  return node.innerHTML;
}

function filteredMembers() {
  const query = state.search.toLowerCase();
  let members = state.members.filter(member => {
    const matchesSearch = `${member.name} ${member.role}`.toLowerCase().includes(query);
    const matchesStatus = state.statusFilter === "all" ||
      (state.statusFilter === "available" ? member.available : !member.available);
    const matchesRole = state.roleFilter === "all" || member.role === state.roleFilter;
    return matchesSearch && matchesStatus && matchesRole;
  });
  if (state.sort === "name") members.sort((a, b) => a.name.localeCompare(b.name));
  if (state.sort === "availability") members.sort((a, b) => Number(b.available) - Number(a.available));
  return members;
}

function renderMembers() {
  const members = filteredMembers();
  elements.loading.hidden = true;
  elements.error.hidden = true;
  elements.empty.hidden = members.length > 0;
  elements.grid.hidden = members.length === 0;
  elements.grid.innerHTML = members.map(member => `
    <article class="member-card ${member.available ? "available" : ""}" data-member-id="${member.id}">
      <div class="member-head">
        <div class="profile-avatar">${initials(member.name)}</div>
        <div class="member-info"><h3>${escapeHtml(member.name)}</h3><p>${escapeHtml(member.role)}</p></div>
      </div>
      <div class="member-status">
        <span class="status-label"><i class="status-dot"></i><span>${member.available ? "Available" : "Unavailable"}</span></span>
        <label class="toggle" title="Change availability for ${escapeHtml(member.name)}">
          <input type="checkbox" ${member.available ? "checked" : ""} ${state.pending.has(member.id) ? "disabled" : ""} data-toggle-id="${member.id}" aria-label="Set ${escapeHtml(member.name)} available">
          <span class="toggle-track"></span>
        </label>
      </div>
    </article>`).join("");
}

function renderAll() {
  updateStats();
  populateRoles();
  renderMembers();
  elements.loading.hidden = true;
  elements.error.hidden = true;
  elements.grid.hidden = false;
}

async function changeAvailability(memberId, requested) {
  if (state.pending.has(memberId)) return;
  const member = state.members.find(item => item.id === memberId);
  if (!member) return;
  const confirmed = member.available;
  state.pending.add(memberId);
  renderMembers();

  if (isStaticHost) {
    member.available = requested;
    saveStaticMembers(state.members);
    updateStats();
    state.pending.delete(memberId);
    renderAll();
    toast(`${member.name} is now ${requested ? "available" : "unavailable"}.`);
    return;
  }

  try {
    const response = await fetch(`/members/${memberId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ available: requested })
    });
    if (!response.ok) {
      let message = "Availability update failed.";
      try { message = (await response.json()).error || message; } catch (_) {}
      throw new Error(message);
    }
    const updated = await response.json();
    const index = state.members.findIndex(item => item.id === memberId);
    if (index !== -1) state.members[index] = updated;
    updateStats();
    toast(`${updated.name} is now ${updated.available ? "available" : "unavailable"}.`);
  } catch (error) {
    member.available = confirmed;
    toast(error.message || "Availability update failed.", "error");
  } finally {
    state.pending.delete(memberId);
    renderAll();
  }
}

elements.grid.addEventListener("change", event => {
  const toggle = event.target.closest("[data-toggle-id]");
  if (!toggle) return;
  const id = Number(toggle.dataset.toggleId);
  changeAvailability(id, toggle.checked);
});

elements.search.addEventListener("input", event => {
  state.search = event.target.value;
  renderMembers();
});
elements.role.addEventListener("change", event => {
  state.roleFilter = event.target.value;
  renderMembers();
});
elements.sort.addEventListener("change", event => {
  state.sort = event.target.value;
  renderMembers();
});
document.getElementById("statusFilter").addEventListener("click", event => {
  const button = event.target.closest("button[data-filter]");
  if (!button) return;
  document.querySelectorAll("#statusFilter button").forEach(item => item.classList.toggle("active", item === button));
  state.statusFilter = button.dataset.filter;
  renderMembers();
});
document.getElementById("refreshButton").addEventListener("click", async () => {
  const loaded = await fetchMembers();
  if (loaded) toast("Team data refreshed.");
});
document.getElementById("retryButton").addEventListener("click", () => fetchMembers());

function setTheme(theme) {
  document.body.classList.toggle("dark", theme === "dark");
  document.getElementById("themeToggle").textContent = theme === "dark" ? "☀" : "☾";
  localStorage.setItem("teampulse-theme", theme);
}
document.getElementById("themeToggle").addEventListener("click", () => {
  setTheme(document.body.classList.contains("dark") ? "light" : "dark");
});
document.getElementById("settingsThemeToggle").addEventListener("click", () => {
  setTheme(document.body.classList.contains("dark") ? "light" : "dark");
});
setTheme(localStorage.getItem("teampulse-theme") || "light");

function showSection(section) {
  document.querySelectorAll(".content-section").forEach(item => item.classList.remove("active"));
  document.querySelectorAll(".nav-item").forEach(item => item.classList.toggle("active", item.dataset.section === section));
  const names = { overview: "Team Overview", members: "Team Members", availability: "Availability", settings: "Settings" };
  document.getElementById("pageTitle").textContent = names[section];
  if (section === "overview") document.getElementById("overviewSection").classList.add("active");
  else if (section === "members") {
    document.getElementById("overviewSection").classList.add("active");
    setTimeout(() => document.querySelector(".team-section").scrollIntoView({ behavior: "smooth" }), 0);
  } else if (section === "availability") {
    document.getElementById("overviewSection").classList.add("active");
    setTimeout(() => document.querySelector(".overview-panel").scrollIntoView({ behavior: "smooth" }), 0);
  } else document.getElementById("settingsSection").classList.add("active");
  closeMobileNav();
}

document.querySelectorAll(".nav-item").forEach(item => item.addEventListener("click", () => showSection(item.dataset.section)));

const sidebar = document.getElementById("sidebar");
const overlay = document.getElementById("sidebarOverlay");
const mobileMenu = document.getElementById("mobileMenu");
function closeMobileNav() {
  sidebar.classList.remove("open");
  overlay.classList.remove("open");
  mobileMenu.setAttribute("aria-expanded", "false");
  mobileMenu.setAttribute("aria-label", "Open navigation");
}
mobileMenu.addEventListener("click", () => {
  const opening = !sidebar.classList.contains("open");
  sidebar.classList.toggle("open", opening);
  overlay.classList.toggle("open", opening);
  mobileMenu.setAttribute("aria-expanded", String(opening));
  mobileMenu.setAttribute("aria-label", opening ? "Close navigation" : "Open navigation");
});
overlay.addEventListener("click", closeMobileNav);

window.addEventListener("online", () => {
  fetchMembers({ quiet: true }).then(ok => { if (ok) toast("Connection restored. Team data synchronized."); });
});

fetchMembers();
