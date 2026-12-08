(() => {
  "use strict";

  const THEME_STORAGE_KEY = "daylight-theme";
  const categories = ["Work", "Personal", "Wellness"];
  const PRIORITIES = ["Low", "Medium", "High"];
  const $ = (selector) => document.querySelector(selector);

  const elements = {
    list: $("#task-list"), dialog: $("#task-dialog"), detailsDialog: $("#task-details-dialog"),
    form: $("#task-form"), content: $(".content"), accountPage: $("#account-page"),
    accountTheme: $("#account-theme"), accountTaskCount: $("#account-task-count"),
    title: $("#page-title"), caption: $("#page-caption"), breadcrumb: $("#breadcrumb-view"),
    listTitle: $("#list-title"), listDate: $("#list-date"), count: $("#visible-count"),
    search: $("#task-search"), date: $("#task-date"), progressCaption: $("#progress-caption"),
    progressPercent: $("#progress-percent"), progressFill: $("#progress-fill"),
    progressTrack: $(".progress-track"), progressMessage: $("#progress-message"),
    themeToggle: $("#theme-toggle"), authDialog: $("#auth-dialog"), authForm: $("#auth-form"),
    authError: $("#auth-error"),
  };

  const dateString = (date) => {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  };
  const today = dateString(new Date());
  const offsetDate = (days) => { const d = new Date(); d.setDate(d.getDate() + days); return dateString(d); };

  let tasks = [];
  let currentUser = null;
  let activeView = "today";
  let activeCategory = "";
  let searchTerm = "";
  let editingTaskId = null;
  let selectedTaskId = null;
  let authMode = "login";
  let busy = false;

  async function api(url, options = {}) {
    const response = await fetch(url, {
      ...options,
      credentials: "same-origin",
      headers: { ...(options.body ? { "Content-Type": "application/json" } : {}), ...(options.headers || {}) },
    });
    const data = response.status === 204 ? null : await response.json().catch(() => ({}));
    if (!response.ok) {
      if (response.status === 401 && url !== "/api/auth/login" && url !== "/api/auth/register") showAuth();
      throw new Error(data?.error || `Request failed (${response.status})`);
    }
    return data;
  }

  function normalizeTask(task) {
    return {
      id: task.id,
      title: task.title ?? task.task ?? "Untitled task",
      description: task.description ?? task.task_details ?? "",
      date: (task.date ?? task.due_date ?? "").slice(0, 10),      priority: typeof task.priority === "number" ? (PRIORITIES[task.priority] || "Low") : (task.priority || "Low"),
      category: typeof task.category === "object" ? task.category.category : task.category,
      completed: Boolean(task.completed ?? task.task_complete),
      is_daily: Boolean(task.is_daily),
    };
  }

  async function loadTasks() {
    const result = await api("/api/tasks/");
    tasks = (Array.isArray(result) ? result : result.tasks || []).map(normalizeTask);
    render();
  }

  function showMessage(message) {
    const node = $("#app-message");
    if (!node) return;
    node.textContent = message;
    node.hidden = false;
    window.clearTimeout(showMessage.timer);
    showMessage.timer = window.setTimeout(() => { node.hidden = true; }, 4500);
  }

  function applyTheme(theme, persist = false) {
    const dark = theme === "dark";
    document.body.dataset.theme = dark ? "dark" : "light";
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    document.documentElement.style.colorScheme = dark ? "dark" : "light";
    elements.themeToggle.setAttribute("aria-pressed", String(dark));
    elements.themeToggle.setAttribute("aria-label", `Switch to ${dark ? "light" : "dark"} mode`);
    elements.themeToggle.title = `Switch to ${dark ? "light" : "dark"} mode`;
    elements.themeToggle.firstElementChild.textContent = dark ? "☀" : "☾";
    elements.accountTheme.textContent = dark ? "Night mode" : "Daylight mode";
    $("meta[name='theme-color']").content = dark ? "#17161d" : "#f8f7f4";
    if (persist) localStorage.setItem(THEME_STORAGE_KEY, dark ? "dark" : "light");
  }

  function prettyDate(value) {
    if (!value) return "No date";
    if (value === today) return "Today";
    if (value === offsetDate(1)) return "Tomorrow";
    return new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(new Date(`${value}T12:00:00`));
  }

  function currentTasks() {
    return tasks.filter((task) => {
      if (activeCategory && task.category !== activeCategory) return false;
      if (activeView === "today" && (task.completed || task.date > today)) return false;
      if (activeView === "upcoming" && (task.completed || task.date <= today)) return false;
      if (activeView === "important" && (task.completed || task.priority !== "High")) return false;
      if (activeView === "completed" && !task.completed) return false;
      const query = searchTerm.trim().toLowerCase();
      if (query && !`${task.title} ${task.description} ${task.category} ${task.priority}`.toLowerCase().includes(query)) return false;
      return true;
    }).sort((a, b) => Number(a.completed) - Number(b.completed) || (a.date || "").localeCompare(b.date || ""));
  }

  function updateCounts() {
    const counts = {
      today: tasks.filter((t) => !t.completed && t.date <= today).length,
      upcoming: tasks.filter((t) => !t.completed && t.date > today).length,
      important: tasks.filter((t) => !t.completed && t.priority === "High").length,
      completed: tasks.filter((t) => t.completed).length,
    };
    document.querySelectorAll("[data-count]").forEach((node) => { node.textContent = String(counts[node.dataset.count] || 0); });
    document.querySelectorAll("[data-category-count]").forEach((node) => {
      node.textContent = String(tasks.filter((t) => t.category === node.dataset.categoryCount && !t.completed).length);
    });
    const due = tasks.filter((t) => t.date <= today);
    const done = due.filter((t) => t.completed).length;
    const percent = due.length ? Math.round(done / due.length * 100) : 0;
    elements.progressCaption.textContent = `${done} of ${due.length} tasks completed today`;
    elements.progressPercent.textContent = `${percent}%`;
    elements.progressFill.style.width = `${percent}%`;
    elements.progressTrack.setAttribute("aria-valuenow", String(percent));
    elements.progressMessage.textContent = due.length && done === due.length ? "You’ve done everything for today!" : `You’re doing great, ${currentUser?.username || "there"}!`;
    elements.accountTaskCount.textContent = String(tasks.length);
  }

  function openAccount() {
    elements.content.hidden = true;
    elements.accountPage.hidden = false;
    elements.breadcrumb.textContent = "Account";
    $("#account-link").setAttribute("aria-current", "page");
  }
  function closeAccount() {
    elements.accountPage.hidden = true;
    elements.content.hidden = false;
    $("#account-link").removeAttribute("aria-current");
    render();
  }

  function makeTaskElement(task) {
    const row = document.createElement("article");
    row.className = `task-row${task.completed ? " completed" : ""}`;
    const check = document.createElement("button");
    check.className = `task-check${task.completed ? " checked" : ""}`;
    check.type = "button";
    check.textContent = task.completed ? "✓" : "";
    check.setAttribute("aria-label", `${task.completed ? "Mark incomplete" : "Complete"} ${task.title}`);
    check.setAttribute("aria-pressed", String(task.completed));
    check.addEventListener("click", async () => {
      try {
        await api(`/api/tasks/${task.id}/complete`, { method: "PATCH", body: JSON.stringify({ completed: !task.completed }) });
        await loadTasks();
      } catch (error) { showMessage(error.message); }
    });

    const main = document.createElement("div"); main.className = "task-main";
    const title = document.createElement("span"); title.className = "task-name"; title.textContent = task.title; main.append(title);
    if (task.description) { const desc = document.createElement("span"); desc.className = "task-description"; desc.textContent = task.description; main.append(desc); }
    const mobileMeta = document.createElement("span"); mobileMeta.className = "task-mobile-meta"; mobileMeta.textContent = `${task.category} · ${prettyDate(task.date)}`; main.append(mobileMeta);
    const category = document.createElement("span"); category.className = `category-tag ${task.category.toLowerCase()}`; category.textContent = task.category;
    const due = document.createElement("span"); due.className = "task-due"; due.innerHTML = '<span class="due-dot" aria-hidden="true"></span>'; due.append(document.createTextNode(prettyDate(task.date)));
    const priority = document.createElement("span"); priority.className = `priority-tag ${task.priority.toLowerCase()}`; priority.innerHTML = '<span aria-hidden="true"></span>'; priority.append(document.createTextNode(task.priority));
    const details = document.createElement("button"); details.className = "view-task-button"; details.type = "button"; details.setAttribute("aria-label", `View details for ${task.title}`); details.title = "View task details";
    details.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
    details.addEventListener("click", () => openTaskDetails(task));
    row.append(check, main, category, due, priority, details);
    return row;
  }

  function openTaskDetails(task) {
    selectedTaskId = task.id;
    $("#task-details-title").textContent = task.title;
    $("#task-details-description").textContent = task.description || "No description provided.";
    const taskDate = parseTaskDate(task.date);
  $("#task-details-date").textContent = taskDate
      ? new Intl.DateTimeFormat("en", {
          weekday: "long",
          year: "numeric",
          month: "long",
          day: "numeric"
      }).format(taskDate)
      : "No date";
    $("#task-details-priority").textContent = task.priority;
    $("#task-details-category").textContent = task.category;
    $("#task-details-status").textContent = task.completed ? "Completed" : "In progress";
    elements.detailsDialog.showModal();
  }
  function parseTaskDate(value) {
      if (!value) return null;

      const dateValue = String(value).slice(0, 10);
      const date = new Date(`${dateValue}T12:00:00`);

      return Number.isNaN(date.getTime()) ? null : date;
  }
  function render() {
    const labels = { today: "Today", upcoming: "Upcoming", important: "Important", completed: "Completed" };
    const label = activeCategory || labels[activeView];
    elements.breadcrumb.textContent = label;
    elements.listTitle.textContent = label;
    elements.listDate.textContent = activeView === "today" && !activeCategory ? "TODAY" : "ALL TASKS";
    if (activeCategory) {
      elements.title.textContent = activeCategory;
      elements.caption.textContent = `Your ${activeCategory.toLowerCase()} tasks at a glance.`;
    } else if (activeView === "today") {
      elements.title.innerHTML = `Good day, ${escapeHtml(currentUser?.username || "there")} <span aria-hidden="true">👋</span>`;
      elements.caption.textContent = "Here’s what’s on your plate today.";
    } else {
      elements.title.textContent = labels[activeView];
      elements.caption.textContent = { upcoming: "A little look at what’s coming up.", important: "Your high-priority tasks, all in one place.", completed: "Look at everything you’ve accomplished." }[activeView];
    }
    const visible = currentTasks();
    elements.count.textContent = String(visible.length);
    elements.list.replaceChildren();
    if (!visible.length) {
      const empty = document.createElement("div"); empty.className = "empty-state";
      const icon = document.createElement("span"); icon.className = "empty-icon"; icon.textContent = searchTerm ? "⌕" : "✓";
      const heading = document.createElement("strong"); heading.textContent = searchTerm ? "No tasks found" : "Nothing on your list";
      const desc = document.createElement("p"); desc.textContent = searchTerm ? "Try a different search, or clear it to see all your tasks." : "Enjoy the breathing room, or add a task to get started.";
      empty.append(icon, heading, desc);
      if (!searchTerm) { const add = document.createElement("button"); add.className = "empty-add-button"; add.type = "button"; add.textContent = "＋ Add a task"; add.addEventListener("click", openDialog); empty.append(add); }
      elements.list.append(empty);
    } else visible.forEach((task) => elements.list.append(makeTaskElement(task)));
    updateCounts();
  }

  function openDialog() {
    editingTaskId = null; elements.form.reset();
    $("#dialog-eyebrow").textContent = "MAKE IT HAPPEN";
    $("#dialog-title").textContent = "Add a new task";
    $("#task-form-submit").textContent = "＋ Create task";
    elements.date.value = today;
    elements.dialog.showModal(); $("#task-title").focus();
  }
  function openEditDialog(task) {
    editingTaskId = task.id;
    $("#dialog-eyebrow").textContent = "UPDATE YOUR TASK";
    $("#dialog-title").textContent = "Edit task";
    $("#task-form-submit").textContent = "Save changes";
    $("#task-title").value = task.title;
    $("#task-description").value = task.description || "";
    elements.date.value = task.date;
    $("#task-priority").value = task.priority;
    $("#task-category").value = task.category;
    elements.dialog.showModal(); elements.detailsDialog.close(); $("#task-title").focus();
  }
  function closeDialog() { elements.dialog.close(); }

  function showAuth(mode = "login") {
    authMode = mode;
    $("#auth-title").textContent = mode === "login" ? "Welcome back" : "Create your account";
    $("#auth-submit").textContent = mode === "login" ? "Sign in" : "Create account";
    $("#auth-switch-text").textContent = mode === "login" ? "New to Daylight?" : "Already have an account?";
    $("#auth-switch").textContent = mode === "login" ? "Create an account" : "Sign in";
    $("#auth-email-field").hidden = mode === "login";
    $("#auth-email").required = mode === "register";
    $("#auth-password").autocomplete = mode === "login" ? "current-password" : "new-password";
    elements.authError.textContent = "";
    if (!elements.authDialog.open) elements.authDialog.showModal();
  }

  async function refreshUser() {
    try {
      currentUser = await api("/api/auth/me");
      const name = currentUser.username;
      $("#profile-name").textContent = name;
      $("#profile-avatar").textContent = name.charAt(0).toUpperCase();
      $("#account-name").textContent = name;
      $("#account-name-detail").textContent = name;
      $("#account-email").textContent = currentUser.email;
      $("#account-avatar").textContent = name.charAt(0).toUpperCase();
      elements.authDialog.close();
      await loadTasks();
    } catch (error) {
      if (error.message !== "Not logged in" && !error.message.includes("401")) showMessage(error.message);
      showAuth("login");
    }
  }

  // Navigation and controls
  $("#today-date").textContent = new Intl.DateTimeFormat("en", { weekday: "long", month: "long", day: "numeric" }).format(new Date());
  applyTheme(localStorage.getItem(THEME_STORAGE_KEY) === "dark" ? "dark" : "light");
  elements.themeToggle.addEventListener("click", () => applyTheme(document.body.dataset.theme === "dark" ? "light" : "dark", true));
  document.querySelectorAll("[data-view]").forEach((button) => button.addEventListener("click", () => {
    if (!elements.accountPage.hidden) closeAccount();
    activeView = button.dataset.view; activeCategory = "";
    document.querySelectorAll("[data-view]").forEach((item) => item.classList.toggle("active", item === button));
    document.querySelectorAll("[data-category]").forEach((item) => item.classList.remove("active")); render();
  }));
  document.querySelectorAll("[data-category]").forEach((button) => button.addEventListener("click", () => {
    if (!elements.accountPage.hidden) closeAccount();
    activeCategory = activeCategory === button.dataset.category ? "" : button.dataset.category; activeView = "today";
    document.querySelectorAll("[data-view]").forEach((item) => item.classList.toggle("active", item.dataset.view === "today" && !activeCategory));
    document.querySelectorAll("[data-category]").forEach((item) => item.classList.toggle("active", item === button && Boolean(activeCategory))); render();
  }));
  elements.search.addEventListener("input", (event) => { searchTerm = event.target.value; render(); });
  document.querySelectorAll("#open-task-form, #add-task-button, #quick-add").forEach((button) => button.addEventListener("click", openDialog));
  $("#account-link").addEventListener("click", openAccount);
  $("#back-to-tasks").addEventListener("click", closeAccount);
  $("#close-dialog").addEventListener("click", closeDialog);
  $("#cancel-dialog").addEventListener("click", closeDialog);
  const closeDetails = () => elements.detailsDialog.close();
  $("#close-task-details").addEventListener("click", closeDetails);
  $("#close-task-details-done").addEventListener("click", closeDetails);
  $("#edit-task-button").addEventListener("click", () => { const task = tasks.find((item) => item.id === selectedTaskId); if (task) openEditDialog(task); });
  elements.dialog.addEventListener("click", (event) => { if (event.target === elements.dialog) closeDialog(); });
  elements.detailsDialog.addEventListener("click", (event) => { if (event.target === elements.detailsDialog) closeDetails(); });

  elements.form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(elements.form));
    const payload = { title: String(values.title || "").trim(), description: String(values.description || "").trim(), date: values.date, priority: values.priority, category: values.category };
    if (!payload.title || !payload.date) return;
    const submit = $("#task-form-submit"); submit.disabled = true;
    try {
      if (editingTaskId) await api(`/api/tasks/${editingTaskId}`, { method: "PUT", body: JSON.stringify(payload) });
      else await api("/api/tasks/", { method: "POST", body: JSON.stringify(payload) });
      activeView = payload.date > today ? "upcoming" : "today"; activeCategory = ""; searchTerm = ""; elements.search.value = "";
      document.querySelectorAll("[data-view]").forEach((b) => b.classList.toggle("active", b.dataset.view === activeView));
      document.querySelectorAll("[data-category]").forEach((b) => b.classList.remove("active"));
      editingTaskId = null; elements.form.reset(); closeDialog(); await loadTasks();
    } catch (error) { showMessage(error.message); }
    finally { submit.disabled = false; }
  });

  elements.authForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(elements.authForm));
    const payload = authMode === "login"
      ? { username: values.username, password: values.password }
      : { username: values.username, email: values.email, password: values.password };
    const submit = $("#auth-submit"); submit.disabled = true; elements.authError.textContent = "";
    try {
      await api(`/api/auth/${authMode === "login" ? "login" : "register"}`, { method: "POST", body: JSON.stringify(payload) });
      elements.authForm.reset(); await refreshUser();
    } catch (error) { elements.authError.textContent = error.message; }
    finally { submit.disabled = false; }
  });
  $("#auth-switch").addEventListener("click", () => showAuth(authMode === "login" ? "register" : "login"));
  $("#logout-button").addEventListener("click", async () => {
    try { await api("/api/auth/logout", { method: "POST" }); currentUser = null; tasks = []; elements.accountPage.hidden = true; elements.content.hidden = false; showAuth("login"); }
    catch (error) { showMessage(error.message); }
  });

  window.addEventListener("keydown", (event) => {
    const target = event.target;
    const typing = target instanceof HTMLElement && (target.isContentEditable || target.matches("input, textarea, select"));
    if (event.key.toLowerCase() === "n" && !typing && !elements.dialog.open && !elements.authDialog.open) { event.preventDefault(); openDialog(); }
    else if (event.key === "/" && !typing && !elements.dialog.open && !elements.authDialog.open) { event.preventDefault(); elements.search.focus(); }
    else if (event.key === "Escape" && elements.dialog.open) closeDialog();
  });

  function escapeHtml(value) { return String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]); }
  refreshUser();
})();
