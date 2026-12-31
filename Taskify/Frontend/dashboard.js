// --- LOAD USER PROFILE ON STARTUP ---
document.addEventListener('DOMContentLoaded', async () => {
    try {
        // Replace with your actual API endpoint or user ID route
        const response = await fetch(`${API_BASE_URL}/user/profile`, {
    headers: { 'Authorization': `Bearer ${token}` }
}); 
        const data = await response.json();
        
        if (data.success && data.user) {
            const userNameEl = document.getElementById('settingsUserName');
            const userEmailEl = document.getElementById('settingsUserEmail');
            
            if (userNameEl) userNameEl.innerText = data.user.username;
            if (userEmailEl) userEmailEl.innerText = data.user.email;
        }
    } catch (err) {
        console.log("Profile load note: Running offline or waiting for backend route connection.");
    }
});

/* =========================================
   Taskify - DASHBOARD SCRIPT
========================================= */

const API_BASE_URL = "http://localhost:5000/api";
const token = localStorage.getItem("token");

// Auth Guard: Redirect if not logged in
if (!token) {
    window.location.href = "index.html";
}

/* =========================================
   01. GLOBAL STATE
========================================= */
let tasks = [];
let currentFilter = "all";
let editingTaskId = null;

/* =========================================
   02. DOM ELEMENTS
========================================= */
const taskModal = document.getElementById("taskModal");
const taskForm = document.getElementById("taskForm");
const taskTitle = document.getElementById("taskTitle");
const taskDate = document.getElementById("taskDate");
const taskTime = document.getElementById("taskTime");
const taskPriority = document.getElementById("taskPriority");
const taskList = document.getElementById("taskList");
const emptyState = document.getElementById("emptyState");
const upcomingList = document.getElementById("upcomingList");
const searchInput = document.getElementById("searchInput");
const toast = document.getElementById("toast");
const toastMessage = document.getElementById("toastMessage");

/* =========================================
   03. INITIALIZE
========================================= */
document.addEventListener("DOMContentLoaded", async () => {
    loadUserProfile();
    setupDefaultDate();
    updateCurrentDate();
    setupEventListeners();
    await fetchTasks();

    if (typeof initializeCalendar === "function") {
        initializeCalendar();
    }
    if (typeof initializeFocusMode === "function") {
        initializeFocusMode();
    }
});

/* =========================================
   04. LOAD USER PROFILE FROM STORAGE
========================================= */
function loadUserProfile() {
    try {
        const user = JSON.parse(localStorage.getItem("user"));
        if (!user) return;

        const firstName = user.name.split(" ")[0];

        // Update welcome header and profile badges
        const welcomeHeading = document.querySelector(".welcome-section h1");
        if (welcomeHeading) {
            welcomeHeading.innerHTML = `Good day, <span>${escapeHTML(firstName)}</span> 👋`;
        }

        const miniUserStrong = document.querySelector(".mini-user-info strong");
        if (miniUserStrong) miniUserStrong.textContent = user.name;

        const profileTextStrong = document.querySelector(".profile-text strong");
        if (profileTextStrong) profileTextStrong.textContent = user.name;

        const initials = user.name.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2);
        document.querySelectorAll(".avatar").forEach(el => el.textContent = initials);
    } catch (e) {
        console.error("Error setting user profile:", e);
    }
}

/* =========================================
   05. BACKEND API CALLS (CRUD)
========================================= */
async function fetchTasks() {
    try {
        const res = await fetch(`${API_BASE_URL}/tasks`, {
            headers: { "Authorization": `Bearer ${token}` }
        });

        if (res.status === 401 || res.status === 400) {
            localStorage.clear();
            window.location.href = "index.html";
            return;
        }

        tasks = await res.json();
        renderTasks();
        updateStatistics();
        renderUpcomingTasks();
        syncUIModules();
    } catch (error) {
        console.error("Could not load tasks:", error);
        showToast("Error connecting to server", "error");
    }
}

async function handleTaskSubmit(event) {
    event.preventDefault();

    const title = taskTitle.value.trim();
    const date = taskDate.value;
    const time = taskTime.value;
    const priority = taskPriority.value;
    const categoryInput = document.querySelector('input[name="category"]:checked');
    const category = categoryInput ? categoryInput.value : "Work";

    if (!title) {
        showToast("Please enter a task title", "error");
        taskTitle.focus();
        return;
    }

    if (!date) {
        showToast("Please select a due date", "error");
        return;
    }

    const saveBtn = document.getElementById("saveTaskButton");
    saveBtn.disabled = true;

    try {
        if (editingTaskId !== null) {
            // Update Task
            const res = await fetch(`${API_BASE_URL}/tasks/${editingTaskId}`, {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${token}`
                },
                body: JSON.stringify({ title, date, time, category, priority })
            });

            if (!res.ok) throw new Error("Failed to update task");
            showToast("Task updated successfully");
        } else {
            // Create Task
            const res = await fetch(`${API_BASE_URL}/tasks`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${token}`
                },
                body: JSON.stringify({ title, date, time, category, priority })
            });

            if (!res.ok) throw new Error("Failed to create task");
            showToast("Task created successfully");
        }

        closeTaskModal();
        await fetchTasks();
    } catch (error) {
        showToast(error.message, "error");
    } finally {
        saveBtn.disabled = false;
    }
}

async function toggleTask(id) {
    const task = tasks.find(item => item._id === id);
    if (!task) return;

    try {
        const res = await fetch(`${API_BASE_URL}/tasks/${id}`, {
            method: "PUT",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${token}`
            },
            body: JSON.stringify({ completed: !task.completed })
        });

        if (!res.ok) throw new Error("Failed to toggle status");
        await fetchTasks();
        showToast(!task.completed ? "Task completed 🎉" : "Task marked as active");
    } catch (error) {
        showToast(error.message, "error");
    }
}

async function deleteTask(id) {
    const task = tasks.find(item => item._id === id);
    if (!task) return;

    if (!confirm(`Delete "${task.title}"?`)) return;

    try {
        const res = await fetch(`${API_BASE_URL}/tasks/${id}`, {
            method: "DELETE",
            headers: { "Authorization": `Bearer ${token}` }
        });

        if (!res.ok) throw new Error("Failed to delete task");
        await fetchTasks();
        showToast("Task deleted");
    } catch (error) {
        showToast(error.message, "error");
    }
}

function syncUIModules() {
    if (typeof updateAnalytics === "function") updateAnalytics();
    if (typeof renderCalendar === "function") renderCalendar();
    if (typeof renderSelectedDateTasks === "function") renderSelectedDateTasks();
    if (typeof syncFocusWithTasks === "function") syncFocusWithTasks();
}

/* =========================================
   06. MODAL & EVENT LISTENERS
========================================= */
function setupEventListeners() {
    document.getElementById("addTaskButton")?.addEventListener("click", () => openTaskModal());
    document.getElementById("emptyAddButton")?.addEventListener("click", () => openTaskModal());
    document.getElementById("quickAdd")?.addEventListener("click", () => openTaskModal());

    document.getElementById("quickCompleted")?.addEventListener("click", () => {
        setActivePage("completed");
        currentFilter = "completed";
        updateFilterButtons();
        renderTasks();
    });

    document.getElementById("quickImportant")?.addEventListener("click", () => {
        showImportantTasks();
    });

    document.getElementById("closeModal")?.addEventListener("click", closeTaskModal);
    document.getElementById("cancelModal")?.addEventListener("click", closeTaskModal);

    if (taskForm) taskForm.addEventListener("submit", handleTaskSubmit);

    if (taskModal) {
        taskModal.addEventListener("click", (e) => {
            if (e.target === taskModal) closeTaskModal();
        });
    }

    document.querySelectorAll(".filter-button").forEach(button => {
        button.addEventListener("click", () => {
            currentFilter = button.dataset.filter;
            updateFilterButtons();
            renderTasks();
        });
    });

    searchInput?.addEventListener("input", () => renderTasks());

    document.getElementById("viewAllButton")?.addEventListener("click", () => {
        currentFilter = "all";
        updateFilterButtons();
        renderTasks();
        window.scrollTo({ top: 250, behavior: "smooth" });
    });

    document.getElementById("mobileMenu")?.addEventListener("click", toggleSidebar);
    document.getElementById("sidebarOverlay")?.addEventListener("click", closeSidebar);

    document.querySelectorAll(".nav-link[data-page]").forEach(link => {
        link.addEventListener("click", (e) => {
            e.preventDefault();
            handleNavigation(link.dataset.page);
        });
    });

    // Logout
    document.querySelector(".logout")?.addEventListener("click", (e) => {
        e.preventDefault();
        localStorage.clear();
        window.location.href = "index.html";
    });

    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
            closeTaskModal();
            closeSidebar();
        }
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
            e.preventDefault();
            searchInput?.focus();
        }
    });
}

/* =========================================
   07. MODAL HELPERS
========================================= */
function setupDefaultDate() {
    if (!taskDate) return;
    const today = new Date();
    taskDate.value = formatDateInput(today);
}

function updateCurrentDate() {
    const dateElement = document.getElementById("currentDate");
    if (!dateElement) return;
    dateElement.textContent = new Date().toLocaleDateString("en-US", {
        weekday: "long",
        month: "long",
        day: "numeric"
    });
}

function openTaskModal(taskId = null) {
    editingTaskId = taskId;
    if (!taskModal) return;

    if (taskId !== null) {
        const task = tasks.find(item => item._id === taskId);
        if (!task) return;

        document.getElementById("modalTitle").textContent = "Edit task";
        taskTitle.value = task.title;
        taskDate.value = task.date || "";
        taskTime.value = task.time || "";
        taskPriority.value = task.priority || "Medium";

        const categoryInput = document.querySelector(`input[name="category"][value="${task.category}"]`);
        if (categoryInput) categoryInput.checked = true;

        document.getElementById("saveTaskButton").innerHTML = `<i class="fa-solid fa-check"></i> Save Changes`;
    } else {
        document.getElementById("modalTitle").textContent = "Create new task";
        taskForm.reset();
        setupDefaultDate();
        const workCategory = document.querySelector('input[name="category"][value="Work"]');
        if (workCategory) workCategory.checked = true;
        document.getElementById("saveTaskButton").innerHTML = `<i class="fa-solid fa-plus"></i> Create Task`;
    }

    taskModal.classList.add("active");
    setTimeout(() => taskTitle?.focus(), 200);
}

function closeTaskModal() {
    if (!taskModal) return;
    taskModal.classList.remove("active");
    editingTaskId = null;
}

/* =========================================
   08. RENDER TASKS & STATS
========================================= */
function renderTasks() {
    if (!taskList) return;

    const searchTerm = searchInput ? searchInput.value.trim().toLowerCase() : "";
    let filteredTasks = [...tasks];

    if (currentFilter === "active") {
        filteredTasks = filteredTasks.filter(task => !task.completed);
    } else if (currentFilter === "completed") {
        filteredTasks = filteredTasks.filter(task => task.completed);
    }

    if (searchTerm) {
        filteredTasks = filteredTasks.filter(task =>
            task.title.toLowerCase().includes(searchTerm) ||
            task.category.toLowerCase().includes(searchTerm) ||
            task.priority.toLowerCase().includes(searchTerm)
        );
    }

    if (filteredTasks.length === 0) {
        taskList.innerHTML = "";
        emptyState.style.display = "block";
        updateEmptyStateMessage();
        return;
    }

    emptyState.style.display = "none";
    taskList.innerHTML = filteredTasks.map(task => createTaskHTML(task)).join("");
    setupTaskButtons();
}

function createTaskHTML(task) {
    const completedClass = task.completed ? "completed" : "";
    const categoryClass = (task.category || "work").toLowerCase();
    const priorityClass = (task.priority || "medium").toLowerCase();
    const formattedDate = formatTaskDate(task.date);

    let timeText = formattedDate;
    if (task.time) timeText += ` • ${formatTime(task.time)}`;

    return `
        <div class="task-item ${completedClass}" data-task-id="${task._id}">
            <input type="checkbox" class="task-checkbox" data-id="${task._id}" ${task.completed ? "checked" : ""}>
            <div class="task-content">
                <div class="task-name">${escapeHTML(task.title)}</div>
                <div class="task-time">
                    <i class="fa-regular fa-clock"></i>
                    ${timeText}
                </div>
            </div>
            <div class="task-category ${categoryClass}">${escapeHTML(task.category)}</div>
            <div class="task-priority ${priorityClass}" title="${task.priority} Priority"></div>
            <div class="task-actions">
                <button class="task-action edit-task" data-id="${task._id}" title="Edit task">
                    <i class="fa-solid fa-pen"></i>
                </button>
                <button class="task-action delete delete-task" data-id="${task._id}" title="Delete task">
                    <i class="fa-solid fa-trash"></i>
                </button>
            </div>
        </div>
    `;
}

function setupTaskButtons() {
    if (!taskList) return;

    taskList.querySelectorAll(".task-checkbox").forEach(cb => {
        cb.addEventListener("change", () => toggleTask(cb.dataset.id));
    });

    taskList.querySelectorAll(".edit-task").forEach(btn => {
        btn.addEventListener("click", () => openTaskModal(btn.dataset.id));
    });

    taskList.querySelectorAll(".delete-task").forEach(btn => {
        btn.addEventListener("click", () => deleteTask(btn.dataset.id));
    });
}

function updateStatistics() {
    const total = tasks.length;
    const completed = tasks.filter(task => task.completed).length;
    const pending = total - completed;
    const percentage = total === 0 ? 0 : Math.round((completed / total) * 100);

    setText("totalTasks", total);
    setText("completedTasks", completed);
    setText("pendingTasks", pending);
    setText("progressPercent", `${percentage}%`);
    setText("ringPercent", `${percentage}%`);
    setText("progressCompleted", completed);
    setText("progressRemaining", pending);

    const progressBar = document.getElementById("progressBar");
    if (progressBar) progressBar.style.width = `${percentage}%`;

    const progressRing = document.querySelector(".progress-ring");
    if (progressRing) {
        progressRing.style.setProperty("--progress", `${percentage * 3.6}deg`);
    }

    setText("navTaskCount", pending);
}

function renderUpcomingTasks() {
    if (!upcomingList) return;

    const upcoming = tasks
        .filter(task => !task.completed)
        .sort((a, b) => getTaskTimestamp(a) - getTaskTimestamp(b))
        .slice(0, 3);

    if (upcoming.length === 0) {
        upcomingList.innerHTML = `
            <div class="upcoming-item">
                <div class="upcoming-date">ALL CLEAR</div>
                <div class="upcoming-title">No upcoming tasks</div>
                <span class="upcoming-category">You're doing great!</span>
            </div>
        `;
        return;
    }

    upcomingList.innerHTML = upcoming.map(task => `
        <div class="upcoming-item">
            <div class="upcoming-date">${formatTaskDate(task.date)}</div>
            <div class="upcoming-title">${escapeHTML(task.title)}</div>
            <span class="upcoming-category">${escapeHTML(task.category)}</span>
        </div>
    `).join("");
}

function showImportantTasks() {
    const important = tasks.filter(task => task.priority === "High" && !task.completed);
    if (important.length === 0) {
        showToast("No high-priority tasks");
        return;
    }
    taskList.innerHTML = important.map(task => createTaskHTML(task)).join("");
    emptyState.style.display = "none";
    setupTaskButtons();
    showToast(`${important.length} important task${important.length > 1 ? "s" : ""}`);
}

function updateFilterButtons() {
    document.querySelectorAll(".filter-button").forEach(button => {
        button.classList.toggle("active", button.dataset.filter === currentFilter);
    });
}

function updateEmptyStateMessage() {
    const heading = emptyState.querySelector("h3");
    const paragraph = emptyState.querySelector("p");
    if (!heading || !paragraph) return;

    if (searchInput && searchInput.value.trim()) {
        heading.textContent = "No tasks found";
        paragraph.textContent = "Try searching for something else.";
    } else if (currentFilter === "completed") {
        heading.textContent = "No completed tasks";
        paragraph.textContent = "Complete a task and it will appear here.";
    } else if (currentFilter === "active") {
        heading.textContent = "No active tasks";
        paragraph.textContent = "You're all caught up!";
    } else {
        heading.textContent = "Nothing here yet";
        paragraph.textContent = "Add a task and start making progress.";
    }
}

function handleNavigation(page) {
    closeSidebar();
    setActivePage(page);

    switch (page) {
        case "dashboard":
            currentFilter = "all";
            updateFilterButtons();
            renderTasks();
            break;
        case "tasks":
            currentFilter = "active";
            updateFilterButtons();
            renderTasks();
            scrollToTaskPanel();
            break;
        case "focus":
            document.getElementById("focusSection")?.scrollIntoView({ behavior: "smooth" });
            break;
        case "completed":
            currentFilter = "completed";
            updateFilterButtons();
            renderTasks();
            scrollToTaskPanel();
            break;
        case "important":
            showImportantTasks();
            break;
        case "calendar":
            document.getElementById("calendarSection")?.scrollIntoView({ behavior: "smooth" });
            break;
        case "analytics":
            document.getElementById("analyticsSection")?.scrollIntoView({ behavior: "smooth" });
            break;
    }
}

function setActivePage(page) {
    document.querySelectorAll(".nav-link[data-page]").forEach(link => {
        link.classList.toggle("active", link.dataset.page === page);
    });
}

function scrollToTaskPanel() {
    document.querySelector(".task-panel")?.scrollIntoView({ behavior: "smooth", block: "start" });
}

function toggleSidebar() {
    document.getElementById("sidebar")?.classList.toggle("open");
    document.getElementById("sidebarOverlay")?.classList.toggle("active");
}

function closeSidebar() {
    document.getElementById("sidebar")?.classList.remove("open");
    document.getElementById("sidebarOverlay")?.classList.remove("active");
}

let toastTimer;
function showToast(message, type = "success") {
    if (!toast) return;
    clearTimeout(toastTimer);
    toastMessage.textContent = message;

    const icon = toast.querySelector("i");
    if (icon) {
        icon.className = type === "error" ? "fa-solid fa-circle-exclamation" : "fa-solid fa-check";
        icon.style.color = type === "error" ? "#ff667d" : "#42d392";
    }

    toast.classList.add("show");
    toastTimer = setTimeout(() => toast.classList.remove("show"), 2500);
}

function formatTaskDate(dateString) {
    if (!dateString) return "No date";
    const date = new Date(`${dateString}T00:00:00`);
    if (Number.isNaN(date.getTime())) return dateString;

    const today = new Date();
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);

    if (isSameDay(date, today)) return "Today";
    if (isSameDay(date, tomorrow)) return "Tomorrow";
    return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function formatTime(timeString) {
    if (!timeString) return "";
    const parts = timeString.split(":");
    let hour = Number(parts[0]);
    const period = hour >= 12 ? "PM" : "AM";
    hour = hour % 12 || 12;
    return `${hour}:${parts[1]} ${period}`;
}

function getTaskTimestamp(task) {
    const date = task.date || "9999-12-31";
    const time = task.time || "23:59";
    return new Date(`${date}T${time}`).getTime() || Infinity;
}

function isSameDay(d1, d2) {
    return d1.getFullYear() === d2.getFullYear() &&
        d1.getMonth() === d2.getMonth() &&
        d1.getDate() === d2.getDate();
}

function formatDateInput(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
}

function setText(id, val) {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
}

function escapeHTML(str) {
    if (!str) return "";
    return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

/* =========================================
   09. CALENDAR & ANALYTICS MODULE
========================================= */
let calendarDate = new Date();
let selectedCalendarDate = new Date();

function initializeCalendar() {
    renderCalendar();
    renderSelectedDateTasks();
    updateAnalytics();

    document.getElementById("previousMonth")?.addEventListener("click", () => {
        calendarDate.setMonth(calendarDate.getMonth() - 1);
        renderCalendar();
    });

    document.getElementById("nextMonth")?.addEventListener("click", () => {
        calendarDate.setMonth(calendarDate.getMonth() + 1);
        renderCalendar();
    });

    document.getElementById("todayButton")?.addEventListener("click", () => {
        calendarDate = new Date();
        selectedCalendarDate = new Date();
        renderCalendar();
        renderSelectedDateTasks();
    });

    document.getElementById("addDateTask")?.addEventListener("click", () => {
        openTaskModal();
        setTimeout(() => {
            const dateInput = document.getElementById("taskDate");
            if (dateInput) dateInput.value = formatDateInput(selectedCalendarDate);
        }, 100);
    });
}

function renderCalendar() {
    const grid = document.getElementById("calendarGrid");
    const monthTitle = document.getElementById("calendarMonth");
    if (!grid) return;

    const year = calendarDate.getFullYear();
    const month = calendarDate.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    if (monthTitle) {
        monthTitle.textContent = new Date(year, month).toLocaleDateString("en-US", {
            month: "long",
            year: "numeric"
        });
    }

    grid.innerHTML = "";

    for (let i = 0; i < firstDay; i++) {
        const empty = document.createElement("div");
        empty.className = "calendar-day empty";
        grid.appendChild(empty);
    }

    for (let day = 1; day <= daysInMonth; day++) {
        const date = new Date(year, month, day);
        const dateString = formatDateInput(date);
        const dayElement = document.createElement("div");
        dayElement.className = "calendar-day";
        dayElement.textContent = day;

        if (isSameDay(date, new Date())) dayElement.classList.add("today");
        if (isSameDay(date, selectedCalendarDate)) dayElement.classList.add("selected");
        if (tasks.some(task => task.date === dateString)) dayElement.classList.add("has-tasks");

        dayElement.addEventListener("click", () => {
            selectedCalendarDate = new Date(date);
            renderCalendar();
            renderSelectedDateTasks();
        });

        grid.appendChild(dayElement);
    }
}

function renderSelectedDateTasks() {
    const container = document.getElementById("selectedDateTasks");
    const title = document.getElementById("selectedDateTitle");
    if (!container) return;

    if (title) {
        title.textContent = selectedCalendarDate.toLocaleDateString("en-US", {
            weekday: "long",
            month: "long",
            day: "numeric"
        });
    }

    const selectedDate = formatDateInput(selectedCalendarDate);
    const dayTasks = tasks.filter(task => task.date === selectedDate);

    if (dayTasks.length === 0) {
        container.innerHTML = `<div class="date-empty"><i class="fa-regular fa-calendar"></i><p>No tasks planned for this day.</p></div>`;
        return;
    }

    container.innerHTML = dayTasks.map(task => `
        <div class="date-task ${task.completed ? "completed" : ""}">
            <div class="date-task-check"></div>
            <div class="date-task-content">
                <div class="date-task-title">${escapeHTML(task.title)}</div>
                <div class="date-task-time">${task.time ? formatTime(task.time) : "No time set"} • ${escapeHTML(task.category)}</div>
            </div>
        </div>
    `).join("");
}

function updateAnalytics() {
    const total = tasks.length;
    const completed = tasks.filter(task => task.completed).length;
    const pending = total - completed;
    const percentage = total === 0 ? 0 : Math.round((completed / total) * 100);

    setText("analyticsTotal", total);
    setText("analyticsCompleted", completed);
    setText("analyticsPending", pending);
    setText("analyticsCompletion", `${percentage}%`);

    const bar = document.getElementById("analyticsProgressBar");
    if (bar) bar.style.width = `${percentage}%`;

    renderCategoryChart();
    renderPriorityChart();
}

function renderCategoryChart() {
    const container = document.getElementById("categoryChart");
    if (!container) return;

    const categoryCounts = {};
    tasks.forEach(task => {
        const cat = task.category || "Work";
        categoryCounts[cat] = (categoryCounts[cat] || 0) + 1;
    });

    const entries = Object.entries(categoryCounts);
    if (entries.length === 0) {
        container.innerHTML = `<div class="chart-empty">No task data yet.</div>`;
        return;
    }

    const maximum = Math.max(...entries.map(item => item[1]));
    container.innerHTML = entries.map(([category, count]) => {
        const width = maximum === 0 ? 0 : (count / maximum) * 100;
        return `
            <div class="chart-row">
                <span class="chart-label">${escapeHTML(category)}</span>
                <div class="chart-track"><div class="chart-fill" style="width:${width}%"></div></div>
                <span class="chart-number">${count}</span>
            </div>
        `;
    }).join("");
}

function renderPriorityChart() {
    const container = document.getElementById("priorityChart");
    if (!container) return;

    const priorities = ["High", "Medium", "Low"];
    const priorityCounts = {};
    priorities.forEach(p => priorityCounts[p] = tasks.filter(task => task.priority === p).length);

    const maximum = Math.max(...Object.values(priorityCounts), 1);
    container.innerHTML = priorities.map(priority => {
        const count = priorityCounts[priority];
        const width = (count / maximum) * 100;
        return `
            <div class="chart-row">
                <span class="chart-label">${priority}</span>
                <div class="chart-track"><div class="chart-fill" style="width:${width}%"></div></div>
                <span class="chart-number">${count}</span>
            </div>
        `;
    }).join("");
}

/* =========================================
   10. FOCUS MODE MODULE
========================================= */
const FOCUS_STORAGE_KEY = "smartTodoFocusStats";
const FOCUS_SETTINGS = { focus: 25 * 60, short: 5 * 60, long: 15 * 60 };

let focusMode = "focus";
let focusTimeLeft = FOCUS_SETTINGS.focus;
let focusTimer = null;
let focusRunning = false;
let focusSessionNumber = 1;

let focusStats = JSON.parse(localStorage.getItem(FOCUS_STORAGE_KEY)) || {
    sessions: 0,
    minutes: 0,
    todayMinutes: 0,
    lastDate: new Date().toISOString().split("T")[0]
};

function initializeFocusMode() {
    if (!document.getElementById("timerDisplay")) return;
    updateTimerDisplay();
    updateTimerButton();
    updateFocusStats();
    populateFocusTasks();

    document.getElementById("timerStart")?.addEventListener("click", toggleFocusTimer);
    document.getElementById("timerReset")?.addEventListener("click", resetFocusTimer);

    document.querySelectorAll(".focus-mode").forEach(button => {
        button.addEventListener("click", () => changeFocusMode(button.dataset.mode));
    });
}

function toggleFocusTimer() {
    focusRunning ? pauseFocusTimer() : startFocusTimer();
}

function startFocusTimer() {
    if (focusTimer !== null) return;
    focusRunning = true;
    document.querySelector(".focus-timer-card")?.classList.add("running");
    updateTimerButton();

    focusTimer = setInterval(() => {
        focusTimeLeft--;
        updateTimerDisplay();
        if (focusTimeLeft <= 0) completeFocusSession();
    }, 1000);
}

function pauseFocusTimer() {
    if (focusTimer !== null) {
        clearInterval(focusTimer);
        focusTimer = null;
    }
    focusRunning = false;
    document.querySelector(".focus-timer-card")?.classList.remove("running");
    updateTimerButton();
}

function resetFocusTimer() {
    pauseFocusTimer();
    focusTimeLeft = FOCUS_SETTINGS[focusMode];
    updateTimerDisplay();
}

function changeFocusMode(mode) {
    if (!FOCUS_SETTINGS[mode]) return;
    pauseFocusTimer();
    focusMode = mode;
    focusTimeLeft = FOCUS_SETTINGS[mode];

    document.querySelectorAll(".focus-mode").forEach(btn => {
        btn.classList.toggle("active", btn.dataset.mode === mode);
    });

    const status = document.getElementById("timerStatus");
    if (status) {
        status.textContent = mode === "focus" ? "READY TO FOCUS" : (mode === "short" ? "SHORT BREAK" : "LONG BREAK");
    }

    updateTimerDisplay();
    updateTimerButton();
}

function updateTimerDisplay() {
    const display = document.getElementById("timerDisplay");
    if (!display) return;
    const minutes = Math.floor(focusTimeLeft / 60);
    const seconds = focusTimeLeft % 60;
    display.textContent = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function updateTimerButton() {
    const button = document.getElementById("timerStart");
    if (!button) return;
    button.innerHTML = focusRunning ? `<i class="fa-solid fa-pause"></i> Pause` : `<i class="fa-solid fa-play"></i> Start Focus`;
}

function completeFocusSession() {
    pauseFocusTimer();
    if (focusMode === "focus") {
        focusStats.sessions++;
        focusStats.minutes += 25;
        focusStats.todayMinutes += 25;
        focusSessionNumber++;
        localStorage.setItem(FOCUS_STORAGE_KEY, JSON.stringify(focusStats));
        updateFocusStats();
        showToast("Focus session complete! Take a break.");
        changeFocusMode("short");
    } else {
        showToast("Break complete! Ready to focus?");
        changeFocusMode("focus");
    }
}

function populateFocusTasks() {
    const select = document.getElementById("focusTaskSelect");
    if (!select) return;
    select.innerHTML = `<option value="">No specific task</option>`;
    tasks.filter(t => !t.completed).forEach(task => {
        const option = document.createElement("option");
        option.value = task._id;
        option.textContent = task.title;
        select.appendChild(option);
    });
}

function updateFocusStats() {
    setText("focusSessions", focusStats.sessions);
    setText("focusMinutes", focusStats.minutes);
    setText("productivityScore", calculateProductivityScore());

    const percentage = Math.min(100, Math.round((focusStats.todayMinutes / 120) * 100));
    const fill = document.getElementById("focusGoalFill");
    if (fill) fill.style.width = `${percentage}%`;
    setText("focusGoalPercent", `${percentage}%`);
}

function calculateProductivityScore() {
    if (tasks.length === 0) return 0;
    const completedTasks = tasks.filter(t => t.completed).length;
    return Math.min(100, Math.round((completedTasks / tasks.length) * 70 + (focusStats.todayMinutes / 120) * 30));
}

function syncFocusWithTasks() {
    populateFocusTasks();
    updateFocusStats();
}


/* =========================================
   SLIDING SETTINGS & EXPORT LOGIC
========================================= */
document.addEventListener("DOMContentLoaded", () => {
    const settingsPanel = document.getElementById("settingsPanel");
    const settingsOverlay = document.getElementById("settingsOverlay");

    // Helper Functions for Animation
    function openSettings() {
        const userData = JSON.parse(localStorage.getItem("user"));
        if (userData) {
            document.getElementById("settingsUserName").textContent = userData.name;
            document.getElementById("settingsUserEmail").textContent = userData.email;
        }
        
        settingsOverlay.style.display = "block"; // Show dark background
        setTimeout(() => { settingsPanel.style.left = "0"; }, 10); // Slide in
    }

    function closeSettings() {
        settingsPanel.style.left = "-400px"; // Slide out
        setTimeout(() => { settingsOverlay.style.display = "none"; }, 300); // Hide background after slide
    }

    // 1. Open Menu (Clicking Settings in Sidebar)
    document.querySelectorAll("a").forEach(link => {
        if (link.textContent.toLowerCase().includes("settings")) {
            link.addEventListener("click", (e) => {
                e.preventDefault();
                openSettings();
            });
        }
    });

    // 2. Close Menu (Clicking X or the dark overlay)
    document.getElementById("closeSettingsBtn")?.addEventListener("click", closeSettings);
    settingsOverlay?.addEventListener("click", closeSettings);

    // 3. Save Timers
    document.getElementById("saveTimerBtn")?.addEventListener("click", () => {
        const focus = parseInt(document.getElementById("setFocusTime").value) || 25;
        const short = parseInt(document.getElementById("setShortBreak").value) || 5;
        
        FOCUS_SETTINGS.focus = focus * 60;
        FOCUS_SETTINGS.short = short * 60;
        
        if (!focusRunning) {
            if (focusMode === "focus") focusTimeLeft = FOCUS_SETTINGS.focus;
            if (focusMode === "short") focusTimeLeft = FOCUS_SETTINGS.short;
            updateTimerDisplay();
        }
        alert("Timers successfully updated!");
    });

    // 4. Logout
    document.getElementById("settingsLogoutBtn")?.addEventListener("click", () => {
        if (confirm("Are you sure you want to log out of Taskify?")) {
            localStorage.clear();
            window.location.href = "index.html";
        }
    });

    // 5. PRO FEATURE: Export Data
    document.getElementById("exportDataBtn")?.addEventListener("click", () => {
        // Package the user's data
        const exportData = {
            account: JSON.parse(localStorage.getItem("user")),
            statistics: focusStats,
            allTasks: tasks 
        };
        
        // Create a downloadable JSON file instantly
        const dataString = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(exportData, null, 2));
        const downloadLink = document.createElement('a');
        downloadLink.setAttribute("href", dataString);
        downloadLink.setAttribute("download", "Taskify_Backup.json");
        
        document.body.appendChild(downloadLink);
        downloadLink.click();
        downloadLink.remove();
    });
});
// ==========================================
// SETTINGS FUNCTIONALITY
// ==========================================

// --- 2. THEME PREFERENCE TOGGLE ---
const themeToggleBtn = document.getElementById('themeToggleBtn');
if (themeToggleBtn) {
    themeToggleBtn.addEventListener('click', () => {
        document.body.classList.toggle('light-mode');
        themeToggleBtn.innerText = document.body.classList.contains('light-mode') ? "Dark Mode" : "Toggle";
    });
}

// --- 3. PROFILE SETTINGS HOOK ---
const saveProfileBtn = document.getElementById('saveProfileBtn');
if (saveProfileBtn) {
    saveProfileBtn.addEventListener('click', () => {
        const newName = document.getElementById('updateName').value;
        const newEmail = document.getElementById('updateEmail').value;
        
        if (newName) {
            document.getElementById('settingsUserName').innerText = newName;
        }
        if (newEmail) {
            document.getElementById('settingsUserEmail').innerText = newEmail;
        }
        
        alert("Profile updated locally! Ready to link with your MongoDB backend route.");
    });
}

