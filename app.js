'use strict';

/* ==========================================================================
   KAI PERSONAL OS - APP.JS (VERSION 0.1.2 - GIAI ĐOẠN 4.1)
   1. CONSTANTS VÀ CẤU HÌNH
   ========================================================================== */
const APP_VERSION = '0.1.2';
const STORAGE_KEY = 'kai_personal_os_v01';
const TIMER_STORAGE_KEY = 'kai_personal_os_timer_v01';
const ACTIVE_TAB_KEY = 'kai_personal_os_active_tab';
const SCHEMA_VERSION = 1;
const VALID_MODULES = ['command', 'study', 'mechanical', 'english', 'finance', 'progress'];
const STUDY_MODES = [30, 60, 90];

/* ==========================================================================
   2. DATA SCHEMA VÀ KHỞI TẠO DỮ LIỆU
   ========================================================================== */
function createEmptyData() {
  return {
    schemaVersion: SCHEMA_VERSION,
    updatedAt: new Date().toISOString(),
    tasks: [],
    study: {
      subjects: [],
      logs: [],
      notes: []
    },
    mechanical: {
      topics: [],
      notes: [],
      vocab: [],
      quizzes: [],
      quizHistory: []
    },
    english: {
      vocab: []
    },
    finance: {
      transactions: [],
      payables: []
    },
    goals: []
  };
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function isFinitePositive(value) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

function isFiniteNonNegative(value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

function cloneDataSnapshot(data) {
  return JSON.parse(JSON.stringify(data));
}

function migrateData(raw) {
  const base = createEmptyData();
  if (!isPlainObject(raw)) {
    return base;
  }

  const study = isPlainObject(raw.study) ? raw.study : {};
  const mechanical = isPlainObject(raw.mechanical) ? raw.mechanical : {};
  const english = isPlainObject(raw.english) ? raw.english : {};
  const finance = isPlainObject(raw.finance) ? raw.finance : {};

  return {
    schemaVersion: SCHEMA_VERSION,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : base.updatedAt,
    tasks: Array.isArray(raw.tasks) ? raw.tasks : [],
    study: {
      subjects: Array.isArray(study.subjects) ? study.subjects : [],
      logs: Array.isArray(study.logs) ? study.logs : [],
      notes: Array.isArray(study.notes) ? study.notes : []
    },
    mechanical: {
      topics: Array.isArray(mechanical.topics) ? mechanical.topics : [],
      notes: Array.isArray(mechanical.notes) ? mechanical.notes : [],
      vocab: Array.isArray(mechanical.vocab) ? mechanical.vocab : [],
      quizzes: Array.isArray(mechanical.quizzes) ? mechanical.quizzes : [],
      quizHistory: Array.isArray(mechanical.quizHistory) ? mechanical.quizHistory : []
    },
    english: {
      vocab: Array.isArray(english.vocab) ? english.vocab : []
    },
    finance: {
      transactions: Array.isArray(finance.transactions) ? finance.transactions : [],
      payables: Array.isArray(finance.payables) ? finance.payables : []
    },
    goals: Array.isArray(raw.goals) ? raw.goals : []
  };
}

function validateArrayItems(arr, label, itemValidator, allowUndefined = false) {
  if (arr === undefined && allowUndefined) {
    return null;
  }
  if (!Array.isArray(arr)) {
    return `Trường "${label}" phải là một mảng.`;
  }
  for (let i = 0; i < arr.length; i += 1) {
    const err = itemValidator(arr[i], i);
    if (err) {
      return `Lỗi tại "${label}" phần tử #${i + 1}: ${err}`;
    }
  }
  return null;
}

function validateImportedPayload(parsed) {
  if (!isPlainObject(parsed)) {
    return { valid: false, reason: 'Tệp JSON không phải đối tượng hợp lệ.' };
  }

  if (!Number.isInteger(parsed.schemaVersion) || parsed.schemaVersion < 1 || parsed.schemaVersion > SCHEMA_VERSION) {
    return { valid: false, reason: `Phiên bản schemaVersion không được hỗ trợ (hỗ trợ 1..${SCHEMA_VERSION}).` };
  }

  if (!isPlainObject(parsed.study) || !isPlainObject(parsed.mechanical) ||
      !isPlainObject(parsed.english) || !isPlainObject(parsed.finance)) {
    return { valid: false, reason: 'Thiếu hoặc sai cấu trúc đối tượng cốt lõi (study, mechanical, english, finance).' };
  }

  const checks = [
    validateArrayItems(parsed.tasks, 'tasks', (item) => {
      if (!isPlainObject(item)) return 'không phải đối tượng.';
      if (!isNonEmptyString(item.id) || !isNonEmptyString(item.title)) return 'thiếu id hoặc title.';
      if (typeof item.done !== 'boolean') return 'trường done phải là boolean.';
      return null;
    }, false),
    validateArrayItems(parsed.goals, 'goals', (item) => {
      if (!isPlainObject(item)) return 'không phải đối tượng.';
      if (!isNonEmptyString(item.id) || !isNonEmptyString(item.title)) return 'thiếu id hoặc title.';
      if (!isFiniteNonNegative(item.progress) || item.progress > 100) return 'progress phải từ 0 đến 100.';
      return null;
    }, false),
    validateArrayItems(parsed.study.logs, 'study.logs', (item) => {
      if (!isPlainObject(item)) return 'không phải đối tượng.';
      if (!isNonEmptyString(item.id) || !isNonEmptyString(item.subject) || !isNonEmptyString(item.summary)) {
        return 'thiếu id, subject hoặc summary.';
      }
      if (!isFinitePositive(item.minutes)) return 'minutes phải là số dương.';
      return null;
    }, false),
    validateArrayItems(parsed.english.vocab, 'english.vocab', (item) => {
      if (!isPlainObject(item)) return 'không phải đối tượng.';
      if (!isNonEmptyString(item.id) || !isNonEmptyString(item.word) || !isNonEmptyString(item.meaning)) {
        return 'thiếu id, word hoặc meaning.';
      }
      if (typeof item.mastered !== 'boolean') return 'mastered phải là boolean.';
      return null;
    }, false),
    validateArrayItems(parsed.finance.transactions, 'finance.transactions', (item) => {
      if (!isPlainObject(item)) return 'không phải đối tượng.';
      if (!isNonEmptyString(item.id) || !isNonEmptyString(item.category) || !isNonEmptyString(item.date)) {
        return 'thiếu id, category hoặc date.';
      }
      if (!['income', 'expense', 'saving'].includes(item.type)) return 'type phải là income, expense hoặc saving.';
      if (!isFinitePositive(item.amount)) return 'amount phải là số dương.';
      return null;
    }, false),
    validateArrayItems(parsed.study.subjects, 'study.subjects', (item) => {
      if (!isPlainObject(item)) return 'không phải đối tượng.';
      if (!isNonEmptyString(item.id) || !isNonEmptyString(item.name)) return 'thiếu id hoặc name.';
      if (item.targetHours !== null && item.targetHours !== undefined && !isFinitePositive(item.targetHours)) {
        return 'targetHours phải là số dương hoặc null.';
      }
      return null;
    }, true),
    validateArrayItems(parsed.study.notes, 'study.notes', (item) => {
      if (!isPlainObject(item)) return 'không phải đối tượng.';
      if (!isNonEmptyString(item.id) || !isNonEmptyString(item.title) || !isNonEmptyString(item.content)) {
        return 'thiếu id, title hoặc content.';
      }
      return null;
    }, true),
    validateArrayItems(parsed.mechanical.topics, 'mechanical.topics', (item) => {
      if (!isPlainObject(item)) return 'không phải đối tượng.';
      if (!isNonEmptyString(item.id) || !isNonEmptyString(item.title) || !isNonEmptyString(item.track)) {
        return 'thiếu id, track hoặc title.';
      }
      if (!['todo', 'learning', 'verified'].includes(item.status)) return 'status không hợp lệ.';
      return null;
    }, true),
    validateArrayItems(parsed.mechanical.notes, 'mechanical.notes', (item) => {
      if (!isPlainObject(item)) return 'không phải đối tượng.';
      if (!isNonEmptyString(item.id) || !isNonEmptyString(item.title) || !isNonEmptyString(item.content)) {
        return 'thiếu id, title hoặc content.';
      }
      return null;
    }, true),
    validateArrayItems(parsed.mechanical.vocab, 'mechanical.vocab', (item) => {
      if (!isPlainObject(item)) return 'không phải đối tượng.';
      if (!isNonEmptyString(item.id) || !isNonEmptyString(item.term) || !isNonEmptyString(item.meaning)) {
        return 'thiếu id, term hoặc meaning.';
      }
      return null;
    }, true),
    validateArrayItems(parsed.mechanical.quizzes, 'mechanical.quizzes', (item) => {
      if (!isPlainObject(item)) return 'không phải đối tượng.';
      if (!isNonEmptyString(item.id) || !isNonEmptyString(item.question) || !isNonEmptyString(item.answer)) {
        return 'thiếu id, question hoặc answer.';
      }
      return null;
    }, true),
    validateArrayItems(parsed.mechanical.quizHistory, 'mechanical.quizHistory', (item) => {
      if (!isPlainObject(item)) return 'không phải đối tượng.';
      if (!isFiniteNonNegative(item.correct) || !isFinitePositive(item.total)) return 'correct/total không hợp lệ.';
      return null;
    }, true),
    validateArrayItems(parsed.finance.payables, 'finance.payables', (item) => {
      if (!isPlainObject(item)) return 'không phải đối tượng.';
      if (!isNonEmptyString(item.id) || !isNonEmptyString(item.title)) return 'thiếu id hoặc title.';
      if (!isFinitePositive(item.total) || !isFiniteNonNegative(item.paid) || item.paid > item.total) {
        return 'total/paid không hợp lệ.';
      }
      if (!['verified', 'unverified'].includes(item.status)) return 'status phải là verified hoặc unverified.';
      return null;
    }, true)
  ];

  const firstError = checks.find((err) => err !== null);
  if (firstError) {
    return { valid: false, reason: firstError };
  }

  return { valid: true, data: migrateData(parsed) };
}

/* ==========================================================================
   3. LOCALSTORAGE SERVICE
   ========================================================================== */
const StorageService = {
  isAvailable() {
    try {
      const testKey = '__kai_ls_test__';
      window.localStorage.setItem(testKey, '1');
      window.localStorage.removeItem(testKey);
      return true;
    } catch (err) {
      return false;
    }
  },

  load() {
    if (!this.isAvailable()) {
      return {
        ok: false,
        persistent: false,
        corrupted: false,
        data: createEmptyData(),
        error: 'LocalStorage không khả dụng trên trình duyệt này. Dữ liệu chỉ tồn tại tạm thời trong phiên hiện tại.'
      };
    }
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return { ok: true, persistent: true, corrupted: false, data: createEmptyData(), error: null };
      }
      const parsed = JSON.parse(raw);
      if (!isPlainObject(parsed)) {
        return {
          ok: false,
          persistent: true,
          corrupted: true,
          data: createEmptyData(),
          error: 'Dữ liệu cũ trong LocalStorage không đúng cấu trúc. Hệ thống khóa tự động ghi đè để tránh mất dữ liệu gốc.'
        };
      }
      return { ok: true, persistent: true, corrupted: false, data: migrateData(parsed), error: null };
    } catch (err) {
      return {
        ok: false,
        persistent: true,
        corrupted: true,
        data: createEmptyData(),
        error: 'Dữ liệu cũ trong LocalStorage bị lỗi định dạng JSON. Hệ thống khóa tự động ghi đè để bảo vệ dữ liệu cũ.'
      };
    }
  },

  save(data, allowOverwriteCorrupted = false) {
    if (!this.isAvailable()) {
      return {
        ok: false,
        reason: 'unavailable',
        error: 'LocalStorage không khả dụng.'
      };
    }
    if (appState.storageCorrupted && !allowOverwriteCorrupted) {
      return {
        ok: false,
        reason: 'corrupted_lock',
        error: 'Đang khóa ghi để bảo vệ dữ liệu cũ bị lỗi trong LocalStorage. Hãy dùng "Nhập JSON" hoặc "Xóa dữ liệu" để mở khóa.'
      };
    }
    try {
      const copy = Object.assign({}, data, { updatedAt: new Date().toISOString() });
      const serialized = JSON.stringify(copy);
      window.localStorage.setItem(STORAGE_KEY, serialized);
      data.updatedAt = copy.updatedAt;
      if (allowOverwriteCorrupted) {
        appState.storageCorrupted = false;
      }
      return { ok: true, reason: null, error: null };
    } catch (err) {
      return {
        ok: false,
        reason: 'write_error',
        error: 'Lỗi ghi LocalStorage (bộ nhớ trình duyệt có thể đã đầy). Thay đổi đã được hoàn tác để giữ an toàn.'
      };
    }
  },

  loadTimerState() {
    if (!this.isAvailable()) return null;
    try {
      const raw = window.localStorage.getItem(TIMER_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!isPlainObject(parsed)) return null;
      if (!STUDY_MODES.includes(parsed.modeMinutes)) return null;
      if (!isFiniteNonNegative(parsed.remainingSeconds)) return null;
      return parsed;
    } catch (err) {
      return null;
    }
  },

  saveTimerState(timerObj) {
    if (!this.isAvailable()) return false;
    try {
      const payload = {
        modeMinutes: timerObj.modeMinutes,
        remainingSeconds: timerObj.remainingSeconds,
        running: Boolean(timerObj.running),
        endTimestamp: timerObj.endTimestamp || null,
        subject: typeof timerObj.subject === 'string' ? timerObj.subject : ''
      };
      window.localStorage.setItem(TIMER_STORAGE_KEY, JSON.stringify(payload));
      return true;
    } catch (err) {
      return false;
    }
  },

  getActiveTab() {
    try {
      const tab = window.localStorage.getItem(ACTIVE_TAB_KEY);
      return VALID_MODULES.includes(tab) ? tab : 'command';
    } catch (err) {
      return 'command';
    }
  },

  setActiveTab(tab) {
    try {
      if (VALID_MODULES.includes(tab)) {
        window.localStorage.setItem(ACTIVE_TAB_KEY, tab);
      }
    } catch (err) {
      // Bỏ qua lỗi lưu tab phụ
    }
  }
};

/* ==========================================================================
   4. UTILITIES VÀ VALIDATION
   ========================================================================== */
function generateId(prefix) {
  const rand = Math.random().toString(36).slice(2, 7);
  return `${prefix}_${Date.now()}_${rand}`;
}

function getTodayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatDateVI(isoDate) {
  if (!isoDate || typeof isoDate !== 'string') return 'Không có ngày';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function formatCurrencyVND(amount) {
  const num = Number(amount);
  if (!Number.isFinite(num)) return '0 ₫';
  return `${new Intl.NumberFormat('vi-VN').format(Math.round(num))} ₫`;
}

function formatTimer(totalSeconds) {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function parsePositiveNumber(value) {
  if (value === '' || value === null || value === undefined) return null;
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return null;
  return num;
}

function parseNonNegativeNumber(value) {
  if (value === '' || value === null || value === undefined) return null;
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return null;
  return num;
}

function normalizeAnswer(str) {
  return String(str || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function clearElement(el) {
  if (!el) return;
  while (el.firstChild) {
    el.removeChild(el.firstChild);
  }
}

function createEl(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined && text !== null) el.textContent = String(text);
  return el;
}

function renderEmptyState(container, message) {
  clearElement(container);
  container.appendChild(createEl('div', 'empty-state', message));
}

/* ==========================================================================
   5. DOM REFERENCES, APPLICATION STATE & COMMIT TRANSACTION
   ========================================================================== */
const appState = {
  data: createEmptyData(),
  activeModule: 'command',
  storagePersistent: true,
  storageCorrupted: false,
  editing: {
    taskId: null,
    studyNoteId: null,
    mechNoteId: null,
    payableId: null,
    goalId: null
  },
  timer: {
    modeMinutes: 30,
    remainingSeconds: 30 * 60,
    running: false,
    endTimestamp: null,
    intervalId: null,
    subject: '',
    isSavingSession: false
  },
  quizSession: {
    active: false,
    index: 0,
    correct: 0,
    items: []
  },
  modalConfirmCallback: null,
  lastFocusedElement: null
};

const dom = {};

function cacheDom() {
  const ids = [
    'btn-export-json', 'btn-import-json', 'input-import-json', 'btn-clear-all-data',
    'app-nav', 'toast-container',
    'confirm-modal', 'confirm-modal-title', 'confirm-modal-message', 'confirm-modal-cancel', 'confirm-modal-accept',
    'cc-current-date', 'cc-pending-alert', 'cc-pending-alert-text',
    'cc-stat-goals', 'cc-stat-today-tasks', 'cc-stat-pending-tasks', 'cc-stat-completion-rate',
    'cc-task-form', 'cc-task-title', 'cc-task-category', 'cc-task-priority', 'cc-task-date', 'cc-task-submit',
    'cc-task-filter', 'cc-task-list', 'cc-goals-preview',
    'study-mode-30', 'study-mode-60', 'study-mode-90',
    'study-timer-display', 'study-timer-subject', 'study-timer-start', 'study-timer-pause', 'study-timer-reset', 'study-timer-complete',
    'study-stats-summary',
    'study-subject-form', 'study-subject-name', 'study-subject-target', 'study-subject-submit', 'study-subject-list',
    'study-log-form', 'study-log-subject', 'study-log-minutes', 'study-log-summary', 'study-log-submit', 'study-log-list',
    'study-note-form', 'study-note-title', 'study-note-subject', 'study-note-content', 'study-note-submit', 'study-note-list',
    'mech-track-filter',
    'mech-topic-form', 'mech-topic-track', 'mech-topic-status', 'mech-topic-title', 'mech-topic-submit', 'mech-topic-list',
    'mech-note-form', 'mech-note-title', 'mech-note-content', 'mech-note-submit', 'mech-note-list',
    'mech-vocab-form', 'mech-vocab-term', 'mech-vocab-meaning', 'mech-vocab-note', 'mech-vocab-submit', 'mech-vocab-list',
    'mech-quiz-form', 'mech-quiz-question', 'mech-quiz-answer', 'mech-quiz-submit',
    'mech-quiz-start-btn', 'mech-quiz-score', 'mech-quiz-runner', 'mech-quiz-list',
    'eng-tts-status', 'eng-vocab-form', 'eng-word', 'eng-phonetic', 'eng-meaning', 'eng-example', 'eng-vocab-submit',
    'eng-stats-summary', 'eng-search-input', 'eng-filter-status', 'eng-vocab-list',
    'fin-disclaimer-box', 'fin-total-income', 'fin-total-expense', 'fin-total-saving', 'fin-net-cashflow',
    'fin-tx-form', 'fin-tx-type', 'fin-tx-amount', 'fin-tx-category', 'fin-tx-date', 'fin-tx-note', 'fin-tx-submit',
    'fin-payable-form', 'fin-payable-title', 'fin-payable-total', 'fin-payable-paid', 'fin-payable-status', 'fin-payable-submit', 'fin-payable-list',
    'fin-tx-filter', 'fin-tx-list',
    'prog-goal-form', 'prog-goal-title', 'prog-goal-horizon', 'prog-goal-progress', 'prog-goal-submit', 'prog-goal-list',
    'prog-study-stats', 'prog-mech-stats', 'prog-eng-stats', 'prog-finance-stats',
    'prog-generate-report-btn', 'prog-report-output'
  ];

  ids.forEach((id) => {
    const el = document.getElementById(id);
    if (el) {
      dom[id] = el;
    }
  });

  dom.navButtons = Array.from(document.querySelectorAll('#app-nav .nav-btn'));
  dom.sections = Array.from(document.querySelectorAll('.module-section'));
  dom.studyModeButtons = Array.from(document.querySelectorAll('[data-study-mode]'));
}

function commitDataChange(mutatorFn, renderFn, successMessage = '', successType = 'success') {
  let snapshot = null;
  try {
    snapshot = cloneDataSnapshot(appState.data);
  } catch (err) {
    showToast('Không thể tạo bản sao an toàn trước khi lưu.', 'error');
    return false;
  }

  try {
    mutatorFn(appState.data);
  } catch (err) {
    appState.data = snapshot;
    showToast('Lỗi xử lý dữ liệu. Đã hoàn tác về trạng thái trước đó.', 'error');
    return false;
  }

  if (!appState.storagePersistent) {
    if (typeof renderFn === 'function') renderFn();
    renderCommandOverview();
    renderProgressModule();
    showToast('Đã cập nhật tạm thời (Chưa lưu bền vững vì LocalStorage không khả dụng).', 'info');
    return true;
  }

  const res = StorageService.save(appState.data);
  if (!res.ok) {
    appState.data = snapshot;
    renderAll();
    showToast(res.error, 'error');
    return false;
  }

  if (typeof renderFn === 'function') renderFn();
  renderCommandOverview();
  renderProgressModule();
  if (successMessage) {
    showToast(successMessage, successType);
  }
  return true;
}

function cancelEditMode(kind, silent = false) {
  if (kind === 'task' && appState.editing.taskId) {
    appState.editing.taskId = null;
    dom['cc-task-form'].reset();
    dom['cc-task-date'].value = getTodayISO();
    dom['cc-task-submit'].textContent = 'Thêm nhiệm vụ';
    if (!silent) showToast('Đã hủy chỉnh sửa nhiệm vụ.', 'info');
  } else if (kind === 'studyNote' && appState.editing.studyNoteId) {
    appState.editing.studyNoteId = null;
    dom['study-note-form'].reset();
    dom['study-note-submit'].textContent = 'Lưu ghi chú';
    if (!silent) showToast('Đã hủy chỉnh sửa ghi chú.', 'info');
  } else if (kind === 'mechNote' && appState.editing.mechNoteId) {
    appState.editing.mechNoteId = null;
    dom['mech-note-form'].reset();
    dom['mech-note-submit'].textContent = 'Lưu vào sổ tay';
    if (!silent) showToast('Đã hủy chỉnh sửa sổ tay.', 'info');
  } else if (kind === 'payable' && appState.editing.payableId) {
    appState.editing.payableId = null;
    dom['fin-payable-form'].reset();
    dom['fin-payable-paid'].value = '0';
    dom['fin-payable-submit'].textContent = 'Thêm khoản phải trả';
    if (!silent) showToast('Đã hủy cập nhật khoản phải trả.', 'info');
  } else if (kind === 'goal' && appState.editing.goalId) {
    appState.editing.goalId = null;
    dom['prog-goal-form'].reset();
    dom['prog-goal-progress'].value = '0';
    dom['prog-goal-submit'].textContent = 'Lưu mục tiêu';
    if (!silent) showToast('Đã hủy chỉnh sửa mục tiêu.', 'info');
  }
}

function resetAllEditModes() {
  cancelEditMode('task', true);
  cancelEditMode('studyNote', true);
  cancelEditMode('mechNote', true);
  cancelEditMode('payable', true);
  cancelEditMode('goal', true);
}

/* ==========================================================================
   6. TOAST NOTIFICATION
   ========================================================================== */
function showToast(message, type = 'info') {
  const container = dom['toast-container'];
  if (!container) return;

  const toast = createEl('div', `toast toast-${type}`, message);
  container.appendChild(toast);

  window.setTimeout(() => {
    if (toast.parentNode === container) {
      container.removeChild(toast);
    }
  }, 4200);
}

/* ==========================================================================
   7. CONFIRMATION MODAL (FOCUS TRAP & KHÔI PHỤC FOCUS)
   ========================================================================== */
function openConfirmModal({ title, message, acceptLabel = 'Xác nhận', onConfirm }) {
  const modal = dom['confirm-modal'];
  if (!modal) return;

  appState.lastFocusedElement = document.activeElement;
  dom['confirm-modal-title'].textContent = title || 'Xác nhận thao tác';
  dom['confirm-modal-message'].textContent = message || 'Bạn có chắc chắn muốn thực hiện thao tác này?';
  dom['confirm-modal-accept'].textContent = acceptLabel;
  appState.modalConfirmCallback = typeof onConfirm === 'function' ? onConfirm : null;

  modal.hidden = false;
  dom['confirm-modal-cancel'].focus();
}

function closeConfirmModal() {
  const modal = dom['confirm-modal'];
  if (!modal) return;
  modal.hidden = true;
  appState.modalConfirmCallback = null;
  if (appState.lastFocusedElement && typeof appState.lastFocusedElement.focus === 'function') {
    appState.lastFocusedElement.focus();
  }
  appState.lastFocusedElement = null;
}

function initModal() {
  dom['confirm-modal-cancel'].addEventListener('click', closeConfirmModal);

  dom['confirm-modal-accept'].addEventListener('click', () => {
    const cb = appState.modalConfirmCallback;
    closeConfirmModal();
    if (cb) cb();
  });

  dom['confirm-modal'].addEventListener('click', (e) => {
    if (e.target === dom['confirm-modal']) {
      closeConfirmModal();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (dom['confirm-modal'].hidden) return;

    if (e.key === 'Escape') {
      e.preventDefault();
      closeConfirmModal();
      return;
    }

    if (e.key === 'Tab') {
      const first = dom['confirm-modal-cancel'];
      const last = dom['confirm-modal-accept'];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  });
}

/* ==========================================================================
   8. NAVIGATION
   ========================================================================== */
function switchModule(target) {
  if (!VALID_MODULES.includes(target)) return;
  appState.activeModule = target;
  StorageService.setActiveTab(target);

  dom.navButtons.forEach((btn) => {
    const isMatch = btn.dataset.target === target;
    btn.classList.toggle('is-active', isMatch);
    btn.setAttribute('aria-selected', isMatch ? 'true' : 'false');
    btn.tabIndex = isMatch ? 0 : -1;
  });

  dom.sections.forEach((sec) => {
    const isMatch = sec.dataset.module === target;
    sec.hidden = !isMatch;
    sec.classList.toggle('is-active', isMatch);
  });
}

function initNavigation() {
  dom['app-nav'].addEventListener('click', (e) => {
    const btn = e.target.closest('.nav-btn');
    if (!btn) return;
    switchModule(btn.dataset.target);
  });

  dom['app-nav'].addEventListener('keydown', (e) => {
    const current = e.target.closest('.nav-btn');
    if (!current) return;
    const idx = dom.navButtons.indexOf(current);
    if (idx === -1) return;

    let nextIdx = null;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % dom.navButtons.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + dom.navButtons.length) % dom.navButtons.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = dom.navButtons.length - 1;

    if (nextIdx !== null) {
      e.preventDefault();
      switchModule(dom.navButtons[nextIdx].dataset.target);
      dom.navButtons[nextIdx].focus();
    }
  });
}

/* ==========================================================================
   9. COMMAND CENTER
   ========================================================================== */
function renderCommandOverview() {
  const today = getTodayISO();
  dom['cc-current-date'].textContent = `Hôm nay: ${formatDateVI(today)}`;

  const tasks = appState.data.tasks;
  const goals = appState.data.goals;
  const todayTasks = tasks.filter((t) => t.dueDate === today);
  const pendingTasks = tasks.filter((t) => !t.done);
  const doneCount = tasks.length - pendingTasks.length;
  const rate = tasks.length > 0 ? Math.round((doneCount / tasks.length) * 100) : 0;

  dom['cc-stat-goals'].textContent = String(goals.length);
  dom['cc-stat-today-tasks'].textContent = String(todayTasks.length);
  dom['cc-stat-pending-tasks'].textContent = String(pendingTasks.length);
  dom['cc-stat-completion-rate'].textContent = `${rate}%`;

  if (pendingTasks.length > 0) {
    dom['cc-pending-alert'].hidden = false;
    dom['cc-pending-alert-text'].textContent = `Bạn còn ${pendingTasks.length} nhiệm vụ chưa hoàn thành.`;
  } else {
    dom['cc-pending-alert'].hidden = true;
    dom['cc-pending-alert-text'].textContent = '';
  }

  renderCommandGoalsPreview();
}

function renderCommandGoalsPreview() {
  const container = dom['cc-goals-preview'];
  const goals = appState.data.goals;
  if (goals.length === 0) {
    renderEmptyState(container, 'Chưa có mục tiêu nào. Hãy thêm mục tiêu tại phân hệ Progress.');
    return;
  }

  clearElement(container);
  goals.slice(0, 5).forEach((goal) => {
    const card = createEl('article', 'item-card');
    const main = createEl('div', 'item-main');
    main.appendChild(createEl('div', 'item-title', goal.title));
    const meta = createEl('div', 'item-meta');
    meta.appendChild(createEl('span', 'badge badge-accent', goal.horizon));
    meta.appendChild(createEl('span', 'badge', `Tiến độ: ${goal.progress}%`));
    main.appendChild(meta);
    card.appendChild(main);
    container.appendChild(card);
  });
}

function renderCommandTasks() {
  const container = dom['cc-task-list'];
  const filter = dom['cc-task-filter'].value;
  const today = getTodayISO();

  const filtered = appState.data.tasks.filter((task) => {
    if (filter === 'pending') return !task.done;
    if (filter === 'done') return task.done;
    if (filter === 'today') return task.dueDate === today;
    return true;
  });

  if (filtered.length === 0) {
    renderEmptyState(container, 'Không có nhiệm vụ nào phù hợp với bộ lọc hiện tại.');
    return;
  }

  clearElement(container);
  const priorityMap = { high: 'Cao', medium: 'Trung bình', low: 'Thấp' };
  const priorityClass = { high: 'badge-danger', medium: 'badge-warning', low: 'badge' };

  filtered.forEach((task) => {
    const card = createEl('article', `item-card${task.done ? ' is-done' : ''}`);
    card.dataset.id = task.id;

    const main = createEl('div', 'item-main');
    main.appendChild(createEl('div', 'item-title', task.title));

    const meta = createEl('div', 'item-meta');
    meta.appendChild(createEl('span', 'badge badge-accent', task.category || 'Chung'));
    meta.appendChild(createEl('span', `badge ${priorityClass[task.priority] || 'badge'}`, priorityMap[task.priority] || 'Trung bình'));
    meta.appendChild(createEl('span', 'badge', formatDateVI(task.dueDate)));
    main.appendChild(meta);

    const actions = createEl('div', 'item-actions');
    const btnToggle = createEl('button', 'btn btn-success', task.done ? 'Mở lại' : 'Hoàn thành');
    btnToggle.type = 'button';
    btnToggle.dataset.action = 'toggle-task';

    const btnEdit = createEl('button', 'btn btn-secondary', 'Sửa');
    btnEdit.type = 'button';
    btnEdit.dataset.action = 'edit-task';

    const btnDelete = createEl('button', 'btn btn-danger', 'Xóa');
    btnDelete.type = 'button';
    btnDelete.dataset.action = 'delete-task';

    actions.append(btnToggle, btnEdit, btnDelete);
    card.append(main, actions);
    container.appendChild(card);
  });
}

function initCommandCenter() {
  if (!dom['cc-task-date'].value) {
    dom['cc-task-date'].value = getTodayISO();
  }

  dom['cc-task-form'].addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && appState.editing.taskId) {
      e.preventDefault();
      cancelEditMode('task');
    }
  });

  dom['cc-task-form'].addEventListener('submit', (e) => {
    e.preventDefault();
    const title = dom['cc-task-title'].value.trim();
    if (!title) {
      showToast('Vui lòng nhập nội dung nhiệm vụ.', 'error');
      dom['cc-task-title'].focus();
      return;
    }

    const category = dom['cc-task-category'].value;
    const priority = dom['cc-task-priority'].value;
    const dueDate = dom['cc-task-date'].value || getTodayISO();
    const editId = appState.editing.taskId;

    const ok = commitDataChange(
      (data) => {
        if (editId) {
          const target = data.tasks.find((t) => t.id === editId);
          if (target) {
            target.title = title;
            target.category = category;
            target.priority = priority;
            target.dueDate = dueDate;
          }
        } else {
          data.tasks.unshift({
            id: generateId('task'),
            title,
            category,
            priority,
            dueDate,
            done: false,
            createdAt: new Date().toISOString()
          });
        }
      },
      renderCommandTasks,
      editId ? 'Đã cập nhật nhiệm vụ.' : 'Đã thêm nhiệm vụ mới.'
    );

    if (ok) {
      appState.editing.taskId = null;
      dom['cc-task-submit'].textContent = 'Thêm nhiệm vụ';
      dom['cc-task-form'].reset();
      dom['cc-task-date'].value = getTodayISO();
    }
  });

  dom['cc-task-filter'].addEventListener('change', renderCommandTasks);

  dom['cc-task-list'].addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const card = btn.closest('.item-card');
    if (!card) return;
    const id = card.dataset.id;
    const action = btn.dataset.action;

    if (action === 'toggle-task') {
      const current = appState.data.tasks.find((t) => t.id === id);
      if (!current) return;
      const nextDone = !current.done;
      commitDataChange(
        (data) => {
          const target = data.tasks.find((t) => t.id === id);
          if (target) target.done = nextDone;
        },
        renderCommandTasks,
        nextDone ? 'Đã hoàn thành nhiệm vụ.' : 'Đã mở lại nhiệm vụ.',
        'info'
      );
    } else if (action === 'edit-task') {
      const task = appState.data.tasks.find((t) => t.id === id);
      if (!task) return;
      appState.editing.taskId = id;
      dom['cc-task-title'].value = task.title;
      dom['cc-task-category'].value = task.category || 'Chung';
      dom['cc-task-priority'].value = task.priority || 'medium';
      dom['cc-task-date'].value = task.dueDate || getTodayISO();
      dom['cc-task-submit'].textContent = 'Cập nhật nhiệm vụ';
      dom['cc-task-title'].focus();
    } else if (action === 'delete-task') {
      openConfirmModal({
        title: 'Xóa nhiệm vụ',
        message: 'Bạn có chắc muốn xóa nhiệm vụ này khỏi danh sách?',
        acceptLabel: 'Xóa',
        onConfirm: () => {
          const ok = commitDataChange(
            (data) => {
              data.tasks = data.tasks.filter((t) => t.id !== id);
            },
            renderCommandTasks,
            'Đã xóa nhiệm vụ.',
            'info'
          );
          if (ok && appState.editing.taskId === id) {
            cancelEditMode('task', true);
          }
        }
      });
    }
  });
}

/* ==========================================================================
   10. STUDY (30/60/90 PHÚT, KHÔI PHỤC MÔN HỌC & TIMER, CHỐNG LƯU TRÙNG)
   ========================================================================== */
function getTimerElapsedSeconds() {
  return Math.max(0, appState.timer.modeMinutes * 60 - appState.timer.remainingSeconds);
}

function updateStudyModeButtonsUI() {
  dom.studyModeButtons.forEach((btn) => {
    btn.classList.toggle('is-active', Number(btn.dataset.studyMode) === appState.timer.modeMinutes);
  });
}

function updateTimerDisplay() {
  dom['study-timer-display'].textContent = formatTimer(appState.timer.remainingSeconds);
  dom['study-timer-start'].disabled = appState.timer.running;
  dom['study-timer-pause'].disabled = !appState.timer.running;
}

function syncStudyTimerFromClock() {
  if (!appState.timer.running || !appState.timer.endTimestamp) return;
  const diffMs = appState.timer.endTimestamp - Date.now();
  const nextSec = Math.max(0, Math.ceil(diffMs / 1000));
  appState.timer.remainingSeconds = nextSec;
  updateTimerDisplay();

  if (nextSec <= 0) {
    pauseStudyTimer(true);
    showToast(`Đã hết ${appState.timer.modeMinutes} phút học! Nhấn "Lưu buổi học" để ghi nhận.`, 'success');
  }
}

function startStudyTimer() {
  if (appState.timer.running) return;
  if (appState.timer.remainingSeconds <= 0) {
    appState.timer.remainingSeconds = appState.timer.modeMinutes * 60;
  }
  appState.timer.subject = dom['study-timer-subject'].value || '';
  appState.timer.running = true;
  appState.timer.endTimestamp = Date.now() + appState.timer.remainingSeconds * 1000;
  if (appState.timer.intervalId) {
    window.clearInterval(appState.timer.intervalId);
  }
  appState.timer.intervalId = window.setInterval(syncStudyTimerFromClock, 250);
  StorageService.saveTimerState(appState.timer);
  updateTimerDisplay();
  showToast('Đã bắt đầu bộ đếm học tập.', 'info');
}

function pauseStudyTimer(silent = false) {
  if (appState.timer.running && appState.timer.endTimestamp) {
    const diffMs = appState.timer.endTimestamp - Date.now();
    appState.timer.remainingSeconds = Math.max(0, Math.ceil(diffMs / 1000));
  }
  appState.timer.running = false;
  appState.timer.endTimestamp = null;
  if (appState.timer.intervalId) {
    window.clearInterval(appState.timer.intervalId);
    appState.timer.intervalId = null;
  }
  StorageService.saveTimerState(appState.timer);
  updateTimerDisplay();
  if (!silent) {
    showToast('Đã tạm dừng đồng hồ (thời gian đã học vẫn được giữ lại).', 'info');
  }
}

function applyResetStudyTimer(minutes) {
  if (appState.timer.running) {
    pauseStudyTimer(true);
  }
  const targetMins = STUDY_MODES.includes(minutes) ? minutes : appState.timer.modeMinutes;
  appState.timer.modeMinutes = targetMins;
  appState.timer.remainingSeconds = targetMins * 60;
  appState.timer.endTimestamp = null;
  appState.timer.subject = dom['study-timer-subject'] ? (dom['study-timer-subject'].value || '') : '';
  StorageService.saveTimerState(appState.timer);
  updateStudyModeButtonsUI();
  updateTimerDisplay();
}

function requestResetOrChangeMode(targetMins, labelText) {
  if (appState.timer.running) {
    syncStudyTimerFromClock();
  }
  const elapsed = getTimerElapsedSeconds();
  if (elapsed >= 60) {
    openConfirmModal({
      title: labelText,
      message: `Bạn đang có ${Math.floor(elapsed / 60)} phút học chưa lưu. Nếu tiếp tục, thời gian chưa lưu này sẽ bị đặt lại về 0.`,
      acceptLabel: 'Tiếp tục đặt lại',
      onConfirm: () => {
        applyResetStudyTimer(targetMins);
        showToast('Đã đặt lại bộ đếm học tập.', 'info');
      }
    });
    return;
  }
  applyResetStudyTimer(targetMins);
}

function restoreStudyTimer() {
  const saved = StorageService.loadTimerState();
  if (!saved) {
    applyResetStudyTimer(30);
    return;
  }

  appState.timer.modeMinutes = saved.modeMinutes;
  appState.timer.subject = typeof saved.subject === 'string' ? saved.subject : '';
  if (appState.timer.subject && Array.from(dom['study-timer-subject'].options).some((o) => o.value === appState.timer.subject)) {
    dom['study-timer-subject'].value = appState.timer.subject;
  }

  if (saved.running && saved.endTimestamp) {
    const diffMs = saved.endTimestamp - Date.now();
    const nextSec = Math.max(0, Math.ceil(diffMs / 1000));
    if (nextSec > 0) {
      appState.timer.remainingSeconds = nextSec;
      appState.timer.running = true;
      appState.timer.endTimestamp = saved.endTimestamp;
      appState.timer.intervalId = window.setInterval(syncStudyTimerFromClock, 250);
    } else {
      appState.timer.remainingSeconds = 0;
      appState.timer.running = false;
      appState.timer.endTimestamp = null;
      StorageService.saveTimerState(appState.timer);
      showToast(`Bộ đếm ${saved.modeMinutes} phút đã kết thúc trong lúc đóng trang. Nhấn "Lưu buổi học" nếu bạn muốn ghi nhật ký.`, 'info');
    }
  } else {
    appState.timer.remainingSeconds = Math.min(saved.modeMinutes * 60, saved.remainingSeconds);
    appState.timer.running = false;
    appState.timer.endTimestamp = null;
  }

  updateStudyModeButtonsUI();
  updateTimerDisplay();
}

function populateSubjectSelects() {
  const selects = [dom['study-timer-subject'], dom['study-log-subject']];
  const subjects = appState.data.study.subjects;

  selects.forEach((sel, index) => {
    if (!sel) return;
    const prev = sel.value || (index === 0 ? appState.timer.subject : '');
    clearElement(sel);
    const defaultOpt = createEl('option', '', index === 0 ? '-- Chọn hoặc thêm môn học --' : '-- Chọn môn --');
    defaultOpt.value = '';
    sel.appendChild(defaultOpt);

    subjects.forEach((sub) => {
      const opt = createEl('option', '', sub.name);
      opt.value = sub.name;
      sel.appendChild(opt);
    });

    if (prev && subjects.some((s) => s.name === prev)) {
      sel.value = prev;
    }
  });
}

function renderStudySubjects() {
  populateSubjectSelects();
  const container = dom['study-subject-list'];
  const subjects = appState.data.study.subjects;
  const logs = appState.data.study.logs;

  if (subjects.length === 0) {
    renderEmptyState(container, 'Chưa có môn học nào. Hãy thêm môn học đầu tiên.');
    return;
  }

  clearElement(container);
  subjects.forEach((sub) => {
    const studiedMins = logs
      .filter((l) => l.subject === sub.name)
      .reduce((sum, l) => sum + Number(l.minutes || 0), 0);

    const card = createEl('article', 'item-card');
    card.dataset.id = sub.id;

    const main = createEl('div', 'item-main');
    main.appendChild(createEl('div', 'item-title', sub.name));
    const meta = createEl('div', 'item-meta');
    meta.appendChild(createEl('span', 'badge badge-accent', `Đã học: ${studiedMins} phút`));
    if (sub.targetHours) {
      meta.appendChild(createEl('span', 'badge', `Mục tiêu: ${sub.targetHours} giờ`));
    }
    main.appendChild(meta);

    const actions = createEl('div', 'item-actions');
    const btnDel = createEl('button', 'btn btn-danger', 'Xóa');
    btnDel.type = 'button';
    btnDel.dataset.action = 'delete-subject';
    actions.appendChild(btnDel);

    card.append(main, actions);
    container.appendChild(card);
  });
}

function renderStudyLogs() {
  const container = dom['study-log-list'];
  const logs = appState.data.study.logs;
  const totalMins = logs.reduce((sum, l) => sum + Number(l.minutes || 0), 0);
  dom['study-stats-summary'].textContent = `Tổng thời gian đã học: ${totalMins} phút (${logs.length} buổi)`;

  if (logs.length === 0) {
    renderEmptyState(container, 'Chưa có buổi học nào được ghi nhận.');
    return;
  }

  clearElement(container);
  logs.forEach((log) => {
    const card = createEl('article', 'item-card');
    card.dataset.id = log.id;

    const main = createEl('div', 'item-main');
    main.appendChild(createEl('div', 'item-title', `${log.subject} (${log.minutes} phút)`));
    main.appendChild(createEl('div', 'item-body', log.summary));
    const meta = createEl('div', 'item-meta');
    meta.appendChild(createEl('span', 'badge', formatDateVI(log.date)));
    main.appendChild(meta);

    const actions = createEl('div', 'item-actions');
    const btnDel = createEl('button', 'btn btn-danger', 'Xóa');
    btnDel.type = 'button';
    btnDel.dataset.action = 'delete-log';
    actions.appendChild(btnDel);

    card.append(main, actions);
    container.appendChild(card);
  });
}

function renderStudyNotes() {
  const container = dom['study-note-list'];
  const notes = appState.data.study.notes;

  if (notes.length === 0) {
    renderEmptyState(container, 'Chưa có ghi chú kiến thức nào.');
    return;
  }

  clearElement(container);
  notes.forEach((note) => {
    const card = createEl('article', 'item-card');
    card.dataset.id = note.id;

    const main = createEl('div', 'item-main');
    main.appendChild(createEl('div', 'item-title', note.title));
    if (note.subject) {
      const meta = createEl('div', 'item-meta');
      meta.appendChild(createEl('span', 'badge badge-accent', note.subject));
      main.appendChild(meta);
    }
    main.appendChild(createEl('div', 'item-body', note.content));

    const actions = createEl('div', 'item-actions');
    const btnEdit = createEl('button', 'btn btn-secondary', 'Sửa');
    btnEdit.type = 'button';
    btnEdit.dataset.action = 'edit-note';

    const btnDel = createEl('button', 'btn btn-danger', 'Xóa');
    btnDel.type = 'button';
    btnDel.dataset.action = 'delete-note';

    actions.append(btnEdit, btnDel);
    card.append(main, actions);
    container.appendChild(card);
  });
}

function initStudy() {
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && appState.timer.running) {
      syncStudyTimerFromClock();
    }
  });

  dom['study-timer-subject'].addEventListener('change', () => {
    appState.timer.subject = dom['study-timer-subject'].value || '';
    StorageService.saveTimerState(appState.timer);
  });

  dom.studyModeButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const mins = Number(btn.dataset.studyMode);
      if (mins === appState.timer.modeMinutes) return;
      requestResetOrChangeMode(mins, 'Đổi chế độ thời gian học');
    });
  });

  dom['study-timer-start'].addEventListener('click', startStudyTimer);
  dom['study-timer-pause'].addEventListener('click', () => pauseStudyTimer(false));
  dom['study-timer-reset'].addEventListener('click', () => {
    requestResetOrChangeMode(appState.timer.modeMinutes, 'Đặt lại đồng hồ học');
  });

  dom['study-timer-complete'].addEventListener('click', () => {
    if (appState.timer.isSavingSession) return;
    appState.timer.isSavingSession = true;

    try {
      if (appState.timer.running) {
        syncStudyTimerFromClock();
        pauseStudyTimer(true);
      }

      const elapsedSeconds = getTimerElapsedSeconds();
      const minutesStudied = Math.floor(elapsedSeconds / 60);
      if (minutesStudied < 1) {
        showToast('Thời gian học thực tế chưa đủ 1 phút hoàn chỉnh để lưu.', 'error');
        return;
      }

      const subject = dom['study-timer-subject'].value || 'Tự học tổng hợp';
      const ok = commitDataChange(
        (data) => {
          data.study.logs.unshift({
            id: generateId('slog'),
            subject,
            minutes: minutesStudied,
            summary: `Hoàn thành theo chế độ ${appState.timer.modeMinutes} phút`,
            date: getTodayISO()
          });
        },
        () => {
          renderStudyLogs();
          renderStudySubjects();
        },
        `Đã lưu buổi học ${minutesStudied} phút (${subject}).`
      );

      if (ok) {
        applyResetStudyTimer(appState.timer.modeMinutes);
      }
    } finally {
      appState.timer.isSavingSession = false;
    }
  });

  dom['study-subject-form'].addEventListener('submit', (e) => {
    e.preventDefault();
    const name = dom['study-subject-name'].value.trim();
    if (!name) {
      showToast('Vui lòng nhập tên môn học.', 'error');
      return;
    }
    if (appState.data.study.subjects.some((s) => s.name.toLowerCase() === name.toLowerCase())) {
      showToast('Môn học này đã tồn tại.', 'error');
      return;
    }

    const rawTarget = dom['study-subject-target'].value.trim();
    let targetHours = null;
    if (rawTarget !== '') {
      targetHours = parsePositiveNumber(rawTarget);
      if (targetHours === null) {
        showToast('Mục tiêu giờ học phải lớn hơn 0.', 'error');
        return;
      }
    }

    const ok = commitDataChange(
      (data) => {
        data.study.subjects.push({
          id: generateId('sub'),
          name,
          targetHours
        });
      },
      renderStudySubjects,
      'Đã thêm môn học mới.'
    );
    if (ok) {
      dom['study-subject-form'].reset();
    }
  });

  dom['study-subject-list'].addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-action="delete-subject"]');
    if (!btn) return;
    const id = btn.closest('.item-card').dataset.id;
    openConfirmModal({
      title: 'Xóa môn học',
      message: 'Xóa môn học khỏi danh sách? (Nhật ký đã ghi vẫn được giữ lại).',
      acceptLabel: 'Xóa',
      onConfirm: () => {
        commitDataChange(
          (data) => {
            data.study.subjects = data.study.subjects.filter((s) => s.id !== id);
          },
          renderStudySubjects,
          'Đã xóa môn học.',
          'info'
        );
      }
    });
  });

  dom['study-log-form'].addEventListener('submit', (e) => {
    e.preventDefault();
    const subject = dom['study-log-subject'].value;
    const minutes = parsePositiveNumber(dom['study-log-minutes'].value);
    const summary = dom['study-log-summary'].value.trim();

    if (!subject) {
      showToast('Vui lòng chọn môn học.', 'error');
      return;
    }
    if (minutes === null || Math.floor(minutes) < 1) {
      showToast('Số phút học phải từ 1 phút trở lên.', 'error');
      return;
    }
    if (!summary) {
      showToast('Vui lòng nhập tóm tắt nội dung đã học.', 'error');
      return;
    }

    const ok = commitDataChange(
      (data) => {
        data.study.logs.unshift({
          id: generateId('slog'),
          subject,
          minutes: Math.floor(minutes),
          summary,
          date: getTodayISO()
        });
      },
      () => {
        renderStudyLogs();
        renderStudySubjects();
      },
      'Đã ghi nhật ký học tập.'
    );
    if (ok) {
      dom['study-log-form'].reset();
    }
  });

  dom['study-log-list'].addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-action="delete-log"]');
    if (!btn) return;
    const id = btn.closest('.item-card').dataset.id;
    openConfirmModal({
      title: 'Xóa nhật ký học tập',
      message: 'Bạn có chắc muốn xóa bản ghi buổi học này?',
      acceptLabel: 'Xóa',
      onConfirm: () => {
        commitDataChange(
          (data) => {
            data.study.logs = data.study.logs.filter((l) => l.id !== id);
          },
          () => {
            renderStudyLogs();
            renderStudySubjects();
          },
          'Đã xóa nhật ký học tập.',
          'info'
        );
      }
    });
  });

  dom['study-note-form'].addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && appState.editing.studyNoteId) {
      e.preventDefault();
      cancelEditMode('studyNote');
    }
  });

  dom['study-note-form'].addEventListener('submit', (e) => {
    e.preventDefault();
    const title = dom['study-note-title'].value.trim();
    const subject = dom['study-note-subject'].value.trim();
    const content = dom['study-note-content'].value.trim();

    if (!title || !content) {
      showToast('Vui lòng nhập đầy đủ tiêu đề và nội dung ghi chú.', 'error');
      return;
    }

    const editId = appState.editing.studyNoteId;
    const ok = commitDataChange(
      (data) => {
        if (editId) {
          const target = data.study.notes.find((n) => n.id === editId);
          if (target) {
            target.title = title;
            target.subject = subject;
            target.content = content;
          }
        } else {
          data.study.notes.unshift({
            id: generateId('snote'),
            title,
            subject,
            content,
            createdAt: new Date().toISOString()
          });
        }
      },
      renderStudyNotes,
      editId ? 'Đã cập nhật ghi chú.' : 'Đã lưu ghi chú kiến thức.'
    );

    if (ok) {
      appState.editing.studyNoteId = null;
      dom['study-note-submit'].textContent = 'Lưu ghi chú';
      dom['study-note-form'].reset();
    }
  });

  dom['study-note-list'].addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const id = btn.closest('.item-card').dataset.id;
    const action = btn.dataset.action;

    if (action === 'edit-note') {
      const note = appState.data.study.notes.find((n) => n.id === id);
      if (!note) return;
      appState.editing.studyNoteId = id;
      dom['study-note-title'].value = note.title;
      dom['study-note-subject'].value = note.subject || '';
      dom['study-note-content'].value = note.content;
      dom['study-note-submit'].textContent = 'Cập nhật ghi chú';
      dom['study-note-title'].focus();
    } else if (action === 'delete-note') {
      openConfirmModal({
        title: 'Xóa ghi chú',
        message: 'Bạn có chắc muốn xóa ghi chú kiến thức này?',
        acceptLabel: 'Xóa',
        onConfirm: () => {
          const ok = commitDataChange(
            (data) => {
              data.study.notes = data.study.notes.filter((n) => n.id !== id);
            },
            renderStudyNotes,
            'Đã xóa ghi chú.',
            'info'
          );
          if (ok && appState.editing.studyNoteId === id) {
            cancelEditMode('studyNote', true);
          }
        }
      });
    }
  });
}

/* ==========================================================================
   11. MECHANICAL (LỘ TRÌNH, SỔ TAY, TỪ VỰNG KỸ THUẬT, QUIZ TỰ ĐÁNH GIÁ)
   ========================================================================== */
function renderMechanicalTopics() {
  const container = dom['mech-topic-list'];
  const filter = dom['mech-track-filter'].value;
  const items = appState.data.mechanical.topics.filter((t) => filter === 'all' || t.track === filter);

  if (items.length === 0) {
    renderEmptyState(container, 'Chưa có chủ đề kỹ thuật nào trong mục lọc này.');
    return;
  }

  const statusText = {
    todo: 'Chưa học',
    learning: 'Đang thực hành',
    verified: 'Đã kiểm chứng thực tế'
  };
  const statusClass = {
    todo: 'badge',
    learning: 'badge-warning',
    verified: 'badge-success'
  };

  clearElement(container);
  items.forEach((topic) => {
    const card = createEl('article', 'item-card');
    card.dataset.id = topic.id;

    const main = createEl('div', 'item-main');
    main.appendChild(createEl('div', 'item-title', topic.title));
    const meta = createEl('div', 'item-meta');
    meta.appendChild(createEl('span', 'badge badge-accent', topic.track));
    meta.appendChild(createEl('span', `badge ${statusClass[topic.status] || 'badge'}`, statusText[topic.status] || 'Chưa học'));
    main.appendChild(meta);

    const actions = createEl('div', 'item-actions');
    const btnCycle = createEl('button', 'btn btn-secondary', 'Đổi trạng thái');
    btnCycle.type = 'button';
    btnCycle.dataset.action = 'cycle-topic';

    const btnDel = createEl('button', 'btn btn-danger', 'Xóa');
    btnDel.type = 'button';
    btnDel.dataset.action = 'delete-topic';

    actions.append(btnCycle, btnDel);
    card.append(main, actions);
    container.appendChild(card);
  });
}

function renderMechanicalNotes() {
  const container = dom['mech-note-list'];
  const notes = appState.data.mechanical.notes;

  if (notes.length === 0) {
    renderEmptyState(container, 'Sổ tay nghề nghiệp đang trống.');
    return;
  }

  clearElement(container);
  notes.forEach((note) => {
    const card = createEl('article', 'item-card');
    card.dataset.id = note.id;

    const main = createEl('div', 'item-main');
    main.appendChild(createEl('div', 'item-title', note.title));
    main.appendChild(createEl('div', 'item-body', note.content));

    const actions = createEl('div', 'item-actions');
    const btnEdit = createEl('button', 'btn btn-secondary', 'Sửa');
    btnEdit.type = 'button';
    btnEdit.dataset.action = 'edit-mnote';

    const btnDel = createEl('button', 'btn btn-danger', 'Xóa');
    btnDel.type = 'button';
    btnDel.dataset.action = 'delete-mnote';

    actions.append(btnEdit, btnDel);
    card.append(main, actions);
    container.appendChild(card);
  });
}

function renderMechanicalVocab() {
  const container = dom['mech-vocab-list'];
  const list = appState.data.mechanical.vocab;

  if (list.length === 0) {
    renderEmptyState(container, 'Chưa có thuật ngữ kỹ thuật nào.');
    return;
  }

  clearElement(container);
  list.forEach((item) => {
    const card = createEl('article', 'item-card');
    card.dataset.id = item.id;

    const main = createEl('div', 'item-main');
    main.appendChild(createEl('div', 'item-title', `${item.term} — ${item.meaning}`));
    if (item.note) {
      main.appendChild(createEl('div', 'item-body', item.note));
    }

    const actions = createEl('div', 'item-actions');
    const btnDel = createEl('button', 'btn btn-danger', 'Xóa');
    btnDel.type = 'button';
    btnDel.dataset.action = 'delete-mvocab';
    actions.appendChild(btnDel);

    card.append(main, actions);
    container.appendChild(card);
  });
}

function renderMechanicalQuizzes() {
  const container = dom['mech-quiz-list'];
  const quizzes = appState.data.mechanical.quizzes;
  const history = appState.data.mechanical.quizHistory;

  if (history.length > 0) {
    const last = history[0];
    dom['mech-quiz-score'].textContent = `Tự kiểm tra gần nhất: ${last.correct}/${last.total} câu đạt`;
  } else {
    dom['mech-quiz-score'].textContent = 'Chưa có lượt kiểm tra';
  }

  if (quizzes.length === 0) {
    renderEmptyState(container, 'Chưa có câu hỏi kiểm tra nào. Hãy tự thêm câu hỏi để ôn tập.');
    return;
  }

  clearElement(container);
  quizzes.forEach((q, idx) => {
    const card = createEl('article', 'item-card');
    card.dataset.id = q.id;

    const main = createEl('div', 'item-main');
    main.appendChild(createEl('div', 'item-title', `Câu ${idx + 1}: ${q.question}`));
    main.appendChild(createEl('div', 'item-body', `Đáp án chuẩn: ${q.answer}`));

    const actions = createEl('div', 'item-actions');
    const btnDel = createEl('button', 'btn btn-danger', 'Xóa');
    btnDel.type = 'button';
    btnDel.dataset.action = 'delete-mquiz';
    actions.appendChild(btnDel);

    card.append(main, actions);
    container.appendChild(card);
  });
}

function renderQuizRunnerStep() {
  const runner = dom['mech-quiz-runner'];
  const session = appState.quizSession;

  if (!session.active) {
    runner.hidden = true;
    clearElement(runner);
    return;
  }

  runner.hidden = false;
  clearElement(runner);

  if (session.index >= session.items.length) {
    const total = session.items.length;
    const resultTitle = createEl('div', 'item-title', `Kết quả tự kiểm tra lý thuyết: ${session.correct}/${total} câu đạt`);
    const note = createEl(
      'div',
      'item-body',
      'Cảnh báo: Đây là bài tự đối chiếu lý thuyết, không thay thế chứng minh thực hành hoặc đạt trình độ tay nghề ngoài công trường.'
    );
    const btnClose = createEl('button', 'btn btn-secondary', 'Đóng bài kiểm tra');
    btnClose.type = 'button';
    btnClose.addEventListener('click', () => {
      session.active = false;
      renderQuizRunnerStep();
    });
    runner.append(resultTitle, note, btnClose);
    return;
  }

  const currentQ = session.items[session.index];
  runner.appendChild(createEl('div', 'item-meta', `Chế độ tự kiểm tra — Câu ${session.index + 1} / ${session.items.length}`));
  runner.appendChild(createEl('div', 'item-title', currentQ.question));

  const answerInput = createEl('input');
  answerInput.type = 'text';
  answerInput.placeholder = 'Nhập câu trả lời của bạn để đối chiếu...';

  const revealBox = createEl('div', 'item-body', '');
  revealBox.hidden = true;

  const actions = createEl('div', 'item-actions');
  const btnCheck = createEl('button', 'btn btn-primary', 'Đối chiếu đáp án');
  btnCheck.type = 'button';

  const btnRight = createEl('button', 'btn btn-success', 'Xác nhận Đạt');
  btnRight.type = 'button';
  btnRight.hidden = true;

  const btnWrong = createEl('button', 'btn btn-danger', 'Xác nhận Chưa đạt');
  btnWrong.type = 'button';
  btnWrong.hidden = true;

  btnCheck.addEventListener('click', () => {
    const userNorm = normalizeAnswer(answerInput.value);
    const expectedNorm = normalizeAnswer(currentQ.answer);
    let hint = 'Hãy tự đối chiếu ý chính với đáp án chuẩn bên dưới:';
    if (userNorm && userNorm === expectedNorm) {
      hint = 'Gợi ý: Câu trả lời khớp hoàn toàn với đáp án chuẩn.';
    } else if (!userNorm) {
      hint = 'Bạn chưa nhập câu trả lời. Đáp án chuẩn:';
    }
    revealBox.textContent = `${hint}\nĐáp án chuẩn: ${currentQ.answer}`;
    revealBox.hidden = false;
    btnCheck.hidden = true;
    btnRight.hidden = false;
    btnWrong.hidden = false;
  });

  const advance = (isRight) => {
    if (isRight) session.correct += 1;
    session.index += 1;
    if (session.index >= session.items.length) {
      commitDataChange(
        (data) => {
          data.mechanical.quizHistory.unshift({
            id: generateId('qhist'),
            correct: session.correct,
            total: session.items.length,
            date: getTodayISO()
          });
        },
        renderMechanicalQuizzes
      );
    }
    renderQuizRunnerStep();
  };

  btnRight.addEventListener('click', () => advance(true));
  btnWrong.addEventListener('click', () => advance(false));

  actions.append(btnCheck, btnRight, btnWrong);
  runner.append(answerInput, revealBox, actions);
}

function initMechanical() {
  dom['mech-track-filter'].addEventListener('change', renderMechanicalTopics);

  dom['mech-topic-form'].addEventListener('submit', (e) => {
    e.preventDefault();
    const title = dom['mech-topic-title'].value.trim();
    if (!title) {
      showToast('Vui lòng nhập tên bài hoặc kỹ năng.', 'error');
      return;
    }
    const track = dom['mech-topic-track'].value;
    const status = dom['mech-topic-status'].value;

    const ok = commitDataChange(
      (data) => {
        data.mechanical.topics.unshift({
          id: generateId('mtop'),
          track,
          status,
          title
        });
      },
      renderMechanicalTopics,
      'Đã thêm chủ đề kỹ thuật.'
    );
    if (ok) {
      dom['mech-topic-form'].reset();
    }
  });

  dom['mech-topic-list'].addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const id = btn.closest('.item-card').dataset.id;
    const action = btn.dataset.action;

    if (action === 'cycle-topic') {
      const current = appState.data.mechanical.topics.find((t) => t.id === id);
      if (!current) return;
      const order = ['todo', 'learning', 'verified'];
      const next = order[(order.indexOf(current.status) + 1) % order.length];
      commitDataChange(
        (data) => {
          const topic = data.mechanical.topics.find((t) => t.id === id);
          if (topic) topic.status = next;
        },
        renderMechanicalTopics,
        'Đã cập nhật trạng thái kỹ năng.',
        'info'
      );
    } else if (action === 'delete-topic') {
      openConfirmModal({
        title: 'Xóa chủ đề nghề nghiệp',
        message: 'Bạn có chắc muốn xóa chủ đề này khỏi lộ trình?',
        acceptLabel: 'Xóa',
        onConfirm: () => {
          commitDataChange(
            (data) => {
              data.mechanical.topics = data.mechanical.topics.filter((t) => t.id !== id);
            },
            renderMechanicalTopics,
            'Đã xóa chủ đề kỹ thuật.',
            'info'
          );
        }
      });
    }
  });

  dom['mech-note-form'].addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && appState.editing.mechNoteId) {
      e.preventDefault();
      cancelEditMode('mechNote');
    }
  });

  dom['mech-note-form'].addEventListener('submit', (e) => {
    e.preventDefault();
    const title = dom['mech-note-title'].value.trim();
    const content = dom['mech-note-content'].value.trim();
    if (!title || !content) {
      showToast('Vui lòng nhập đủ tiêu đề và chi tiết kỹ thuật.', 'error');
      return;
    }

    const editId = appState.editing.mechNoteId;
    const ok = commitDataChange(
      (data) => {
        if (editId) {
          const note = data.mechanical.notes.find((n) => n.id === editId);
          if (note) {
            note.title = title;
            note.content = content;
          }
        } else {
          data.mechanical.notes.unshift({
            id: generateId('mnote'),
            title,
            content
          });
        }
      },
      renderMechanicalNotes,
      editId ? 'Đã cập nhật sổ tay nghề nghiệp.' : 'Đã lưu vào sổ tay nghề nghiệp.'
    );

    if (ok) {
      appState.editing.mechNoteId = null;
      dom['mech-note-submit'].textContent = 'Lưu vào sổ tay';
      dom['mech-note-form'].reset();
    }
  });

  dom['mech-note-list'].addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const id = btn.closest('.item-card').dataset.id;
    const action = btn.dataset.action;

    if (action === 'edit-mnote') {
      const note = appState.data.mechanical.notes.find((n) => n.id === id);
      if (!note) return;
      appState.editing.mechNoteId = id;
      dom['mech-note-title'].value = note.title;
      dom['mech-note-content'].value = note.content;
      dom['mech-note-submit'].textContent = 'Cập nhật sổ tay';
      dom['mech-note-title'].focus();
    } else if (action === 'delete-mnote') {
      openConfirmModal({
        title: 'Xóa ghi chú nghề nghiệp',
        message: 'Bạn có chắc muốn xóa ghi chú này khỏi sổ tay?',
        acceptLabel: 'Xóa',
        onConfirm: () => {
          const ok = commitDataChange(
            (data) => {
              data.mechanical.notes = data.mechanical.notes.filter((n) => n.id !== id);
            },
            renderMechanicalNotes,
            'Đã xóa ghi chú nghề nghiệp.',
            'info'
          );
          if (ok && appState.editing.mechNoteId === id) {
            cancelEditMode('mechNote', true);
          }
        }
      });
    }
  });

  dom['mech-vocab-form'].addEventListener('submit', (e) => {
    e.preventDefault();
    const term = dom['mech-vocab-term'].value.trim();
    const meaning = dom['mech-vocab-meaning'].value.trim();
    const note = dom['mech-vocab-note'].value.trim();
    if (!term || !meaning) {
      showToast('Vui lòng nhập thuật ngữ và nghĩa kỹ thuật.', 'error');
      return;
    }

    const ok = commitDataChange(
      (data) => {
        data.mechanical.vocab.unshift({
          id: generateId('mvoc'),
          term,
          meaning,
          note
        });
      },
      renderMechanicalVocab,
      'Đã lưu thuật ngữ kỹ thuật.'
    );
    if (ok) {
      dom['mech-vocab-form'].reset();
    }
  });

  dom['mech-vocab-list'].addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-action="delete-mvocab"]');
    if (!btn) return;
    const id = btn.closest('.item-card').dataset.id;
    openConfirmModal({
      title: 'Xóa thuật ngữ',
      message: 'Bạn có chắc muốn xóa thuật ngữ kỹ thuật này?',
      acceptLabel: 'Xóa',
      onConfirm: () => {
        commitDataChange(
          (data) => {
            data.mechanical.vocab = data.mechanical.vocab.filter((v) => v.id !== id);
          },
          renderMechanicalVocab,
          'Đã xóa thuật ngữ.',
          'info'
        );
      }
    });
  });

  dom['mech-quiz-form'].addEventListener('submit', (e) => {
    e.preventDefault();
    const question = dom['mech-quiz-question'].value.trim();
    const answer = dom['mech-quiz-answer'].value.trim();
    if (!question || !answer) {
      showToast('Vui lòng nhập đầy đủ câu hỏi và đáp án chuẩn.', 'error');
      return;
    }

    const ok = commitDataChange(
      (data) => {
        data.mechanical.quizzes.unshift({
          id: generateId('mquiz'),
          question,
          answer
        });
      },
      renderMechanicalQuizzes,
      'Đã thêm câu hỏi kiểm tra.'
    );
    if (ok) {
      dom['mech-quiz-form'].reset();
    }
  });

  dom['mech-quiz-start-btn'].addEventListener('click', () => {
    const list = appState.data.mechanical.quizzes;
    if (list.length === 0) {
      showToast('Chưa có câu hỏi nào để kiểm tra.', 'error');
      return;
    }
    appState.quizSession = {
      active: true,
      index: 0,
      correct: 0,
      items: list.slice()
    };
    renderQuizRunnerStep();
  });

  dom['mech-quiz-list'].addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-action="delete-mquiz"]');
    if (!btn) return;
    const id = btn.closest('.item-card').dataset.id;
    openConfirmModal({
      title: 'Xóa câu hỏi kiểm tra',
      message: 'Bạn có chắc muốn xóa câu hỏi này?',
      acceptLabel: 'Xóa',
      onConfirm: () => {
        commitDataChange(
          (data) => {
            data.mechanical.quizzes = data.mechanical.quizzes.filter((q) => q.id !== id);
          },
          renderMechanicalQuizzes,
          'Đã xóa câu hỏi.',
          'info'
        );
      }
    });
  });
}

/* ==========================================================================
   12. ENGLISH (TỪ VỰNG, TÌM KIẾM, LỌC, ĐÁNH DẤU ĐÃ HỌC, WEB SPEECH API)
   ========================================================================== */
function isSpeechSupported() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof window.SpeechSynthesisUtterance === 'function';
}

function speakEnglishWord(text) {
  if (!isSpeechSupported()) {
    showToast('Trình duyệt hiện tại không hỗ trợ phát âm Web Speech API.', 'error');
    return;
  }
  try {
    window.speechSynthesis.cancel();
    const utter = new window.SpeechSynthesisUtterance(text);
    utter.lang = 'en-US';
    utter.rate = 0.9;
    utter.onerror = () => {
      showToast('Không thể phát âm (kiểm tra gói giọng nói tiếng Anh trên máy).', 'error');
    };
    window.speechSynthesis.speak(utter);
  } catch (err) {
    showToast('Lỗi khi gọi bộ phát âm của trình duyệt.', 'error');
  }
}

function renderEnglishVocab() {
  const all = appState.data.english.vocab;
  const masteredCount = all.filter((v) => v.mastered).length;
  dom['eng-stats-summary'].textContent = `${masteredCount} / ${all.length} từ đã thuộc`;

  const query = dom['eng-search-input'].value.trim().toLowerCase();
  const statusFilter = dom['eng-filter-status'].value;

  const filtered = all.filter((item) => {
    const matchesQuery = !query ||
      item.word.toLowerCase().includes(query) ||
      item.meaning.toLowerCase().includes(query);
    const matchesStatus = statusFilter === 'all' ||
      (statusFilter === 'mastered' && item.mastered) ||
      (statusFilter === 'learning' && !item.mastered);
    return matchesQuery && matchesStatus;
  });

  const container = dom['eng-vocab-list'];
  if (filtered.length === 0) {
    renderEmptyState(container, all.length === 0 ? 'Kho từ vựng đang trống. Hãy thêm từ đầu tiên.' : 'Không tìm thấy từ phù hợp.');
    return;
  }

  const ttsAvailable = isSpeechSupported();
  clearElement(container);

  filtered.forEach((item) => {
    const card = createEl('article', 'item-card');
    card.dataset.id = item.id;

    const main = createEl('div', 'item-main');
    const titleText = item.phonetic ? `${item.word} (${item.phonetic})` : item.word;
    main.appendChild(createEl('div', 'item-title', titleText));
    main.appendChild(createEl('div', 'item-body', `Nghĩa: ${item.meaning}`));
    if (item.example) {
      main.appendChild(createEl('div', 'item-body', `Ví dụ: ${item.example}`));
    }
    const meta = createEl('div', 'item-meta');
    meta.appendChild(createEl('span', `badge ${item.mastered ? 'badge-success' : 'badge-warning'}`, item.mastered ? 'Đã thuộc' : 'Đang học'));
    main.appendChild(meta);

    const actions = createEl('div', 'item-actions');
    const btnSpeak = createEl('button', 'btn btn-secondary', 'Phát âm');
    btnSpeak.type = 'button';
    btnSpeak.dataset.action = 'speak-word';
    if (!ttsAvailable) {
      btnSpeak.disabled = true;
    }

    const btnToggle = createEl('button', 'btn btn-success', item.mastered ? 'Học lại' : 'Đã thuộc');
    btnToggle.type = 'button';
    btnToggle.dataset.action = 'toggle-eng';

    const btnDel = createEl('button', 'btn btn-danger', 'Xóa');
    btnDel.type = 'button';
    btnDel.dataset.action = 'delete-eng';

    actions.append(btnSpeak, btnToggle, btnDel);
    card.append(main, actions);
    container.appendChild(card);
  });
}

function initEnglish() {
  if (isSpeechSupported()) {
    dom['eng-tts-status'].textContent = 'Trình duyệt hỗ trợ phát âm tiếng Anh (Web Speech API).';
  } else {
    dom['eng-tts-status'].textContent = 'Trình duyệt này không hỗ trợ Web Speech API; các chức năng lưu và học từ vẫn hoạt động bình thường.';
  }

  dom['eng-vocab-form'].addEventListener('submit', (e) => {
    e.preventDefault();
    const word = dom['eng-word'].value.trim();
    const phonetic = dom['eng-phonetic'].value.trim();
    const meaning = dom['eng-meaning'].value.trim();
    const example = dom['eng-example'].value.trim();

    if (!word || !meaning) {
      showToast('Vui lòng nhập từ tiếng Anh và nghĩa tiếng Việt.', 'error');
      return;
    }

    const ok = commitDataChange(
      (data) => {
        data.english.vocab.unshift({
          id: generateId('eng'),
          word,
          phonetic,
          meaning,
          example,
          mastered: false
        });
      },
      renderEnglishVocab,
      'Đã lưu từ vựng tiếng Anh.'
    );
    if (ok) {
      dom['eng-vocab-form'].reset();
    }
  });

  dom['eng-search-input'].addEventListener('input', renderEnglishVocab);
  dom['eng-filter-status'].addEventListener('change', renderEnglishVocab);

  dom['eng-vocab-list'].addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const id = btn.closest('.item-card').dataset.id;
    const action = btn.dataset.action;

    if (action === 'speak-word') {
      const item = appState.data.english.vocab.find((v) => v.id === id);
      if (item) speakEnglishWord(item.word);
    } else if (action === 'toggle-eng') {
      const current = appState.data.english.vocab.find((v) => v.id === id);
      if (!current) return;
      const nextMastered = !current.mastered;
      commitDataChange(
        (data) => {
          const item = data.english.vocab.find((v) => v.id === id);
          if (item) item.mastered = nextMastered;
        },
        renderEnglishVocab,
        nextMastered ? 'Đã đánh dấu thuộc từ.' : 'Đã chuyển về đang học.',
        'info'
      );
    } else if (action === 'delete-eng') {
      openConfirmModal({
        title: 'Xóa từ vựng',
        message: 'Bạn có chắc muốn xóa từ vựng này?',
        acceptLabel: 'Xóa',
        onConfirm: () => {
          commitDataChange(
            (data) => {
              data.english.vocab = data.english.vocab.filter((v) => v.id !== id);
            },
            renderEnglishVocab,
            'Đã xóa từ vựng.',
            'info'
          );
        }
      });
    }
  });
}

/* ==========================================================================
   13. FINANCE (THU, CHI, TIẾT KIỆM TÁCH BIỆT, KHOẢN PHẢI TRẢ KHÔNG TÍNH TRÙNG)
   ========================================================================== */
function computeFinanceSummary() {
  const txs = appState.data.finance.transactions;
  let income = 0;
  let expense = 0;
  let saving = 0;

  txs.forEach((tx) => {
    const amt = Number(tx.amount || 0);
    if (!Number.isFinite(amt) || amt <= 0) return;
    if (tx.type === 'income') income += amt;
    else if (tx.type === 'expense') expense += amt;
    else if (tx.type === 'saving') saving += amt;
  });

  return {
    income,
    expense,
    saving,
    netCashflow: income - expense - saving,
    txCount: txs.length
  };
}

function renderFinanceSummary() {
  const sum = computeFinanceSummary();
  dom['fin-total-income'].textContent = formatCurrencyVND(sum.income);
  dom['fin-total-expense'].textContent = formatCurrencyVND(sum.expense);
  dom['fin-total-saving'].textContent = formatCurrencyVND(sum.saving);
  dom['fin-net-cashflow'].textContent = formatCurrencyVND(sum.netCashflow);

  if (sum.txCount === 0) {
    dom['fin-disclaimer-box'].textContent = 'Chưa có giao dịch nào được ghi nhận. Bảng "Khoản phải trả" được theo dõi riêng để tránh tính trùng với giao dịch chi tiêu.';
  } else {
    dom['fin-disclaimer-box'].textContent = `Đang tổng hợp từ ${sum.txCount} giao dịch thực tế. Tiết kiệm và Khoản phải trả được tách riêng khỏi Chi tiêu để tránh tính trùng.`;
  }
}

function renderFinanceTransactions() {
  renderFinanceSummary();
  const container = dom['fin-tx-list'];
  const filter = dom['fin-tx-filter'].value;
  const list = appState.data.finance.transactions.filter((tx) => filter === 'all' || tx.type === filter);

  if (list.length === 0) {
    renderEmptyState(container, 'Chưa có lịch sử giao dịch phù hợp.');
    return;
  }

  const typeLabel = { income: 'Thu nhập', expense: 'Chi tiêu', saving: 'Tiết kiệm / Dự phòng' };
  const typeBadge = { income: 'badge-success', expense: 'badge-danger', saving: 'badge-accent' };

  clearElement(container);
  list.forEach((tx) => {
    const card = createEl('article', 'item-card');
    card.dataset.id = tx.id;

    const main = createEl('div', 'item-main');
    main.appendChild(createEl('div', 'item-title', `${tx.category}: ${formatCurrencyVND(tx.amount)}`));
    if (tx.note) {
      main.appendChild(createEl('div', 'item-body', tx.note));
    }
    const meta = createEl('div', 'item-meta');
    meta.appendChild(createEl('span', `badge ${typeBadge[tx.type] || 'badge'}`, typeLabel[tx.type] || tx.type));
    meta.appendChild(createEl('span', 'badge', formatDateVI(tx.date)));
    main.appendChild(meta);

    const actions = createEl('div', 'item-actions');
    const btnDel = createEl('button', 'btn btn-danger', 'Xóa');
    btnDel.type = 'button';
    btnDel.dataset.action = 'delete-tx';
    actions.appendChild(btnDel);

    card.append(main, actions);
    container.appendChild(card);
  });
}

function renderFinancePayables() {
  const container = dom['fin-payable-list'];
  const list = appState.data.finance.payables;

  if (list.length === 0) {
    renderEmptyState(container, 'Chưa có khoản phải trả nào được ghi nhận.');
    return;
  }

  clearElement(container);
  list.forEach((item) => {
    const remaining = Math.max(0, Number(item.total) - Number(item.paid));
    const card = createEl('article', 'item-card');
    card.dataset.id = item.id;

    const main = createEl('div', 'item-main');
    main.appendChild(createEl('div', 'item-title', item.title));
    main.appendChild(createEl('div', 'item-body', `Tổng phải trả: ${formatCurrencyVND(item.total)} | Đã thực trả: ${formatCurrencyVND(item.paid)} | Còn lại: ${formatCurrencyVND(remaining)}`));

    const meta = createEl('div', 'item-meta');
    meta.appendChild(createEl(
      'span',
      `badge ${item.status === 'verified' ? 'badge-success' : 'badge-warning'}`,
      item.status === 'verified' ? 'Đã xác minh chứng từ' : 'Chưa xác minh đầy đủ'
    ));
    main.appendChild(meta);

    const actions = createEl('div', 'item-actions');
    const btnEdit = createEl('button', 'btn btn-secondary', 'Cập nhật trả');
    btnEdit.type = 'button';
    btnEdit.dataset.action = 'edit-payable';

    const btnVerify = createEl('button', 'btn btn-secondary', item.status === 'verified' ? 'Bỏ xác minh' : 'Xác minh');
    btnVerify.type = 'button';
    btnVerify.dataset.action = 'toggle-payable-status';

    const btnDel = createEl('button', 'btn btn-danger', 'Xóa');
    btnDel.type = 'button';
    btnDel.dataset.action = 'delete-payable';

    actions.append(btnEdit, btnVerify, btnDel);
    card.append(main, actions);
    container.appendChild(card);
  });
}

function initFinance() {
  if (!dom['fin-tx-date'].value) {
    dom['fin-tx-date'].value = getTodayISO();
  }

  dom['fin-tx-form'].addEventListener('submit', (e) => {
    e.preventDefault();
    const type = dom['fin-tx-type'].value;
    const amount = parsePositiveNumber(dom['fin-tx-amount'].value);
    const category = dom['fin-tx-category'].value.trim();
    const date = dom['fin-tx-date'].value;
    const note = dom['fin-tx-note'].value.trim();

    if (amount === null) {
      showToast('Số tiền giao dịch phải là số dương lớn hơn 0.', 'error');
      return;
    }
    if (!category || !date) {
      showToast('Vui lòng nhập danh mục và ngày giao dịch.', 'error');
      return;
    }

    const ok = commitDataChange(
      (data) => {
        data.finance.transactions.unshift({
          id: generateId('tx'),
          type,
          amount: Math.round(amount),
          category,
          date,
          note
        });
      },
      renderFinanceTransactions,
      'Đã lưu giao dịch tài chính.'
    );
    if (ok) {
      dom['fin-tx-form'].reset();
      dom['fin-tx-date'].value = getTodayISO();
    }
  });

  dom['fin-tx-filter'].addEventListener('change', renderFinanceTransactions);

  dom['fin-tx-list'].addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-action="delete-tx"]');
    if (!btn) return;
    const id = btn.closest('.item-card').dataset.id;
    openConfirmModal({
      title: 'Xóa giao dịch',
      message: 'Bạn có chắc muốn xóa giao dịch tài chính này?',
      acceptLabel: 'Xóa',
      onConfirm: () => {
        commitDataChange(
          (data) => {
            data.finance.transactions = data.finance.transactions.filter((t) => t.id !== id);
          },
          renderFinanceTransactions,
          'Đã xóa giao dịch.',
          'info'
        );
      }
    });
  });

  dom['fin-payable-form'].addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && appState.editing.payableId) {
      e.preventDefault();
      cancelEditMode('payable');
    }
  });

  dom['fin-payable-form'].addEventListener('submit', (e) => {
    e.preventDefault();
    const title = dom['fin-payable-title'].value.trim();
    const total = parsePositiveNumber(dom['fin-payable-total'].value);
    const paid = parseNonNegativeNumber(dom['fin-payable-paid'].value);
    const status = dom['fin-payable-status'].value;

    if (!title) {
      showToast('Vui lòng nhập tên khoản phải trả và chủ thể.', 'error');
      return;
    }
    if (total === null || paid === null) {
      showToast('Số tiền không hợp lệ (không chấp nhận số âm).', 'error');
      return;
    }
    if (paid > total) {
      showToast('Số tiền đã trả không thể lớn hơn tổng số tiền.', 'error');
      return;
    }

    const editId = appState.editing.payableId;
    const ok = commitDataChange(
      (data) => {
        if (editId) {
          const target = data.finance.payables.find((p) => p.id === editId);
          if (target) {
            target.title = title;
            target.total = Math.round(total);
            target.paid = Math.round(paid);
            target.status = status;
          }
        } else {
          data.finance.payables.unshift({
            id: generateId('pay'),
            title,
            total: Math.round(total),
            paid: Math.round(paid),
            status
          });
        }
      },
      renderFinancePayables,
      editId ? 'Đã cập nhật khoản phải trả.' : 'Đã thêm khoản phải trả.'
    );

    if (ok) {
      appState.editing.payableId = null;
      dom['fin-payable-submit'].textContent = 'Thêm khoản phải trả';
      dom['fin-payable-form'].reset();
      dom['fin-payable-paid'].value = '0';
    }
  });

  dom['fin-payable-list'].addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const id = btn.closest('.item-card').dataset.id;
    const action = btn.dataset.action;

    if (action === 'edit-payable') {
      const item = appState.data.finance.payables.find((p) => p.id === id);
      if (!item) return;
      appState.editing.payableId = id;
      dom['fin-payable-title'].value = item.title;
      dom['fin-payable-total'].value = String(item.total);
      dom['fin-payable-paid'].value = String(item.paid);
      dom['fin-payable-status'].value = item.status;
      dom['fin-payable-submit'].textContent = 'Lưu cập nhật khoản phải trả';
      dom['fin-payable-paid'].focus();
    } else if (action === 'toggle-payable-status') {
      const current = appState.data.finance.payables.find((p) => p.id === id);
      if (!current) return;
      const nextStatus = current.status === 'verified' ? 'unverified' : 'verified';
      commitDataChange(
        (data) => {
          const item = data.finance.payables.find((p) => p.id === id);
          if (item) item.status = nextStatus;
        },
        renderFinancePayables,
        'Đã cập nhật trạng thái xác minh.',
        'info'
      );
    } else if (action === 'delete-payable') {
      openConfirmModal({
        title: 'Xóa khoản phải trả',
        message: 'Bạn có chắc muốn xóa khoản phải trả này?',
        acceptLabel: 'Xóa',
        onConfirm: () => {
          const ok = commitDataChange(
            (data) => {
              data.finance.payables = data.finance.payables.filter((p) => p.id !== id);
            },
            renderFinancePayables,
            'Đã xóa khoản phải trả.',
            'info'
          );
          if (ok && appState.editing.payableId === id) {
            cancelEditMode('payable', true);
          }
        }
      });
    }
  });
}

/* ==========================================================================
   14. PROGRESS (MỤC TIÊU, THỐNG KÊ ĐA PHÂN HỆ, BÁO CÁO TỔNG HỢP)
   ========================================================================== */
function renderProgressGoals() {
  const container = dom['prog-goal-list'];
  const goals = appState.data.goals;

  if (goals.length === 0) {
    renderEmptyState(container, 'Chưa có mục tiêu nào được thiết lập.');
    return;
  }

  clearElement(container);
  goals.forEach((goal) => {
    const card = createEl('article', 'item-card');
    card.dataset.id = goal.id;

    const main = createEl('div', 'item-main');
    main.appendChild(createEl('div', 'item-title', goal.title));
    const meta = createEl('div', 'item-meta');
    meta.appendChild(createEl('span', 'badge badge-accent', goal.horizon));
    meta.appendChild(createEl('span', `badge ${goal.progress >= 100 ? 'badge-success' : 'badge-warning'}`, `Tiến độ: ${goal.progress}%`));
    main.appendChild(meta);

    const actions = createEl('div', 'item-actions');
    const btnEdit = createEl('button', 'btn btn-secondary', 'Sửa');
    btnEdit.type = 'button';
    btnEdit.dataset.action = 'edit-goal';

    const btnDel = createEl('button', 'btn btn-danger', 'Xóa');
    btnDel.type = 'button';
    btnDel.dataset.action = 'delete-goal';

    actions.append(btnEdit, btnDel);
    card.append(main, actions);
    container.appendChild(card);
  });
}

function renderProgressModule() {
  renderProgressGoals();

  const studyLogs = appState.data.study.logs;
  const totalStudyMins = studyLogs.reduce((s, l) => s + Number(l.minutes || 0), 0);
  dom['prog-study-stats'].textContent = studyLogs.length === 0
    ? 'Học tập: Chưa có dữ liệu.'
    : `Học tập: ${totalStudyMins} phút qua ${studyLogs.length} buổi học; ${appState.data.study.notes.length} ghi chú.`;

  const mechTopics = appState.data.mechanical.topics;
  const verifiedMech = mechTopics.filter((t) => t.status === 'verified').length;
  dom['prog-mech-stats'].textContent = mechTopics.length === 0
    ? 'Nghề nghiệp: Chưa có dữ liệu.'
    : `Nghề nghiệp: ${verifiedMech}/${mechTopics.length} chủ đề đã kiểm chứng thực tế; ${appState.data.mechanical.notes.length} ghi chú sổ tay.`;

  const engVocab = appState.data.english.vocab;
  const masteredEng = engVocab.filter((v) => v.mastered).length;
  dom['prog-eng-stats'].textContent = engVocab.length === 0
    ? 'Tiếng Anh: Chưa có dữ liệu.'
    : `Tiếng Anh: ${masteredEng}/${engVocab.length} từ vựng đã thuộc.`;

  const finSum = computeFinanceSummary();
  dom['prog-finance-stats'].textContent = finSum.txCount === 0
    ? 'Tài chính: Chưa có dữ liệu giao dịch.'
    : `Tài chính: Thu ${formatCurrencyVND(finSum.income)} | Chi ${formatCurrencyVND(finSum.expense)} | Tiết kiệm ${formatCurrencyVND(finSum.saving)} | Còn lại ${formatCurrencyVND(finSum.netCashflow)}.`;
}

function generatePersonalReportText() {
  const tasks = appState.data.tasks;
  const doneTasks = tasks.filter((t) => t.done).length;
  const fin = computeFinanceSummary();
  const studyLogs = appState.data.study.logs;
  const totalStudyMins = studyLogs.reduce((s, l) => s + Number(l.minutes || 0), 0);
  const mechTopics = appState.data.mechanical.topics;
  const verifiedMech = mechTopics.filter((t) => t.status === 'verified').length;
  const engVocab = appState.data.english.vocab;
  const masteredEng = engVocab.filter((v) => v.mastered).length;

  const lines = [
    `BÁO CÁO KAI PERSONAL OS ${APP_VERSION} (${formatDateVI(getTodayISO())})`,
    '--------------------------------------------------',
    `1. Mục tiêu đang theo dõi: ${appState.data.goals.length}`,
    `2. Nhiệm vụ: ${doneTasks}/${tasks.length} hoàn thành`,
    `3. Học tập: ${totalStudyMins} phút (${studyLogs.length} buổi)`,
    `4. Cơ khí: ${verifiedMech}/${mechTopics.length} chủ đề đã kiểm chứng thực tế`,
    `5. Tiếng Anh: ${masteredEng}/${engVocab.length} từ đã thuộc`,
    fin.txCount === 0
      ? '6. Tài chính: Chưa có dữ liệu giao dịch.'
      : `6. Tài chính: Thu ${formatCurrencyVND(fin.income)} | Chi ${formatCurrencyVND(fin.expense)} | Tiết kiệm ${formatCurrencyVND(fin.saving)} | Dòng tiền còn lại ${formatCurrencyVND(fin.netCashflow)}`,
    `7. Khoản phải trả đang theo dõi riêng: ${appState.data.finance.payables.length}`
  ];

  dom['prog-report-output'].textContent = lines.join('\n');
  showToast('Đã tổng hợp báo cáo từ dữ liệu thực tế.', 'success');
}

function initProgress() {
  dom['prog-goal-form'].addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && appState.editing.goalId) {
      e.preventDefault();
      cancelEditMode('goal');
    }
  });

  dom['prog-goal-form'].addEventListener('submit', (e) => {
    e.preventDefault();
    const title = dom['prog-goal-title'].value.trim();
    const horizon = dom['prog-goal-horizon'].value;
    const progress = parseNonNegativeNumber(dom['prog-goal-progress'].value);

    if (!title) {
      showToast('Vui lòng nhập tên mục tiêu.', 'error');
      return;
    }
    if (progress === null || progress > 100) {
      showToast('Tiến độ mục tiêu phải từ 0 đến 100%.', 'error');
      return;
    }

    const editId = appState.editing.goalId;
    const ok = commitDataChange(
      (data) => {
        if (editId) {
          const target = data.goals.find((g) => g.id === editId);
          if (target) {
            target.title = title;
            target.horizon = horizon;
            target.progress = Math.round(progress);
          }
        } else {
          data.goals.unshift({
            id: generateId('goal'),
            title,
            horizon,
            progress: Math.round(progress)
          });
        }
      },
      null,
      editId ? 'Đã cập nhật mục tiêu.' : 'Đã thêm mục tiêu mới.'
    );

    if (ok) {
      appState.editing.goalId = null;
      dom['prog-goal-submit'].textContent = 'Lưu mục tiêu';
      dom['prog-goal-form'].reset();
      dom['prog-goal-progress'].value = '0';
    }
  });

  dom['prog-goal-list'].addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const id = btn.closest('.item-card').dataset.id;
    const action = btn.dataset.action;

    if (action === 'edit-goal') {
      const goal = appState.data.goals.find((g) => g.id === id);
      if (!goal) return;
      appState.editing.goalId = id;
      dom['prog-goal-title'].value = goal.title;
      dom['prog-goal-horizon'].value = goal.horizon;
      dom['prog-goal-progress'].value = String(goal.progress);
      dom['prog-goal-submit'].textContent = 'Cập nhật mục tiêu';
      dom['prog-goal-title'].focus();
    } else if (action === 'delete-goal') {
      openConfirmModal({
        title: 'Xóa mục tiêu',
        message: 'Bạn có chắc muốn xóa mục tiêu này?',
        acceptLabel: 'Xóa',
        onConfirm: () => {
          const ok = commitDataChange(
            (data) => {
              data.goals = data.goals.filter((g) => g.id !== id);
            },
            null,
            'Đã xóa mục tiêu.',
            'info'
          );
          if (ok && appState.editing.goalId === id) {
            cancelEditMode('goal', true);
          }
        }
      });
    }
  });

  dom['prog-generate-report-btn'].addEventListener('click', generatePersonalReportText);
}

/* ==========================================================================
   15. IMPORT / EXPORT VÀ XÓA TOÀN BỘ DỮ LIỆU
   ========================================================================== */
function exportDataAsJson() {
  try {
    const jsonString = JSON.stringify(appState.data, null, 2);
    const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `kai-personal-os-backup-${getTodayISO()}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 1500);
    showToast('Đã xuất tệp sao lưu JSON.', 'success');
  } catch (err) {
    showToast('Không thể xuất tệp JSON.', 'error');
  }
}

function initImportExport() {
  dom['btn-export-json'].addEventListener('click', exportDataAsJson);

  dom['btn-import-json'].addEventListener('click', () => {
    dom['input-import-json'].value = '';
    dom['input-import-json'].click();
  });

  dom['input-import-json'].addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ''));
        const check = validateImportedPayload(parsed);
        if (!check.valid) {
          showToast(`Nhập thất bại: ${check.reason}`, 'error');
          return;
        }

        openConfirmModal({
          title: 'Xác nhận nhập dữ liệu JSON',
          message: 'Dữ liệu hiện tại trên trình duyệt sẽ bị thay thế bằng dữ liệu từ tệp JSON này. Tiếp tục?',
          acceptLabel: 'Ghi đè dữ liệu',
          onConfirm: () => {
            const prevSnapshot = cloneDataSnapshot(appState.data);
            if (appState.storagePersistent) {
              const res = StorageService.save(check.data, true);
              if (!res.ok) {
                appState.data = prevSnapshot;
                renderAll();
                showToast(`Nhập thất bại khi lưu: ${res.error}`, 'error');
                return;
              }
            }
            appState.data = check.data;
            resetAllEditModes();
            renderAll();
            showToast(
              appState.storagePersistent
                ? 'Đã nhập dữ liệu JSON thành công.'
                : 'Đã nạp dữ liệu JSON vào phiên tạm (LocalStorage không khả dụng).',
              appState.storagePersistent ? 'success' : 'info'
            );
          }
        });
      } catch (err) {
        showToast('Tệp JSON không hợp lệ hoặc bị hỏng. Dữ liệu hiện tại được giữ nguyên.', 'error');
      }
    };
    reader.onerror = () => {
      showToast('Không thể đọc tệp đã chọn.', 'error');
    };
    reader.readAsText(file, 'utf-8');
  });

  dom['btn-clear-all-data'].addEventListener('click', () => {
    openConfirmModal({
      title: 'Xóa toàn bộ dữ liệu',
      message: 'Thao tác này sẽ xóa sạch toàn bộ dữ liệu trên trình duyệt hiện tại và không thể hoàn tác. Bạn đã sao lưu JSON chưa?',
      acceptLabel: 'Xóa sạch tất cả',
      onConfirm: () => {
        const prevSnapshot = cloneDataSnapshot(appState.data);
        const fresh = createEmptyData();
        if (appState.storagePersistent) {
          const res = StorageService.save(fresh, true);
          if (!res.ok) {
            appState.data = prevSnapshot;
            renderAll();
            showToast(res.error, 'error');
            return;
          }
        }
        appState.data = fresh;
        resetAllEditModes();
        renderAll();
        showToast('Đã xóa toàn bộ dữ liệu về trạng thái rỗng.', 'info');
      }
    });
  });
}

/* ==========================================================================
   16. APPLICATION INITIALIZATION
   ========================================================================== */
function renderAll() {
  renderCommandOverview();
  renderCommandTasks();
  renderStudySubjects();
  renderStudyLogs();
  renderStudyNotes();
  renderMechanicalTopics();
  renderMechanicalNotes();
  renderMechanicalVocab();
  renderMechanicalQuizzes();
  renderEnglishVocab();
  renderFinanceTransactions();
  renderFinancePayables();
  renderProgressModule();
}

function initApp() {
  try {
    cacheDom();
    const loaded = StorageService.load();
    appState.data = loaded.data;
    appState.storagePersistent = loaded.persistent;
    appState.storageCorrupted = loaded.corrupted;

    initModal();
    initNavigation();
    initCommandCenter();
    initStudy();
    initMechanical();
    initEnglish();
    initFinance();
    initProgress();
    initImportExport();

    switchModule(StorageService.getActiveTab());
    renderAll();
    restoreStudyTimer();

    if (!loaded.ok && loaded.error) {
      showToast(loaded.error, 'error');
    }
  } catch (err) {
    if (dom['toast-container']) {
      showToast('Đã xảy ra lỗi khi khởi tạo ứng dụng.', 'error');
    }
  }
}

document.addEventListener('DOMContentLoaded', initApp);

