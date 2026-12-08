(() => {
  "use strict";

  const STORAGE_KEY = "daylight-task-manager-v1";
  const THEME_STORAGE_KEY = "daylight-theme";
  const categories = ["Work", "Personal", "Wellness"];

  function dateString(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  function offsetDate(days) {
    const date = new Date();
    date.setDate(date.getDate() + days);
    return dateString(date);
  }

  const today = dateString(new Date());
  const starterTasks = [
    { id: "starter-1", title: "Review project proposal", date: today, priority: "High", category: "Work", completed: false },
    { id: "starter-2", title: "Plan the week ahead", date: today, priority: "Medium", category: "Personal", completed: false },
    { id: "starter-3", title: "Go for a morning walk", date: today, priority: "Low", category: "Wellness", completed: true },
    { id: "starter-4", title: "Send notes to the team", date: offsetDate(1), priority: "Medium", category: "Work", completed: false },
    { id: "starter-5", title: "Pick up a few groceries", date: offsetDate(2), priority: "Low", category: "Personal", completed: false },
  ];

  const elements = {
    list: document.querySelector("#task-list"),
    dialog: document.querySelector("#task-dialog"),
    detailsDialog: document.querySelector("#task-details-dialog"),
    form: document.querySelector("#task-form"),
    content: document.querySelector(".content"),
    accountPage: document.querySelector("#account-page"),
    accountTheme: document.querySelector("#account-theme"),
    accountTaskCount: document.querySelector("#account-task-count"),
    title: document.querySelector("#page-title"),
    caption: document.querySelector("#page-caption"),
    breadcrumb: document.querySelector("#breadcrumb-view"),
    listTitle: document.querySelector("#list-title"),
    listDate: document.querySelector("#list-date"),
    count: document.querySelector("#visible-count"),
    search: document.querySelector("#task-search"),
    date: document.querySelector("#task-date"),
    progressCaption: document.querySelector("#progress-caption"),
    progressPercent: document.querySelector("#progress-percent"),
    progressFill: document.querySelector("#progress-fill"),
    progressTrack: document.querySelector(".progress-track"),
    progressMessage: document.querySelector("#progress-message"),
    themeToggle: document.querySelector("#theme-toggle"),
  };

  let tasks = loadTasks();
  let activeView = "today";
  let activeCategory = "";
  let searchTerm = "";
  let editingTaskId = null;
  let selectedTaskId = null;
  let themeTransitionTimeout;

  function applyTheme(theme, persist = false) {
    const isDark = theme === "dark";
    if (persist) {
      window.clearTimeout(themeTransitionTimeout);
      document.body.classList.add("theme-transition");
    }
    document.body.dataset.theme = isDark ? "dark" : "light";
    document.documentElement.dataset.theme = isDark ? "dark" : "light";
    document.documentElement.style.colorScheme = isDark ? "dark" : "light";
    elements.themeToggle.setAttribute("aria-pressed", String(isDark));
    elements.themeToggle.setAttribute(
      "aria-label",
      `Switch to ${isDark ? "light" : "dark"} mode`,
    );
    elements.themeToggle.title = `Switch to ${isDark ? "light" : "dark"} mode`;
    elements.themeToggle.firstElementChild.textContent = isDark ? "☀" : "☾";
    elements.accountTheme.textContent = isDark ? "Night mode" : "Daylight mode";
    document.querySelector('meta[name="theme-color"]').content = isDark
      ? "#17161d"
      : "#f8f7f4";

    if (persist) {
      try {
        localStorage.setItem(THEME_STORAGE_KEY, isDark ? "dark" : "light");
      } catch (error) {
        console.error("Could not save theme preference.", error);
      }
      themeTransitionTimeout = window.setTimeout(() => {
        document.body.classList.remove("theme-transition");
      }, 110);
    }
  }

  function loadTheme() {
    try {
      return localStorage.getItem(THEME_STORAGE_KEY) === "dark" ? "dark" : "light";
    } catch (error) {
      console.error("Could not load theme preference.", error);
      return "light";
    }
  }

  applyTheme(loadTheme());
  elements.themeToggle.addEventListener("click", () => {
    applyTheme(document.body.dataset.theme === "dark" ? "light" : "dark", true);
  });

  function loadTasks() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (!saved) return starterTasks;
      const parsed = JSON.parse(saved);
      if (
        !Array.isArray(parsed) ||
        !parsed.every(
          (task) =>
            task &&
            typeof task.id === "string" &&
            typeof task.title === "string" &&
            typeof task.date === "string" &&
            ["Low", "Medium", "High"].includes(task.priority) &&
            categories.includes(task.category) &&
            typeof task.completed === "boolean",
        )
      ) {
        return starterTasks;
      }
      return parsed;
    } catch (error) {
      console.error("Could not load saved tasks.", error);
      return starterTasks;
    }
  }

  function saveTasks() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    } catch (error) {
      console.error("Could not save tasks.", error);
    }
  }

  function prettyDate(value) {
    if (value === today) return "Today";
    if (value === offsetDate(1)) return "Tomorrow";
    return new Intl.DateTimeFormat("en", {
      month: "short",
      day: "numeric",
    }).format(new Date(`${value}T12:00:00`));
  }

  function currentTasks() {
    return tasks
      .filter((task) => {
        if (activeCategory && task.category !== activeCategory) return false;
        if (activeView === "today" && (task.completed || task.date > today)) return false;
        if (activeView === "upcoming" && (task.completed || task.date <= today)) return false;
        if (activeView === "important" && (task.completed || task.priority !== "High")) return false;
        if (activeView === "completed" && !task.completed) return false;
        const query = searchTerm.trim().toLowerCase();
        if (query && !`${task.title} ${task.category} ${task.priority}`.toLowerCase().includes(query)) return false;
        return true;
      })
      .sort((a, b) => Number(a.completed) - Number(b.completed) || a.date.localeCompare(b.date));
  }

  function updateCounts() {
    const counts = {
      today: tasks.filter((task) => !task.completed && task.date <= today).length,
      upcoming: tasks.filter((task) => !task.completed && task.date > today).length,
      important: tasks.filter((task) => !task.completed && task.priority === "High").length,
      completed: tasks.filter((task) => task.completed).length,
    };

    document.querySelectorAll("[data-count]").forEach((counter) => {
      counter.textContent = String(counts[counter.dataset.count]);
    });

    document.querySelectorAll("[data-category-count]").forEach((counter) => {
      counter.textContent = String(
        tasks.filter(
          (task) => task.category === counter.dataset.categoryCount && !task.completed,
        ).length,
      );
    });

    const dueToday = tasks.filter((task) => task.date <= today);
    const completedToday = dueToday.filter((task) => task.completed).length;
    const percent = dueToday.length
      ? Math.round((completedToday / dueToday.length) * 100)
      : 0;
    elements.progressCaption.textContent = `${completedToday} of ${dueToday.length} tasks completed today`;
    elements.progressPercent.textContent = `${percent}%`;
    elements.progressFill.style.width = `${percent}%`;
    elements.progressTrack.setAttribute("aria-valuenow", String(percent));
    elements.progressMessage.textContent =
      dueToday.length && completedToday === dueToday.length
        ? "You’ve done everything for today!"
        : "You’re doing great, Jamie!";
    elements.accountTaskCount.textContent = String(tasks.length);
  }

  function openAccount() {
    elements.content.hidden = true;
    elements.accountPage.hidden = false;
    elements.breadcrumb.textContent = "Account";
    document.querySelector("#account-link").setAttribute("aria-current", "page");
    elements.accountTaskCount.textContent = String(tasks.length);
  }

  function closeAccount() {
    elements.accountPage.hidden = true;
    elements.content.hidden = false;
    document.querySelector("#account-link").removeAttribute("aria-current");
    render();
  }

  function makeTaskElement(task) {
    const row = document.createElement("article");
    row.className = `task-row${task.completed ? " completed" : ""}`;

    const check = document.createElement("button");
    check.className = `task-check${task.completed ? " checked" : ""}`;
    check.type = "button";
    check.setAttribute(
      "aria-label",
      `${task.completed ? "Mark incomplete" : "Complete"} ${task.title}`,
    );
    check.setAttribute("aria-pressed", String(task.completed));
    if (task.completed) check.textContent = "✓";
    check.addEventListener("click", () => {
      tasks = tasks.map((item) =>
        item.id === task.id ? { ...item, completed: !item.completed } : item,
      );
      saveTasks();
      render();
    });

    const main = document.createElement("div");
    main.className = "task-main";
    const title = document.createElement("span");
    title.className = "task-name";
    title.textContent = task.title;
    main.append(title);
    if (task.description) {
      const description = document.createElement("span");
      description.className = "task-description";
      description.textContent = task.description;
      main.append(description);
    }
    const mobileMeta = document.createElement("span");
    mobileMeta.className = "task-mobile-meta";
    mobileMeta.textContent = `${task.category} · ${prettyDate(task.date)}`;
    main.append(mobileMeta);

    const category = document.createElement("span");
    category.className = `category-tag ${task.category.toLowerCase()}`;
    category.textContent = task.category;

    const dueDate = document.createElement("span");
    dueDate.className = "task-due";
    dueDate.innerHTML = '<span class="due-dot" aria-hidden="true"></span>';
    dueDate.append(document.createTextNode(prettyDate(task.date)));

    const priority = document.createElement("span");
    priority.className = `priority-tag ${task.priority.toLowerCase()}`;
    priority.innerHTML = '<span aria-hidden="true"></span>';
    priority.append(document.createTextNode(task.priority));

    const viewDetails = document.createElement("button");
    viewDetails.className = "view-task-button";
    viewDetails.type = "button";
    viewDetails.setAttribute("aria-label", `View details for ${task.title}`);
    viewDetails.title = "View task details";
    viewDetails.innerHTML =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
    viewDetails.addEventListener("click", () => openTaskDetails(task));

    row.append(check, main, category, dueDate, priority, viewDetails);
    return row;
  }

  function openTaskDetails(task) {
    selectedTaskId = task.id;
    document.querySelector("#task-details-title").textContent = task.title;
    document.querySelector("#task-details-description").textContent =
      task.description || "No description provided.";
    document.querySelector("#task-details-date").textContent = new Intl.DateTimeFormat(
      "en",
      { weekday: "long", year: "numeric", month: "long", day: "numeric" },
    ).format(new Date(`${task.date}T12:00:00`));
    document.querySelector("#task-details-priority").textContent = task.priority;
    document.querySelector("#task-details-category").textContent = task.category;
    document.querySelector("#task-details-status").textContent = task.completed
      ? "Completed"
      : "In progress";
    elements.detailsDialog.showModal();
  }

  function render() {
    const activeName = activeCategory || activeView;
    const viewLabels = {
      today: "Today",
      upcoming: "Upcoming",
      important: "Important",
      completed: "Completed",
    };
    const label = activeCategory || viewLabels[activeView];
    elements.breadcrumb.textContent = label;
    elements.listTitle.textContent = label;
    elements.listDate.textContent = activeView === "today" && !activeCategory ? "TODAY" : "ALL TASKS";

    if (activeCategory) {
      elements.title.textContent = activeCategory;
      elements.caption.textContent = `Your ${activeCategory.toLowerCase()} tasks at a glance.`;
    } else if (activeView === "today") {
      elements.title.innerHTML = 'Good morning, Jamie <span aria-hidden="true">👋</span>';
      elements.caption.textContent = "Here’s what’s on your plate today.";
    } else {
      elements.title.textContent = viewLabels[activeView];
      elements.caption.textContent = {
        upcoming: "A little look at what’s coming up.",
        important: "Your high-priority tasks, all in one place.",
        completed: "Look at everything you’ve accomplished.",
      }[activeView];
    }

    const visible = currentTasks();
    elements.count.textContent = String(visible.length);
    elements.list.replaceChildren();

    if (!visible.length) {
      const empty = document.createElement("div");
      empty.className = "empty-state";
      const icon = document.createElement("span");
      icon.className = "empty-icon";
      icon.textContent = searchTerm ? "⌕" : "✓";
      const title = document.createElement("strong");
      title.textContent = searchTerm ? "No tasks found" : "Nothing on your list";
      const description = document.createElement("p");
      description.textContent = searchTerm
        ? "Try a different search, or clear it to see all your tasks."
        : "Enjoy the breathing room, or add a task to get started.";
      empty.append(icon, title, description);
      if (!searchTerm) {
        const addButton = document.createElement("button");
        addButton.className = "empty-add-button";
        addButton.type = "button";
        addButton.textContent = "＋ Add a task";
        addButton.addEventListener("click", openDialog);
        empty.append(addButton);
      }
      elements.list.append(empty);
    } else {
      visible.forEach((task) => elements.list.append(makeTaskElement(task)));
    }

    updateCounts();
  }

  function openDialog() {
    editingTaskId = null;
    elements.form.reset();
    document.querySelector("#dialog-eyebrow").textContent = "MAKE IT HAPPEN";
    document.querySelector("#dialog-title").textContent = "Add a new task";
    document.querySelector("#task-form-submit").textContent = "＋ Create task";
    elements.date.value = today;
    elements.dialog.showModal();
    document.querySelector("#task-title").focus();
  }

  function openEditDialog(task) {
    editingTaskId = task.id;
    document.querySelector("#dialog-eyebrow").textContent = "UPDATE YOUR TASK";
    document.querySelector("#dialog-title").textContent = "Edit task";
    document.querySelector("#task-form-submit").textContent = "Save changes";
    document.querySelector("#task-title").value = task.title;
    document.querySelector("#task-description").value = task.description || "";
    elements.date.value = task.date;
    document.querySelector("#task-priority").value = task.priority;
    document.querySelector("#task-category").value = task.category;
    elements.dialog.showModal();
    elements.detailsDialog.close();
    document.querySelector("#task-title").focus();
  }

  function closeDialog() {
    elements.dialog.close();
  }

  document.querySelector("#today-date").textContent = new Intl.DateTimeFormat("en", {
    weekday: "long",
    month: "long",
    day: "numeric",
  }).format(new Date());

  document.querySelectorAll("[data-view]").forEach((button) => {
    button.addEventListener("click", () => {
      if (!elements.accountPage.hidden) closeAccount();
      activeView = button.dataset.view;
      activeCategory = "";
      document.querySelectorAll("[data-view]").forEach((item) =>
        item.classList.toggle("active", item === button),
      );
      document.querySelectorAll("[data-category]").forEach((item) =>
        item.classList.remove("active"),
      );
      render();
    });
  });

  document.querySelectorAll("[data-category]").forEach((button) => {
    button.addEventListener("click", () => {
      if (!elements.accountPage.hidden) closeAccount();
      activeCategory =
        activeCategory === button.dataset.category ? "" : button.dataset.category;
      activeView = "today";
      document.querySelectorAll("[data-view]").forEach((item) =>
        item.classList.toggle("active", item.dataset.view === "today" && !activeCategory),
      );
      document.querySelectorAll("[data-category]").forEach((item) =>
        item.classList.toggle("active", item === button && Boolean(activeCategory)),
      );
      render();
    });
  });

  elements.search.addEventListener("input", (event) => {
    searchTerm = event.target.value;
    render();
  });

  document.querySelectorAll("#open-task-form, #add-task-button, #quick-add").forEach((button) =>
    button.addEventListener("click", openDialog),
  );
  document.querySelector("#account-link").addEventListener("click", openAccount);
  document.querySelector("#back-to-tasks").addEventListener("click", closeAccount);
  document.querySelector("#close-dialog").addEventListener("click", closeDialog);
  document.querySelector("#cancel-dialog").addEventListener("click", closeDialog);
  const closeTaskDetails = () => elements.detailsDialog.close();
  document.querySelector("#close-task-details").addEventListener("click", closeTaskDetails);
  document.querySelector("#close-task-details-done").addEventListener("click", closeTaskDetails);
  document.querySelector("#edit-task-button").addEventListener("click", () => {
    const task = tasks.find((item) => item.id === selectedTaskId);
    if (task) openEditDialog(task);
  });

  elements.dialog.addEventListener("click", (event) => {
    if (event.target === elements.dialog) closeDialog();
  });
  elements.detailsDialog.addEventListener("click", (event) => {
    if (event.target === elements.detailsDialog) closeTaskDetails();
  });

  elements.form.addEventListener("submit", (event) => {
    event.preventDefault();
    const formData = new FormData(elements.form);
    const title = String(formData.get("title")).trim();
    const description = String(formData.get("description") || "").trim();
    const dueDate = String(formData.get("date"));
    if (!title || !dueDate) return;

    const editedTask = editingTaskId
      ? tasks.find((task) => task.id === editingTaskId)
      : null;
    const updatedTask = {
      title,
      description,
      date: dueDate,
      priority: String(formData.get("priority")),
      category: String(formData.get("category")),
    };

    if (editedTask) {
      tasks = tasks.map((task) =>
        task.id === editingTaskId ? { ...task, ...updatedTask } : task,
      );
    } else {
      tasks.unshift({
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        ...updatedTask,
        completed: false,
      });
    }

    saveTasks();
    activeView = editedTask && editedTask.completed
      ? "completed"
      : dueDate > today
        ? "upcoming"
        : "today";
    editingTaskId = null;
    activeCategory = "";
    searchTerm = "";
    elements.search.value = "";
    document.querySelectorAll("[data-view]").forEach((button) =>
      button.classList.toggle("active", button.dataset.view === activeView),
    );
    document.querySelectorAll("[data-category]").forEach((button) =>
      button.classList.remove("active"),
    );
    elements.form.reset();
    closeDialog();
    render();
  });

  window.addEventListener("keydown", (event) => {
    const target = event.target;
    const isTyping =
      target instanceof HTMLElement &&
      (target.isContentEditable || target.matches("input, textarea, select"));

    if (event.key.toLowerCase() === "n" && !isTyping && !elements.dialog.open) {
      event.preventDefault();
      openDialog();
    } else if (event.key === "/" && !isTyping && !elements.dialog.open) {
      event.preventDefault();
      elements.search.focus();
    } else if (event.key === "Escape" && elements.dialog.open) {
      closeDialog();
    }
  });

  render();
})();