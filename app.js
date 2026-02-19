const STORAGE_KEY = "miSueldoAppDataV2";

const DEFAULT_DATA = {
  configured: false,
  salary: 0,
  frequency: "mensual",
  currency: "USD",
  transactions: [],
  goals: [],
  theme: "light",
};

let state = { ...DEFAULT_DATA };
let currentView = "dashboard";
let currentFilter = "todos";

document.addEventListener("DOMContentLoaded", () => {
  loadData();
  bindEvents();
  applyTheme();
  renderAll();

  if (!state.configured) {
    openModal("modalConfig");
  } else {
    document.getElementById("appShell").classList.remove("hidden");
  }
});

function bindEvents() {
  document.querySelectorAll("[data-view]").forEach((btn) => {
    btn.addEventListener("click", () => navigateTo(btn.dataset.view));
  });

  document.querySelectorAll("[data-nav]").forEach((btn) => {
    btn.addEventListener("click", () => navigateTo(btn.dataset.nav));
  });

  document.querySelectorAll(".tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      currentFilter = btn.dataset.filter;
      document.querySelectorAll(".tab").forEach((tab) => tab.classList.remove("active"));
      btn.classList.add("active");
      renderTransactions();
    });
  });

  document.querySelectorAll(".overlay").forEach((ov) => {
    ov.addEventListener("click", () => closeModal(ov.dataset.close));
  });

  document.getElementById("btnTheme").addEventListener("click", () => {
    state.theme = state.theme === "light" ? "dark" : "light";
    saveData();
    applyTheme();
  });

  document.getElementById("btnOpenConfig").addEventListener("click", openConfigWithData);
  document.getElementById("btnConfigAgain").addEventListener("click", openConfigWithData);
  document.getElementById("btnNewGoal").addEventListener("click", () => openModal("modalGoal"));

  document.getElementById("fab").addEventListener("click", () => {
    if (currentView === "metas") openModal("modalGoal");
    else openModal("modalTx");
  });

  document.getElementById("btnExport").addEventListener("click", exportData);
  document.getElementById("btnImport").addEventListener("click", () => {
    document.getElementById("importInput").click();
  });
  document.getElementById("btnReset").addEventListener("click", resetData);

  document.getElementById("importInput").addEventListener("change", importData);

  document.getElementById("formConfig").addEventListener("submit", onSaveConfig);
  document.getElementById("formTx").addEventListener("submit", onSaveTransaction);
  document.getElementById("formGoal").addEventListener("submit", onSaveGoal);
  document.getElementById("formContrib").addEventListener("submit", onContributeGoal);
}

function loadData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    state = sanitizeData(parsed);
  } catch (_) {
    state = { ...DEFAULT_DATA };
  }
}

function sanitizeData(data) {
  const safe = {
    ...DEFAULT_DATA,
    ...(data && typeof data === "object" ? data : {}),
  };
  if (!Array.isArray(safe.transactions)) safe.transactions = [];
  if (!Array.isArray(safe.goals)) safe.goals = [];
  if (typeof safe.salary !== "number" || Number.isNaN(safe.salary)) safe.salary = 0;
  return safe;
}

function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function applyTheme() {
  document.body.dataset.theme = state.theme;
}

function navigateTo(view) {
  currentView = view;
  document.querySelectorAll(".view").forEach((el) => el.classList.remove("active"));
  document.querySelectorAll(".nav-btn").forEach((el) => el.classList.remove("active"));

  const panel = document.getElementById(`view-${view}`);
  const nav = document.querySelector(`.nav-btn[data-view="${view}"]`);
  if (panel) panel.classList.add("active");
  if (nav) nav.classList.add("active");

  if (view === "gastos") renderTransactions();
  if (view === "metas") renderGoals();
}

function renderAll() {
  document.getElementById("appShell").classList.remove("hidden");
  renderGreeting();
  renderDashboard();
  renderTransactions();
  renderGoals();
}

function renderGreeting() {
  const hour = new Date().getHours();
  let text = "Buenos dias";
  if (hour >= 12) text = "Buenas tardes";
  if (hour >= 19) text = "Buenas noches";
  document.getElementById("greeting").textContent = text;
}

function renderDashboard() {
  const totalSpent = state.transactions.reduce((sum, tx) => sum + tx.amount, 0);
  const needsBudget = state.salary * 0.5;
  const wantsBudget = state.salary * 0.3;
  const saveBudget = state.salary * 0.2;
  const needsSpent = state.transactions.filter((tx) => tx.category === "necesidades").reduce((sum, tx) => sum + tx.amount, 0);
  const wantsSpent = state.transactions.filter((tx) => tx.category === "deseos").reduce((sum, tx) => sum + tx.amount, 0);
  const saved = state.goals.reduce((sum, goal) => sum + goal.saved, 0);
  const available = state.salary - totalSpent;

  document.getElementById("availableAmount").textContent = formatMoney(available);
  document.getElementById("periodLabel").textContent = getPeriodText();

  document.getElementById("needAmount").textContent = `${formatMoney(needsSpent)} / ${formatMoney(needsBudget)}`;
  document.getElementById("wantAmount").textContent = `${formatMoney(wantsSpent)} / ${formatMoney(wantsBudget)}`;
  document.getElementById("saveAmount").textContent = `${formatMoney(saved)} / ${formatMoney(saveBudget)}`;

  updateBar("needBar", needsSpent, needsBudget);
  updateBar("wantBar", wantsSpent, wantsBudget);
  updateBar("saveBar", saved, saveBudget);

  const recent = [...state.transactions].sort((a, b) => b.date - a.date).slice(0, 5);
  renderList(
    document.getElementById("recentList"),
    recent,
    (tx) => `
      <article class="item">
        <div>
          <p class="item-title">${escapeHtml(tx.concept)}</p>
          <p class="item-sub">${formatDate(tx.date)} | ${tx.category}</p>
        </div>
        <p class="money minus">${formatMoney(tx.amount)}</p>
      </article>
    `,
    "Sin movimientos."
  );
}

function renderTransactions() {
  const filtered = currentFilter === "todos"
    ? state.transactions
    : state.transactions.filter((tx) => tx.category === currentFilter);

  const sorted = [...filtered].sort((a, b) => b.date - a.date);
  renderList(
    document.getElementById("transactionList"),
    sorted,
    (tx) => `
      <article class="item">
        <div>
          <p class="item-title">${escapeHtml(tx.concept)}</p>
          <p class="item-sub">${formatDate(tx.date)} | ${tx.category}</p>
        </div>
        <div class="row-actions">
          <p class="money minus">${formatMoney(tx.amount)}</p>
          <button class="small danger" type="button" data-delete-tx="${tx.id}">Eliminar</button>
        </div>
      </article>
    `,
    "No hay gastos para este filtro."
  );

  document.querySelectorAll("[data-delete-tx]").forEach((btn) => {
    btn.addEventListener("click", () => deleteTransaction(Number(btn.dataset.deleteTx)));
  });
}

function renderGoals() {
  renderList(
    document.getElementById("goalList"),
    state.goals,
    (goal) => {
      const pct = goal.target > 0 ? Math.min((goal.saved / goal.target) * 100, 100) : 0;
      return `
        <article class="item goal">
          <div>
            <p class="item-title">${escapeHtml(goal.name)}</p>
            <p class="item-sub">${formatMoney(goal.saved)} / ${formatMoney(goal.target)}</p>
            <div class="bar mini"><div class="bar-fill save" style="width:${pct}%"></div></div>
          </div>
          <div class="row-actions">
            <button class="small" type="button" data-contrib-goal="${goal.id}">Aportar</button>
            <button class="small danger" type="button" data-delete-goal="${goal.id}">Eliminar</button>
          </div>
        </article>
      `;
    },
    "No tienes metas aun."
  );

  document.querySelectorAll("[data-contrib-goal]").forEach((btn) => {
    btn.addEventListener("click", () => openContrib(Number(btn.dataset.contribGoal)));
  });

  document.querySelectorAll("[data-delete-goal]").forEach((btn) => {
    btn.addEventListener("click", () => deleteGoal(Number(btn.dataset.deleteGoal)));
  });
}

function renderList(container, items, template, emptyMessage) {
  if (!container) return;
  if (!items.length) {
    container.innerHTML = `<p class="empty">${emptyMessage}</p>`;
    return;
  }
  container.innerHTML = items.map(template).join("");
}

function updateBar(id, used, total) {
  const bar = document.getElementById(id);
  if (!bar) return;
  const pct = total > 0 ? Math.min((used / total) * 100, 100) : 0;
  bar.style.width = `${pct}%`;
}

function openConfigWithData() {
  document.getElementById("salaryInput").value = state.salary || "";
  document.getElementById("freqInput").value = state.frequency;
  document.getElementById("currencyInput").value = state.currency;
  openModal("modalConfig");
}

function onSaveConfig(event) {
  event.preventDefault();
  state.salary = Number(document.getElementById("salaryInput").value);
  state.frequency = document.getElementById("freqInput").value;
  state.currency = document.getElementById("currencyInput").value;
  state.configured = true;
  saveData();
  closeModal("modalConfig");
  renderAll();
  showToast("Configuracion guardada");
}

function onSaveTransaction(event) {
  event.preventDefault();
  const amount = Number(document.getElementById("txAmount").value);
  const concept = document.getElementById("txConcept").value.trim();
  const category = document.getElementById("txCategory").value;

  if (!amount || !concept) {
    showToast("Completa todos los campos", true);
    return;
  }

  state.transactions.push({
    id: Date.now(),
    amount,
    concept,
    category,
    date: Date.now(),
  });
  saveData();
  event.target.reset();
  closeModal("modalTx");
  renderDashboard();
  if (currentView === "gastos") renderTransactions();
  showToast("Movimiento guardado");
}

function onSaveGoal(event) {
  event.preventDefault();
  const name = document.getElementById("goalName").value.trim();
  const target = Number(document.getElementById("goalTarget").value);
  if (!name || !target) {
    showToast("Datos invalidos", true);
    return;
  }

  state.goals.push({
    id: Date.now(),
    name,
    target,
    saved: 0,
  });
  saveData();
  event.target.reset();
  closeModal("modalGoal");
  renderGoals();
  renderDashboard();
  showToast("Meta creada");
}

function openContrib(goalId) {
  const goal = state.goals.find((item) => item.id === goalId);
  if (!goal) return;
  document.getElementById("contribGoalId").value = String(goal.id);
  document.getElementById("contribTitle").textContent = `Aportar a ${goal.name}`;
  openModal("modalContrib");
}

function onContributeGoal(event) {
  event.preventDefault();
  const goalId = Number(document.getElementById("contribGoalId").value);
  const amount = Number(document.getElementById("contribAmount").value);
  if (!amount || amount <= 0) {
    showToast("Monto invalido", true);
    return;
  }

  const goal = state.goals.find((item) => item.id === goalId);
  if (!goal) return;
  goal.saved += amount;
  saveData();
  event.target.reset();
  closeModal("modalContrib");
  renderGoals();
  renderDashboard();
  showToast("Aporte registrado");
}

function deleteTransaction(txId) {
  state.transactions = state.transactions.filter((tx) => tx.id !== txId);
  saveData();
  renderTransactions();
  renderDashboard();
}

function deleteGoal(goalId) {
  state.goals = state.goals.filter((goal) => goal.id !== goalId);
  saveData();
  renderGoals();
  renderDashboard();
}

function exportData() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `mi-sueldo-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast("Datos exportados");
}

function importData(event) {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const parsed = JSON.parse(e.target.result);
      state = sanitizeData(parsed);
      saveData();
      renderAll();
      showToast("Datos importados");
    } catch (_) {
      showToast("Archivo invalido", true);
    }
  };
  reader.readAsText(file);
  event.target.value = "";
}

function resetData() {
  const ok = confirm("Se borraran todos los datos. Continuar?");
  if (!ok) return;
  state = { ...DEFAULT_DATA };
  saveData();
  renderAll();
  openModal("modalConfig");
}

function openModal(id) {
  document.getElementById(id).classList.remove("hidden");
}

function closeModal(id) {
  const modal = document.getElementById(id);
  modal.classList.add("hidden");
}

function showToast(message, isError = false) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.remove("hidden", "error");
  if (isError) toast.classList.add("error");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => {
    toast.classList.add("hidden");
  }, 1800);
}

function formatMoney(value) {
  const amount = typeof value === "number" && !Number.isNaN(value) ? value : 0;
  return new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency: state.currency || "USD",
    minimumFractionDigits: 2,
  }).format(amount);
}

function formatDate(ts) {
  return new Date(ts).toLocaleDateString("es-ES", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function getPeriodText() {
  if (state.frequency === "quincenal") return "Esta quincena";
  if (state.frequency === "semanal") return "Esta semana";
  return "Este mes";
}

function escapeHtml(text) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
