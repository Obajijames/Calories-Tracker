/* ============================================
   CalTrack — Smart Calorie Tracker
   Pure JavaScript with localStorage persistence
   ============================================ */

(function () {
  'use strict';

  // -------- Constants --------
  const STORAGE_KEYS = {
    ENTRIES: 'caltrack_entries',
    SETTINGS: 'caltrack_settings',
  };

  const DEFAULT_SETTINGS = {
    calorieGoal: 2000,
    proteinGoal: 150,
    carbsGoal: 250,
    fatGoal: 65,
  };

  const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const MONTH_NAMES = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];

  // -------- State --------
  let settings = loadSettings();
  let entries = loadEntries();
  let editingEntryId = null;

  // -------- DOM Cache --------
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  const dom = {
    headerDate: $('#header-date'),
    totalConsumed: $('#total-consumed'),
    totalRemaining: $('#total-remaining'),
    totalBurned: $('#total-burned'),
    progressFill: $('#progress-fill'),
    progressPercent: $('#progress-percent'),
    proteinCurrent: $('#protein-current'),
    proteinGoal: $('#protein-goal'),
    proteinFill: $('#protein-fill'),
    carbsCurrent: $('#carbs-current'),
    carbsGoal: $('#carbs-goal'),
    carbsFill: $('#carbs-fill'),
    fatCurrent: $('#fat-current'),
    fatGoal: $('#fat-goal'),
    fatFill: $('#fat-fill'),
    weeklyChart: $('#weekly-chart'),
    // Meal category items
    breakfastItems: $('#breakfast-items'),
    lunchItems: $('#lunch-items'),
    dinnerItems: $('#dinner-items'),
    snacksItems: $('#snacks-items'),
    exerciseItems: $('#exercise-items'),
    breakfastKcal: $('#breakfast-kcal'),
    lunchKcal: $('#lunch-kcal'),
    dinnerKcal: $('#dinner-kcal'),
    snacksKcal: $('#snacks-kcal'),
    exerciseKcal: $('#exercise-kcal'),
    // Modal elements
    modalOverlay: $('#modal-overlay'),
    modalTitle: $('#modal-title'),
    mealForm: $('#meal-form'),
    entryName: $('#entry-name'),
    entryCalories: $('#entry-calories'),
    entryCategory: $('#entry-category'),
    entryProtein: $('#entry-protein'),
    entryCarbs: $('#entry-carbs'),
    entryFat: $('#entry-fat'),
    entryServing: $('#entry-serving'),
    btnAddMeal: $('#btn-add-meal'),
    btnCancel: $('#btn-cancel'),
    modalClose: $('#modal-close'),
    btnSave: $('#btn-save'),
    // Settings
    settingsOverlay: $('#settings-overlay'),
    settingsForm: $('#settings-form'),
    btnSettings: $('#btn-settings'),
    settingsClose: $('#settings-close'),
    settingCalorieGoal: $('#setting-calorie-goal'),
    settingProteinGoal: $('#setting-protein-goal'),
    settingCarbsGoal: $('#setting-carbs-goal'),
    settingFatGoal: $('#setting-fat-goal'),
    btnClearData: $('#btn-clear-data'),
    // History
    historyOverlay: $('#history-overlay'),
    historyClose: $('#history-close'),
    historyContent: $('#history-content'),
    btnHistory: $('#btn-history'),
    // Toast
    toastContainer: $('#toast-container'),
  };

  // -------- Helpers --------
  function getTodayKey() {
    return new Date().toISOString().split('T')[0];
  }

  function getDateKey(date) {
    return date.toISOString().split('T')[0];
  }

  function formatDate(dateStr) {
    const d = new Date(dateStr + 'T00:00:00');
    return `${MONTH_NAMES[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
  }

  function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2, 5);
  }

  // -------- Storage --------
  function loadSettings() {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.SETTINGS);
      return data ? { ...DEFAULT_SETTINGS, ...JSON.parse(data) } : { ...DEFAULT_SETTINGS };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  function saveSettings() {
    localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
  }

  function loadEntries() {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.ENTRIES);
      return data ? JSON.parse(data) : {};
    } catch {
      return {};
    }
  }

  function saveEntries() {
    localStorage.setItem(STORAGE_KEYS.ENTRIES, JSON.stringify(entries));
  }

  function getTodayEntries() {
    const key = getTodayKey();
    return entries[key] || [];
  }

  // -------- Toast Notifications --------
  function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    const icons = {
      success: '✓',
      error: '✗',
      info: 'ℹ',
    };
    toast.innerHTML = `<span>${icons[type] || 'ℹ'}</span><span>${message}</span>`;
    dom.toastContainer.appendChild(toast);

    setTimeout(() => {
      toast.classList.add('toast-exit');
      toast.addEventListener('animationend', () => toast.remove());
    }, 2800);
  }

  // -------- Animated Number Counter --------
  function animateNumber(el, target) {
    const current = parseInt(el.textContent) || 0;
    if (current === target) return;

    const diff = target - current;
    const duration = 400;
    const startTime = performance.now();

    function update(now) {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      // ease-out cubic
      const eased = 1 - Math.pow(1 - progress, 3);
      const value = Math.round(current + diff * eased);
      el.textContent = value.toLocaleString();
      if (progress < 1) {
        requestAnimationFrame(update);
      }
    }
    requestAnimationFrame(update);
  }

  // -------- Update UI --------
  function updateHeader() {
    const now = new Date();
    const dayName = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][now.getDay()];
    dom.headerDate.textContent = `${dayName}, ${MONTH_NAMES[now.getMonth()]} ${now.getDate()}`;
  }

  function updateSummary() {
    const todayEntries = getTodayEntries();

    let consumed = 0;
    let burned = 0;
    let protein = 0;
    let carbs = 0;
    let fat = 0;

    todayEntries.forEach((entry) => {
      const multiplier = entry.servings || 1;
      if (entry.category === 'exercise') {
        burned += (entry.calories || 0) * multiplier;
      } else {
        consumed += (entry.calories || 0) * multiplier;
      }
      protein += (entry.protein || 0) * multiplier;
      carbs += (entry.carbs || 0) * multiplier;
      fat += (entry.fat || 0) * multiplier;
    });

    const netCalories = consumed - burned;
    const remaining = Math.max(0, settings.calorieGoal - netCalories);
    const percentRaw = settings.calorieGoal > 0 ? (netCalories / settings.calorieGoal) * 100 : 0;
    const percent = Math.round(percentRaw);
    const isOver = netCalories > settings.calorieGoal;

    // Animate numbers
    animateNumber(dom.totalConsumed, consumed);
    animateNumber(dom.totalRemaining, remaining);
    animateNumber(dom.totalBurned, burned);

    // Progress ring
    const circumference = 2 * Math.PI * 85; // ~534.07
    const fillPercent = Math.min(percentRaw, 100);
    const offset = circumference - (fillPercent / 100) * circumference;
    dom.progressFill.style.strokeDashoffset = offset;

    if (isOver) {
      dom.progressFill.classList.add('over-limit');
      dom.progressPercent.classList.add('over-limit');
    } else {
      dom.progressFill.classList.remove('over-limit');
      dom.progressPercent.classList.remove('over-limit');
    }

    dom.progressPercent.textContent = `${percent}%`;

    // Macro bars
    const proteinRounded = Math.round(protein);
    const carbsRounded = Math.round(carbs);
    const fatRounded = Math.round(fat);

    dom.proteinCurrent.textContent = proteinRounded;
    dom.proteinGoal.textContent = settings.proteinGoal;
    dom.carbsCurrent.textContent = carbsRounded;
    dom.carbsGoal.textContent = settings.carbsGoal;
    dom.fatCurrent.textContent = fatRounded;
    dom.fatGoal.textContent = settings.fatGoal;

    dom.proteinFill.style.width = `${Math.min((protein / settings.proteinGoal) * 100, 100)}%`;
    dom.carbsFill.style.width = `${Math.min((carbs / settings.carbsGoal) * 100, 100)}%`;
    dom.fatFill.style.width = `${Math.min((fat / settings.fatGoal) * 100, 100)}%`;

    // Category totals
    const categoryTotals = { breakfast: 0, lunch: 0, dinner: 0, snacks: 0, exercise: 0 };
    todayEntries.forEach((entry) => {
      const cal = (entry.calories || 0) * (entry.servings || 1);
      categoryTotals[entry.category] = (categoryTotals[entry.category] || 0) + cal;
    });

    dom.breakfastKcal.textContent = `${categoryTotals.breakfast} kcal`;
    dom.lunchKcal.textContent = `${categoryTotals.lunch} kcal`;
    dom.dinnerKcal.textContent = `${categoryTotals.dinner} kcal`;
    dom.snacksKcal.textContent = `${categoryTotals.snacks} kcal`;
    dom.exerciseKcal.textContent = `${categoryTotals.exercise} kcal`;
  }

  function renderMealItems() {
    const todayEntries = getTodayEntries();
    const containers = {
      breakfast: dom.breakfastItems,
      lunch: dom.lunchItems,
      dinner: dom.dinnerItems,
      snacks: dom.snacksItems,
      exercise: dom.exerciseItems,
    };

    // Clear all
    Object.values(containers).forEach((c) => (c.innerHTML = ''));

    // Group entries by category
    const grouped = { breakfast: [], lunch: [], dinner: [], snacks: [], exercise: [] };
    todayEntries.forEach((entry) => {
      if (grouped[entry.category]) {
        grouped[entry.category].push(entry);
      }
    });

    Object.keys(grouped).forEach((category) => {
      const items = grouped[category];
      if (items.length === 0) {
        containers[category].innerHTML = '<div class="empty-state">No entries yet</div>';
        return;
      }

      items.forEach((entry) => {
        const multiplier = entry.servings || 1;
        const totalCal = Math.round((entry.calories || 0) * multiplier);
        const macroStr = buildMacroString(entry, multiplier);
        const isExercise = entry.category === 'exercise';

        const itemEl = document.createElement('div');
        itemEl.className = 'meal-item';
        itemEl.innerHTML = `
          <div class="item-left">
            <span class="item-name">${escapeHtml(entry.name)}</span>
            <span class="item-macros">${macroStr}</span>
          </div>
          <div class="item-right">
            <span class="item-calories ${isExercise ? 'is-exercise' : ''}">${isExercise ? '-' : ''}${totalCal}</span>
            <button class="btn-delete-item" data-id="${entry.id}" aria-label="Delete ${escapeHtml(entry.name)}">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            </button>
          </div>
        `;
        containers[category].appendChild(itemEl);
      });
    });
  }

  function buildMacroString(entry, multiplier) {
    const parts = [];
    if (entry.servings && entry.servings !== 1) parts.push(`${entry.servings} servings`);
    if (entry.protein) parts.push(`P: ${Math.round(entry.protein * multiplier)}g`);
    if (entry.carbs) parts.push(`C: ${Math.round(entry.carbs * multiplier)}g`);
    if (entry.fat) parts.push(`F: ${Math.round(entry.fat * multiplier)}g`);
    return parts.join(' · ') || '—';
  }

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  // -------- Weekly Chart --------
  function renderWeeklyChart() {
    dom.weeklyChart.innerHTML = '';
    const today = new Date();
    const todayKey = getTodayKey();
    let maxCal = settings.calorieGoal;

    // Calculate max for scaling
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const key = getDateKey(d);
      const dayEntries = entries[key] || [];
      let dayCal = 0;
      dayEntries.forEach((e) => {
        if (e.category !== 'exercise') {
          dayCal += (e.calories || 0) * (e.servings || 1);
        }
      });
      if (dayCal > maxCal) maxCal = dayCal;
    }

    for (let i = 6; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const key = getDateKey(d);
      const isToday = key === todayKey;
      const dayEntries = entries[key] || [];

      let dayCal = 0;
      dayEntries.forEach((e) => {
        if (e.category !== 'exercise') {
          dayCal += (e.calories || 0) * (e.servings || 1);
        }
      });

      const heightPercent = maxCal > 0 ? (dayCal / maxCal) * 100 : 0;
      const isOver = dayCal > settings.calorieGoal;

      const dayEl = document.createElement('div');
      dayEl.className = 'week-day';
      dayEl.innerHTML = `
        <div class="week-bar-container">
          <div class="week-bar ${isToday ? 'today' : ''} ${isOver ? 'over' : ''}" style="height: ${Math.max(heightPercent, 4)}%">
            <div class="week-bar-tooltip">${dayCal.toLocaleString()} kcal</div>
          </div>
        </div>
        <span class="week-label ${isToday ? 'today' : ''}">${DAY_NAMES[d.getDay()]}</span>
      `;
      dom.weeklyChart.appendChild(dayEl);
    }
  }

  // -------- History --------
  function renderHistory() {
    dom.historyContent.innerHTML = '';

    const sortedDays = Object.keys(entries).sort().reverse();

    if (sortedDays.length === 0) {
      dom.historyContent.innerHTML = '<div class="history-empty">No history yet. Start logging your meals!</div>';
      return;
    }

    sortedDays.forEach((dateKey) => {
      const dayEntries = entries[dateKey];
      if (!dayEntries || dayEntries.length === 0) return;

      let totalCal = 0;
      let totalBurned = 0;
      dayEntries.forEach((e) => {
        const cal = (e.calories || 0) * (e.servings || 1);
        if (e.category === 'exercise') {
          totalBurned += cal;
        } else {
          totalCal += cal;
        }
      });

      const dayEl = document.createElement('div');
      dayEl.className = 'history-day';
      dayEl.innerHTML = `
        <div class="history-day-header">
          <span class="history-day-date">${formatDate(dateKey)}</span>
          <span class="history-day-total">${totalCal.toLocaleString()} kcal${totalBurned ? ` (−${totalBurned})` : ''}</span>
        </div>
        <div class="history-day-items">
          ${dayEntries
            .map((e) => {
              const cal = Math.round((e.calories || 0) * (e.servings || 1));
              const isEx = e.category === 'exercise';
              return `<div class="history-item"><span>${escapeHtml(e.name)}</span><span style="color: ${isEx ? 'var(--color-burned)' : 'var(--accent-tertiary)'}">${isEx ? '-' : ''}${cal} kcal</span></div>`;
            })
            .join('')}
        </div>
      `;
      dom.historyContent.appendChild(dayEl);
    });
  }

  // -------- Modal Controls --------
  function openModal(overlay) {
    overlay.classList.add('active');
    document.body.style.overflow = 'hidden';
  }

  function closeModal(overlay) {
    overlay.classList.remove('active');
    document.body.style.overflow = '';
  }

  function openAddModal() {
    editingEntryId = null;
    dom.modalTitle.textContent = 'Add Entry';
    dom.btnSave.textContent = 'Save Entry';
    dom.mealForm.reset();
    dom.entryServing.value = '1';

    // Auto-select category based on time of day
    const hour = new Date().getHours();
    if (hour < 11) dom.entryCategory.value = 'breakfast';
    else if (hour < 15) dom.entryCategory.value = 'lunch';
    else if (hour < 20) dom.entryCategory.value = 'dinner';
    else dom.entryCategory.value = 'snacks';

    openModal(dom.modalOverlay);
    setTimeout(() => dom.entryName.focus(), 300);
  }

  function openSettingsModal() {
    dom.settingCalorieGoal.value = settings.calorieGoal;
    dom.settingProteinGoal.value = settings.proteinGoal;
    dom.settingCarbsGoal.value = settings.carbsGoal;
    dom.settingFatGoal.value = settings.fatGoal;
    openModal(dom.settingsOverlay);
  }

  function openHistoryModal() {
    renderHistory();
    openModal(dom.historyOverlay);
  }

  // -------- CRUD Operations --------
  function addEntry(entryData) {
    const key = getTodayKey();
    if (!entries[key]) entries[key] = [];
    entries[key].push(entryData);
    saveEntries();
    refreshUI();
  }

  function deleteEntry(entryId) {
    const key = getTodayKey();
    if (!entries[key]) return;
    entries[key] = entries[key].filter((e) => e.id !== entryId);
    if (entries[key].length === 0) delete entries[key];
    saveEntries();
    refreshUI();
    showToast('Entry deleted', 'info');
  }

  // -------- Event Handlers --------
  function handleMealFormSubmit(e) {
    e.preventDefault();

    const name = dom.entryName.value.trim();
    const calories = parseFloat(dom.entryCalories.value) || 0;
    const category = dom.entryCategory.value;
    const protein = parseFloat(dom.entryProtein.value) || 0;
    const carbs = parseFloat(dom.entryCarbs.value) || 0;
    const fat = parseFloat(dom.entryFat.value) || 0;
    const servings = parseFloat(dom.entryServing.value) || 1;

    if (!name) {
      showToast('Please enter a name', 'error');
      return;
    }

    if (calories <= 0) {
      showToast('Please enter valid calories', 'error');
      return;
    }

    const entryData = {
      id: editingEntryId || generateId(),
      name,
      calories,
      category,
      protein,
      carbs,
      fat,
      servings,
      timestamp: new Date().toISOString(),
    };

    if (editingEntryId) {
      // Update existing
      const key = getTodayKey();
      if (entries[key]) {
        const idx = entries[key].findIndex((e) => e.id === editingEntryId);
        if (idx !== -1) {
          entries[key][idx] = entryData;
          saveEntries();
          refreshUI();
          showToast('Entry updated!', 'success');
        }
      }
    } else {
      addEntry(entryData);
      showToast(`${name} added!`, 'success');
    }

    closeModal(dom.modalOverlay);
    dom.mealForm.reset();
  }

  function handleSettingsFormSubmit(e) {
    e.preventDefault();

    settings.calorieGoal = parseInt(dom.settingCalorieGoal.value) || 2000;
    settings.proteinGoal = parseInt(dom.settingProteinGoal.value) || 150;
    settings.carbsGoal = parseInt(dom.settingCarbsGoal.value) || 250;
    settings.fatGoal = parseInt(dom.settingFatGoal.value) || 65;

    saveSettings();
    refreshUI();
    closeModal(dom.settingsOverlay);
    showToast('Settings saved!', 'success');
  }

  function handleClearData() {
    if (confirm('Are you sure you want to clear ALL data? This cannot be undone.')) {
      entries = {};
      saveEntries();
      settings = { ...DEFAULT_SETTINGS };
      saveSettings();
      refreshUI();
      closeModal(dom.settingsOverlay);
      showToast('All data cleared', 'info');
    }
  }

  function handleDeleteClick(e) {
    const btn = e.target.closest('.btn-delete-item');
    if (!btn) return;
    const id = btn.dataset.id;
    if (id) deleteEntry(id);
  }

  function handleCategoryToggle(e) {
    const header = e.target.closest('.category-header');
    if (!header) return;

    const category = header.dataset.category;
    const itemsEl = document.getElementById(`${category}-items`);
    const isExpanded = header.getAttribute('aria-expanded') === 'true';

    header.setAttribute('aria-expanded', !isExpanded);
    if (isExpanded) {
      itemsEl.classList.add('collapsed');
    } else {
      itemsEl.classList.remove('collapsed');
    }
  }

  function handleMealItemClick(e) {
    const item = e.target.closest('.meal-item');
    if (!item || e.target.closest('.btn-delete-item')) return;

    // Find the entry by looking at the delete button's data-id
    const deleteBtn = item.querySelector('.btn-delete-item');
    if (!deleteBtn) return;

    const entryId = deleteBtn.dataset.id;
    const key = getTodayKey();
    const entry = (entries[key] || []).find((e) => e.id === entryId);
    if (!entry) return;

    // Open edit modal
    editingEntryId = entry.id;
    dom.modalTitle.textContent = 'Edit Entry';
    dom.btnSave.textContent = 'Update Entry';
    dom.entryName.value = entry.name;
    dom.entryCalories.value = entry.calories;
    dom.entryCategory.value = entry.category;
    dom.entryProtein.value = entry.protein || '';
    dom.entryCarbs.value = entry.carbs || '';
    dom.entryFat.value = entry.fat || '';
    dom.entryServing.value = entry.servings || 1;

    openModal(dom.modalOverlay);
    setTimeout(() => dom.entryName.focus(), 300);
  }

  // -------- Refresh UI --------
  function refreshUI() {
    updateHeader();
    updateSummary();
    renderMealItems();
    renderWeeklyChart();
  }

  // -------- Bind Events --------
  function bindEvents() {
    // Add meal button
    dom.btnAddMeal.addEventListener('click', openAddModal);

    // Meal form
    dom.mealForm.addEventListener('submit', handleMealFormSubmit);

    // Modal close
    dom.modalClose.addEventListener('click', () => closeModal(dom.modalOverlay));
    dom.btnCancel.addEventListener('click', () => closeModal(dom.modalOverlay));
    dom.modalOverlay.addEventListener('click', (e) => {
      if (e.target === dom.modalOverlay) closeModal(dom.modalOverlay);
    });

    // Settings
    dom.btnSettings.addEventListener('click', openSettingsModal);
    dom.settingsClose.addEventListener('click', () => closeModal(dom.settingsOverlay));
    dom.settingsOverlay.addEventListener('click', (e) => {
      if (e.target === dom.settingsOverlay) closeModal(dom.settingsOverlay);
    });
    dom.settingsForm.addEventListener('submit', handleSettingsFormSubmit);
    dom.btnClearData.addEventListener('click', handleClearData);

    // History
    dom.btnHistory.addEventListener('click', openHistoryModal);
    dom.historyClose.addEventListener('click', () => closeModal(dom.historyOverlay));
    dom.historyOverlay.addEventListener('click', (e) => {
      if (e.target === dom.historyOverlay) closeModal(dom.historyOverlay);
    });

    // Delete meal items (event delegation)
    document.querySelector('.meal-categories').addEventListener('click', handleDeleteClick);

    // Edit meal items (event delegation)
    document.querySelector('.meal-categories').addEventListener('dblclick', handleMealItemClick);

    // Category toggles
    $$('.category-header').forEach((header) => {
      header.addEventListener('click', handleCategoryToggle);
    });

    // Keyboard: Escape closes modals
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (dom.modalOverlay.classList.contains('active')) closeModal(dom.modalOverlay);
        if (dom.settingsOverlay.classList.contains('active')) closeModal(dom.settingsOverlay);
        if (dom.historyOverlay.classList.contains('active')) closeModal(dom.historyOverlay);
      }
    });
  }

  // -------- Initialize --------
  function init() {
    bindEvents();
    refreshUI();

    // Trigger staggered entry animation on ring
    setTimeout(() => {
      updateSummary();
    }, 600);
  }

  // Boot
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
