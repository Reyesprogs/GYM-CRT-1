// ============================================================================
// CONFIGURACIÓN DE SUPABASE (PEGA AQUÍ TUS CREDENCIALES DEL PROYECTO)
// ============================================================================
const SUPABASE_URL = 'https://jvyxylisdnmmjiedwwuh.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_O126T12a30Dyux0Xj0TN6A_KPcHk6q3';
// ============================================================================

const STORAGE_KEYS = {
  EXERCISES: 'gym_crt_exercises_v1',
  SETS: 'gym_crt_sets_v1',
  GROUPS: 'gym_crt_groups_v1',
  PREFS: 'gym_crt_prefs_v1',
  OWNER_UID: 'gym_crt_owner_uid_v1'
};

// Catálogo base para uso inmediato offline o en cuentas nuevas
const DEFAULT_EXERCISES = [
  { name: 'Pecho Plano', category: 'Chest', default_unit: 'kg' },
  { name: 'Pecho Inclinado', category: 'Chest', default_unit: 'kg' },
  { name: 'Pecho Sentado Maquina', category: 'Chest', default_unit: 'kg' },
  { name: 'Remo Con Polea', category: 'Back', default_unit: 'kg' },
  { name: 'Jalón Al Pechito', category: 'Back', default_unit: 'kg' },
  { name: 'Jalón Facial Con Polea', category: 'Back', default_unit: 'kg' },
  { name: 'Extensores Sentado', category: 'Legs', default_unit: 'kg' },
  { name: 'Extensores Acostado', category: 'Legs', default_unit: 'kg' },
  { name: 'Aductores', category: 'Legs', default_unit: 'kg' },
  { name: 'Pantorrilla', category: 'Legs', default_unit: 'kg' },
  { name: 'Empuje De Cadera', category: 'Legs', default_unit: 'kg' },
  { name: 'Hombro Lateral En Maquina', category: 'Shoulders', default_unit: 'kg' },
  { name: 'Curl Con Barra Polea', category: 'Biceps', default_unit: 'kg' },
  { name: 'Curl Martillo Polea', category: 'Biceps', default_unit: 'kg' },
  { name: 'Triceps Polea Abajo- Encima De La Cabeza', category: 'Triceps', default_unit: 'kg' },
  { name: 'Triceps Con Polea Arriba', category: 'Triceps', default_unit: 'kg' },
  { name: 'Abdominales Colgado', category: 'Abs', default_unit: 'kg' },
  { name: 'Giros Rusos', category: 'Abs', default_unit: 'kg' },
  { name: 'Giro De Muñeca-por Mano', category: 'Antebrazo', default_unit: 'kg' },
  { name: 'Antebrazo Polea Abajo', category: 'Antebrazo', default_unit: 'kg' }
];

// Grupos de ejemplo iniciales (editables y borrables)
const DEFAULT_GROUPS = [
  {
    name: 'Martes — Pecho, Tríceps y Hombro',
    sort_order: 1,
    exercises: [
      'Pecho Plano',
      'Pecho Inclinado',
      'Pecho Sentado Maquina',
      'Triceps Polea Abajo- Encima De La Cabeza',
      'Triceps Con Polea Arriba',
      'Giro De Muñeca-por Mano',
      'Hombro Lateral En Maquina'
    ]
  },
  {
    name: 'Viernes — Espalda, Bíceps y Antebrazo',
    sort_order: 2,
    exercises: [
      'Remo Con Polea',
      'Jalón Al Pechito',
      'Jalón Facial Con Polea',
      'Curl Con Barra Polea',
      'Curl Martillo Polea',
      'Antebrazo Polea Abajo'
    ]
  },
  {
    name: 'Sábado — Pierna y Abdomen',
    sort_order: 3,
    exercises: [
      'Extensores Sentado',
      'Extensores Acostado',
      'Aductores',
      'Pantorrilla',
      'Abdominales Colgado',
      'Giros Rusos',
      'Empuje De Cadera'
    ]
  }
];

const state = {
  supabase: null,
  isConfigured: false,
  user: null,
  localMode: false,
  isSyncing: false,
  activeViewId: 'viewToday',
  exercises: [],
  sets: [],
  groups: [],
  groupDraftExercises: [],
  expandedCategories: new Set(['Chest']),
  summaryFilter: 'all',
  mobileActiveCol: 'colToday',
  prefs: {
    weightStep: 2.5,
    weightUnit: 'kg',
    restSeconds: 90,
    autoStartTimer: true,
    selectedCategory: 'ALL',
    selectedExerciseName: 'Pecho Plano',
    activeGroupClientId: '',
    groupSelectedExercise: '',
    historyMode: 'date',
    chartMetric: 'maxWeight',
    chartRangeDays: 0
  },
  timer: {
    durationSec: 90,
    remainingMs: 90000,
    endTime: null,
    intervalId: null,
    running: false
  },
  audioCtx: null,
  chartInstance: null,
  toastTimeout: null
};

// ============================================================================
// UTILIDADES GENERALES Y SEMANA CALENDARIO (LUNES A DOMINGO)
// ============================================================================
function generateUUID() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 16; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function getLocalISODate(dateObj = new Date()) {
  const year = dateObj.getFullYear();
  const month = String(dateObj.getMonth() + 1).padStart(2, '0');
  const day = String(dateObj.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function shiftISODate(isoDate, deltaDays) {
  const parts = isoDate.split('-').map(Number);
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  d.setDate(d.getDate() + deltaDays);
  return getLocalISODate(d);
}

/**
 * Calcula Lunes y Domingo de la semana calendario actual.
 * El estado "HECHO" dura de lunes a domingo y se reinicia cada lunes.
 */
function getCalendarWeekBounds(isoDateStr) {
  const baseIso = isoDateStr || getLocalISODate();
  const parts = baseIso.split('-').map(Number);
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  const offsetFromMonday = (d.getDay() + 6) % 7;
  const monday = new Date(parts[0], parts[1] - 1, parts[2] - offsetFromMonday);
  const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6);
  return {
    mondayIso: getLocalISODate(monday),
    sundayIso: getLocalISODate(sunday)
  };
}

function daysBetweenISO(olderIso, newerIso) {
  const a = olderIso.split('-').map(Number);
  const b = newerIso.split('-').map(Number);
  const utcA = Date.UTC(a[0], a[1] - 1, a[2]);
  const utcB = Date.UTC(b[0], b[1] - 1, b[2]);
  return Math.max(0, Math.round((utcB - utcA) / 86400000));
}

function normalizeUnit(unit) {
  if (!unit) return 'kg';
  return String(unit).trim().toLowerCase().startsWith('lb') ? 'lb' : 'kg';
}

function formatNumber(num, maxDecimals = 2) {
  const n = Number(num) || 0;
  return Number.isInteger(n) ? String(n) : Number(n.toFixed(maxDecimals)).toString();
}

function formatSignedPct(pct) {
  const val = Number(pct) || 0;
  const sign = val > 0 ? '+' : '';
  return `${sign}${val.toFixed(1)}%`;
}

function calcEpley1RM(weight, reps) {
  const w = Number(weight) || 0;
  const r = Number(reps) || 0;
  if (w <= 0 || r <= 0) return 0;
  if (r === 1) return w;
  return w * (1 + r / 30);
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function showToast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.remove('hidden');
  if (state.toastTimeout) clearTimeout(state.toastTimeout);
  state.toastTimeout = setTimeout(() => {
    el.classList.add('hidden');
  }, 2600);
}

// ============================================================================
// PERSISTENCIA LOCAL Y AISLAMIENTO ENTRE CUENTAS DISTINTAS
// ============================================================================
function buildSeedExercises() {
  return DEFAULT_EXERCISES.map((ex) => ({
    id: null,
    client_id: generateUUID(),
    name: ex.name,
    category: ex.category,
    default_unit: ex.default_unit,
    sync_status: 'seed'
  }));
}

function buildSeedGroups() {
  return DEFAULT_GROUPS.map((g) => ({
    id: null,
    client_id: generateUUID(),
    name: g.name,
    exercises: [...g.exercises],
    sort_order: g.sort_order,
    sync_status: 'seed'
  }));
}

function resetLocalDataForAccountSwitch() {
  state.sets = [];
  state.exercises = buildSeedExercises();
  state.groups = buildSeedGroups();
  state.prefs.activeGroupClientId = state.groups[0]?.client_id || '';
  state.prefs.groupSelectedExercise = '';
  saveLocalSets();
  saveLocalExercises();
  saveLocalGroups();
  saveLocalPrefs();
}

function ensureLocalOwnerMatchesUser(userId) {
  if (!userId) return;
  const storedOwner = localStorage.getItem(STORAGE_KEYS.OWNER_UID);
  if (storedOwner && storedOwner !== userId) {
    // Cuenta distinta detectada en el mismo navegador: limpiar caché de la cuenta anterior
    resetLocalDataForAccountSwitch();
  }
  localStorage.setItem(STORAGE_KEYS.OWNER_UID, userId);
}

function loadLocalState() {
  try {
    const savedPrefs = JSON.parse(localStorage.getItem(STORAGE_KEYS.PREFS) || 'null');
    if (savedPrefs && typeof savedPrefs === 'object') {
      state.prefs = { ...state.prefs, ...savedPrefs };
    }
  } catch (_) {
    // Ignorar JSON corrupto
  }

  try {
    const savedExercises = JSON.parse(localStorage.getItem(STORAGE_KEYS.EXERCISES) || 'null');
    if (Array.isArray(savedExercises) && savedExercises.length > 0) {
      state.exercises = savedExercises;
    } else {
      state.exercises = buildSeedExercises();
      saveLocalExercises();
    }
  } catch (_) {
    state.exercises = buildSeedExercises();
  }

  try {
    const savedSets = JSON.parse(localStorage.getItem(STORAGE_KEYS.SETS) || 'null');
    state.sets = Array.isArray(savedSets) ? savedSets : [];
  } catch (_) {
    state.sets = [];
  }

  try {
    const savedGroups = JSON.parse(localStorage.getItem(STORAGE_KEYS.GROUPS) || 'null');
    if (Array.isArray(savedGroups) && savedGroups.length > 0) {
      state.groups = savedGroups;
    } else {
      state.groups = buildSeedGroups();
      saveLocalGroups();
    }
  } catch (_) {
    state.groups = buildSeedGroups();
  }

  const activeGroups = getActiveGroups();
  if (!state.prefs.activeGroupClientId && activeGroups.length > 0) {
    state.prefs.activeGroupClientId = activeGroups[0].client_id;
  }

  state.timer.durationSec = Number(state.prefs.restSeconds) || 90;
  state.timer.remainingMs = state.timer.durationSec * 1000;
}

function saveLocalPrefs() {
  localStorage.setItem(STORAGE_KEYS.PREFS, JSON.stringify(state.prefs));
}

function saveLocalExercises() {
  localStorage.setItem(STORAGE_KEYS.EXERCISES, JSON.stringify(state.exercises));
}

function saveLocalSets() {
  localStorage.setItem(STORAGE_KEYS.SETS, JSON.stringify(state.sets));
}

function saveLocalGroups() {
  localStorage.setItem(STORAGE_KEYS.GROUPS, JSON.stringify(state.groups));
}

function getActiveSets() {
  return state.sets.filter((s) => s.sync_status !== 'pending_delete');
}

function getActiveGroups() {
  return state.groups
    .filter((g) => g.sync_status !== 'pending_delete')
    .sort((a, b) => (Number(a.sort_order) || 1) - (Number(b.sort_order) || 1));
}

function getPendingCount() {
  const pendingSets = state.sets.filter(
    (s) => s.sync_status === 'pending' || s.sync_status === 'pending_delete'
  ).length;
  const pendingEx = state.exercises.filter((e) => e.sync_status === 'pending').length;
  const pendingGroups = state.groups.filter(
    (g) => g.sync_status === 'pending' || g.sync_status === 'pending_delete'
  ).length;
  return pendingSets + pendingEx + pendingGroups;
}

// ============================================================================
// INICIALIZACIÓN DE SUPABASE Y AUTENTICACIÓN
// ============================================================================
function isSupabaseConfigured() {
  return (
    typeof SUPABASE_URL === 'string' &&
    typeof SUPABASE_ANON_KEY === 'string' &&
    SUPABASE_URL.startsWith('https://') &&
    !SUPABASE_URL.includes('PEGA_AQUI') &&
    SUPABASE_ANON_KEY.length > 20 &&
    !SUPABASE_ANON_KEY.includes('PEGA_AQUI')
  );
}

async function initSupabase() {
  state.isConfigured = isSupabaseConfigured();
  const notice = document.getElementById('configNotice');

  if (!state.isConfigured) {
    notice.innerHTML =
      'CONFIG PENDIENTE: Abre <strong>app.js</strong> (líneas 4-5) y pega tu <strong>SUPABASE_URL</strong> y <strong>SUPABASE_ANON_KEY</strong>.';
    notice.classList.remove('hidden');
    if (state.prefs.localMode) {
      enterLocalMode();
    } else {
      showAuthScreen();
    }
    updateSyncBadge();
    return;
  }

  notice.classList.add('hidden');

  if (!window.supabase || typeof window.supabase.createClient !== 'function') {
    showAuthMessage('No se pudo cargar @supabase/supabase-js. Puedes entrar en modo offline.');
    if (state.prefs.localMode) enterLocalMode();
    updateSyncBadge();
    return;
  }

  state.supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
      persistSession: true,
      autoRefreshToken: true
    }
  });

  state.supabase.auth.onAuthStateChange((_event, session) => {
    state.user = session?.user || null;
    if (state.user) {
      ensureLocalOwnerMatchesUser(state.user.id);
      state.localMode = false;
      state.prefs.localMode = false;
      saveLocalPrefs();
      enterAppScreen();
      syncWithSupabase();
    } else if (!state.localMode) {
      showAuthScreen();
    }
    updateHeaderAuth();
    updateSyncBadge();
  });

  try {
    const { data } = await state.supabase.auth.getSession();
    if (data?.session?.user) {
      state.user = data.session.user;
      ensureLocalOwnerMatchesUser(state.user.id);
      enterAppScreen();
      syncWithSupabase();
    } else if (state.prefs.localMode) {
      enterLocalMode();
    } else {
      showAuthScreen();
    }
  } catch (_) {
    if (state.prefs.localMode) {
      enterLocalMode();
    } else {
      showAuthScreen();
    }
  }

  updateHeaderAuth();
  updateSyncBadge();
}

function showAuthMessage(msg) {
  const el = document.getElementById('authMessage');
  if (el) el.textContent = msg;
}

function showAuthScreen() {
  document.getElementById('authScreen').classList.remove('hidden');
  document.getElementById('appScreen').classList.add('hidden');
  document.getElementById('bottomNav').classList.add('hidden');
  updateHeaderAuth();
}

function enterAppScreen() {
  document.getElementById('authScreen').classList.add('hidden');
  document.getElementById('appScreen').classList.remove('hidden');
  document.getElementById('bottomNav').classList.remove('hidden');
  updateHeaderAuth();
  updateTimerVisibility();
  refreshAllViews();
}

function enterLocalMode() {
  state.localMode = true;
  state.prefs.localMode = true;
  saveLocalPrefs();
  enterAppScreen();
  updateSyncBadge();
  showToast('MODO LOCAL ACTIVO');
}

function updateHeaderAuth() {
  const badge = document.getElementById('userBadge');
  const btnLogout = document.getElementById('btnLogout');
  if (state.user) {
    const shortUser = (state.user.email || 'USER').split('@')[0].toUpperCase();
    badge.textContent = shortUser;
    btnLogout.classList.remove('hidden');
  } else if (state.localMode) {
    badge.textContent = 'LOCAL_MEM';
    btnLogout.classList.remove('hidden');
  } else {
    badge.textContent = 'NO_AUTH';
    btnLogout.classList.add('hidden');
  }
}

async function handleSignIn(event) {
  event.preventDefault();
  if (!state.isConfigured || !state.supabase) {
    showAuthMessage('ERROR: Configura SUPABASE_URL y SUPABASE_ANON_KEY en app.js.');
    return;
  }
  const email = document.getElementById('authEmail').value.trim();
  const password = document.getElementById('authPassword').value;
  showAuthMessage('INICIANDO SESIÓN...');
  const { error } = await state.supabase.auth.signInWithPassword({ email, password });
  if (error) {
    showAuthMessage(`ERROR: ${error.message}`);
  } else {
    showAuthMessage('');
  }
}

async function handleSignUp() {
  if (!state.isConfigured || !state.supabase) {
    showAuthMessage('ERROR: Configura SUPABASE_URL y SUPABASE_ANON_KEY en app.js.');
    return;
  }
  const email = document.getElementById('authEmail').value.trim();
  const password = document.getElementById('authPassword').value;
  if (!email || password.length < 6) {
    showAuthMessage('Ingresa un correo válido y contraseña de mínimo 6 caracteres.');
    return;
  }
  showAuthMessage('CREANDO CUENTA NUEVA...');
  const { data, error } = await state.supabase.auth.signUp({ email, password });
  if (error) {
    showAuthMessage(`ERROR: ${error.message}`);
    return;
  }
  if (data?.user && !data?.session) {
    showAuthMessage('Cuenta creada. Revisa tu correo para confirmar o inicia sesión.');
  } else {
    showAuthMessage('Cuenta creada desde cero. Entrando...');
  }
}

async function handleLogout() {
  const wasAuthenticatedUser = Boolean(state.user);
  if (state.user && state.supabase) {
    await state.supabase.auth.signOut();
  }
  state.user = null;
  state.localMode = false;
  state.prefs.localMode = false;

  if (wasAuthenticatedUser) {
    localStorage.removeItem(STORAGE_KEYS.OWNER_UID);
    resetLocalDataForAccountSwitch();
  } else {
    saveLocalPrefs();
  }

  showAuthScreen();
  updateSyncBadge();
}

// ============================================================================
// SINCRONIZACIÓN OFFLINE-FIRST (EJERCICIOS, SERIES Y GRUPOS)
// ============================================================================
function updateSyncBadge() {
  const el = document.getElementById('syncIndicator');
  if (!el) return;
  const pending = getPendingCount();
  const online = navigator.onLine;

  if (state.isSyncing) {
    el.textContent = 'SYNC...';
    return;
  }
  if (!state.isConfigured || !state.user) {
    el.textContent = pending > 0 ? `LOCAL:${pending}` : 'LOCAL';
    return;
  }
  if (!online) {
    el.textContent = pending > 0 ? `OFF:${pending}` : 'OFFLINE';
    return;
  }
  el.textContent = pending > 0 ? `PEND:${pending}` : 'SYNC:OK';
}

async function fetchAllRemoteSets() {
  const allRows = [];
  const pageSize = 1000;
  let from = 0;

  while (true) {
    const { data, error } = await state.supabase
      .from('workout_sets')
      .select(
        'id, client_id, exercise_id, workout_date, set_order, weight, weight_unit, reps, comment, created_at, updated_at'
      )
      .order('workout_date', { ascending: true })
      .order('set_order', { ascending: true })
      .range(from, from + pageSize - 1);

    if (error) throw error;
    if (!data || data.length === 0) break;
    allRows.push(...data);
    if (data.length < pageSize) break;
    from += pageSize;
  }
  return allRows;
}

async function syncGroupsWithSupabase(userId) {
  try {
    const pendingDeletes = state.groups.filter((g) => g.sync_status === 'pending_delete');
    for (const delGrp of pendingDeletes) {
      const { error: delErr } = await state.supabase
        .from('workout_groups')
        .delete()
        .eq('client_id', delGrp.client_id);
      if (delErr) throw delErr;
    }
    if (pendingDeletes.length > 0) {
      const delIds = new Set(pendingDeletes.map((g) => g.client_id));
      state.groups = state.groups.filter((g) => !delIds.has(g.client_id));
      saveLocalGroups();
    }

    const { data: remoteGroups, error: fetchErr } = await state.supabase
      .from('workout_groups')
      .select('id, client_id, name, exercises, sort_order, updated_at')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true });

    if (fetchErr) throw fetchErr;

    const groupsToPush = state.groups.filter(
      (g) => g.sync_status === 'pending' || ((remoteGroups || []).length === 0 && g.sync_status === 'seed')
    );

    if (groupsToPush.length > 0) {
      const payload = groupsToPush.map((g, idx) => ({
        client_id: g.client_id || generateUUID(),
        user_id: userId,
        name: g.name.trim(),
        exercises: Array.isArray(g.exercises) ? g.exercises : [],
        sort_order: Number(g.sort_order) || idx + 1
      }));

      const { error: upErr } = await state.supabase
        .from('workout_groups')
        .upsert(payload, { onConflict: 'client_id' });

      if (upErr) throw upErr;
    }

    const { data: finalRemote, error: finalErr } = await state.supabase
      .from('workout_groups')
      .select('id, client_id, name, exercises, sort_order, updated_at')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true });

    if (finalErr) throw finalErr;

    if (Array.isArray(finalRemote) && finalRemote.length > 0) {
      state.groups = finalRemote.map((rg, idx) => ({
        id: rg.id,
        client_id: rg.client_id,
        name: rg.name,
        exercises: Array.isArray(rg.exercises) ? rg.exercises : [],
        sort_order: Number(rg.sort_order) || idx + 1,
        sync_status: 'synced'
      }));
      saveLocalGroups();
    }
  } catch (grpErr) {
    console.warn('Grupos operando en memoria local:', grpErr.message);
  }
}

async function syncWithSupabase(manual = false) {
  if (!state.isConfigured || !state.supabase || !state.user) {
    if (manual) {
      showToast('SIN SESIÓN // GUARDADO LOCAL');
    }
    updateSyncBadge();
    return;
  }

  if (!navigator.onLine) {
    if (manual) {
      showToast('SIN CONEXIÓN // SE SINCRONIZARÁ AL CONECTAR');
    }
    updateSyncBadge();
    return;
  }

  if (state.isSyncing) return;
  state.isSyncing = true;
  updateSyncBadge();

  try {
    const userId = state.user.id;

    // 1. Catálogo remoto de ejercicios
    const { data: remoteExercises, error: exErr } = await state.supabase
      .from('exercises')
      .select('id, client_id, name, category, default_unit')
      .order('name', { ascending: true });

    if (exErr) throw exErr;

    const remoteExByName = new Map();
    (remoteExercises || []).forEach((ex) => {
      remoteExByName.set(ex.name.trim().toLowerCase(), ex);
    });

    // 2. Subir ejercicios nuevos pendientes
    const usedNamesInPendingSets = new Set(
      state.sets
        .filter((s) => s.sync_status === 'pending')
        .map((s) => (s.exercise_name || '').trim().toLowerCase())
        .filter(Boolean)
    );

    const exercisesToUpsert = state.exercises.filter((ex) => {
      const key = ex.name.trim().toLowerCase();
      if (ex.sync_status === 'pending') return true;
      if (!remoteExByName.has(key) && (usedNamesInPendingSets.has(key) || remoteExercises.length === 0)) {
        return true;
      }
      return false;
    });

    if (exercisesToUpsert.length > 0) {
      const payloadEx = exercisesToUpsert.map((ex) => ({
        client_id: ex.client_id || generateUUID(),
        user_id: userId,
        name: ex.name.trim(),
        category: (ex.category || 'Other').trim(),
        default_unit: normalizeUnit(ex.default_unit)
      }));

      const { data: upsertedEx, error: upExErr } = await state.supabase
        .from('exercises')
        .upsert(payloadEx, { onConflict: 'user_id,name' })
        .select('id, client_id, name, category, default_unit');

      if (upExErr) throw upExErr;
      (upsertedEx || []).forEach((ex) => {
        remoteExByName.set(ex.name.trim().toLowerCase(), ex);
      });
    }

    // 3. Reconciliar ejercicios
    const mergedExercisesMap = new Map();
    remoteExByName.forEach((rem) => {
      mergedExercisesMap.set(rem.name.trim().toLowerCase(), {
        id: rem.id,
        client_id: rem.client_id,
        name: rem.name,
        category: rem.category || 'Other',
        default_unit: normalizeUnit(rem.default_unit),
        sync_status: 'synced'
      });
    });

    state.exercises.forEach((loc) => {
      const key = loc.name.trim().toLowerCase();
      if (!mergedExercisesMap.has(key)) {
        mergedExercisesMap.set(key, {
          ...loc,
          default_unit: normalizeUnit(loc.default_unit),
          sync_status: loc.sync_status === 'pending' ? 'pending' : 'seed'
        });
      }
    });

    state.exercises = Array.from(mergedExercisesMap.values()).sort((a, b) =>
      a.name.localeCompare(b.name, 'es')
    );
    saveLocalExercises();

    const exById = new Map();
    state.exercises.forEach((ex) => {
      if (ex.id) exById.set(ex.id, ex);
    });

    // 4. Borrados pendientes de series
    const pendingDeletes = state.sets.filter((s) => s.sync_status === 'pending_delete');
    for (const delSet of pendingDeletes) {
      const { error: delErr } = await state.supabase
        .from('workout_sets')
        .delete()
        .eq('client_id', delSet.client_id);
      if (delErr) throw delErr;
    }
    if (pendingDeletes.length > 0) {
      const deletedIds = new Set(pendingDeletes.map((d) => d.client_id));
      state.sets = state.sets.filter((s) => !deletedIds.has(s.client_id));
      saveLocalSets();
    }

    // 5. Subir series pendientes por UPSERT sobre client_id
    const pendingSets = state.sets.filter((s) => s.sync_status === 'pending');
    if (pendingSets.length > 0) {
      const upsertRows = [];

      for (const s of pendingSets) {
        const key = (s.exercise_name || '').trim().toLowerCase();
        let targetEx = remoteExByName.get(key);

        if (!targetEx && s.exercise_name) {
          const { data: createdEx, error: createExErr } = await state.supabase
            .from('exercises')
            .upsert(
              [
                {
                  client_id: generateUUID(),
                  user_id: userId,
                  name: s.exercise_name.trim(),
                  category: (s.exercise_category || 'Other').trim(),
                  default_unit: normalizeUnit(s.weight_unit)
                }
              ],
              { onConflict: 'user_id,name' }
            )
            .select('id, client_id, name, category, default_unit')
            .single();

          if (createExErr) throw createExErr;
          targetEx = createdEx;
          remoteExByName.set(key, createdEx);
          exById.set(createdEx.id, createdEx);
        }

        if (targetEx) {
          upsertRows.push({
            client_id: s.client_id,
            user_id: userId,
            exercise_id: targetEx.id,
            workout_date: s.workout_date,
            set_order: Number(s.set_order) || 1,
            weight: Number(s.weight) || 0,
            weight_unit: normalizeUnit(s.weight_unit),
            reps: Math.max(0, Math.round(Number(s.reps) || 0)),
            comment: s.comment ? String(s.comment).trim() : null
          });
        }
      }

      const batchSize = 250;
      for (let i = 0; i < upsertRows.length; i += batchSize) {
        const chunk = upsertRows.slice(i, i + batchSize);
        const { error: upSetErr } = await state.supabase
          .from('workout_sets')
          .upsert(chunk, { onConflict: 'client_id' });
        if (upSetErr) throw upSetErr;
      }

      const uploadedIds = new Set(upsertRows.map((r) => r.client_id));
      state.sets.forEach((s) => {
        if (uploadedIds.has(s.client_id)) {
          s.sync_status = 'synced';
        }
      });
      saveLocalSets();
    }

    // 6. Descargar historial completo (>1000 filas paginadas)
    const remoteSets = await fetchAllRemoteSets();
    const localUnsyncedMap = new Map();
    state.sets.forEach((s) => {
      if (s.sync_status === 'pending' || s.sync_status === 'pending_delete') {
        localUnsyncedMap.set(s.client_id, s);
      }
    });

    const mergedSets = [];
    remoteSets.forEach((rem) => {
      if (localUnsyncedMap.has(rem.client_id)) {
        mergedSets.push(localUnsyncedMap.get(rem.client_id));
        localUnsyncedMap.delete(rem.client_id);
        return;
      }
      const ex = exById.get(rem.exercise_id);
      mergedSets.push({
        id: rem.id,
        client_id: rem.client_id,
        exercise_id: rem.exercise_id,
        exercise_name: ex ? ex.name : 'Ejercicio',
        exercise_category: ex ? ex.category : 'Other',
        workout_date: rem.workout_date,
        set_order: Number(rem.set_order) || 1,
        weight: Number(rem.weight) || 0,
        weight_unit: normalizeUnit(rem.weight_unit),
        reps: Number(rem.reps) || 0,
        comment: rem.comment || '',
        sync_status: 'synced',
        created_at: rem.created_at,
        updated_at: rem.updated_at
      });
    });

    localUnsyncedMap.forEach((unsynced) => {
      mergedSets.push(unsynced);
    });

    state.sets = sortSetsChronologically(mergedSets);
    saveLocalSets();

    // 7. Sincronizar grupos
    await syncGroupsWithSupabase(userId);

    refreshAllViews();

    if (manual) {
      showToast(`SINCRONIZADO (${getActiveSets().length} SERIES)`);
    }
  } catch (err) {
    console.error('Error sincronizando con Supabase:', err);
    if (manual) {
      showToast(`ERROR SYNC: ${err.message || 'Revisa consola'}`);
    }
  } finally {
    state.isSyncing = false;
    updateSyncBadge();
  }
}

function sortSetsChronologically(list) {
  return [...list].sort((a, b) => {
    if (a.workout_date !== b.workout_date) {
      return a.workout_date.localeCompare(b.workout_date);
    }
    const orderDiff = (Number(a.set_order) || 0) - (Number(b.set_order) || 0);
    if (orderDiff !== 0) return orderDiff;
    return String(a.created_at || '').localeCompare(String(b.created_at || ''));
  });
}

// ============================================================================
// PESTAÑA 1 (IZQUIERDA): AVANCES POR CATEGORÍA Y RECOMENDACIONES
// ============================================================================
function isHighRepExercise(name, category) {
  const cat = (category || '').toLowerCase();
  const n = (name || '').toLowerCase();
  return cat === 'abs' || cat === 'antebrazo' || n.includes('pantorrilla') || n.includes('muñeca');
}

function buildExerciseInsight(exName, category, setsForEx, todayIso) {
  const sortedSets = sortSetsChronologically(setsForEx);

  if (sortedSets.length === 0) {
    return {
      name: exName,
      category,
      hasData: false,
      sessionsCount: 0,
      recentPct: 0,
      totalPct: 0,
      daysSince: null,
      status: 'lag',
      prRatio: 0,
      lastLabel: 'Sin sesiones previas',
      recommendation: 'Realiza 3 series moderadas (8-12 reps) para establecer tu primera marca.'
    };
  }

  const sessionMap = new Map();
  sortedSets.forEach((s) => {
    if (!sessionMap.has(s.workout_date)) {
      sessionMap.set(s.workout_date, {
        date: s.workout_date,
        best1RM: 0,
        maxWeight: 0,
        volume: 0,
        topSet: null,
        lastComment: ''
      });
    }
    const sess = sessionMap.get(s.workout_date);
    const w = Number(s.weight) || 0;
    const r = Number(s.reps) || 0;
    const epley = calcEpley1RM(w, r);
    sess.maxWeight = Math.max(sess.maxWeight, w);
    sess.volume += w * r;
    if (epley >= sess.best1RM) {
      sess.best1RM = epley;
      sess.topSet = s;
    }
    if (s.comment && String(s.comment).trim()) {
      sess.lastComment = String(s.comment).trim();
    }
  });

  const sessions = Array.from(sessionMap.values()).sort((a, b) => a.date.localeCompare(b.date));
  const firstSess = sessions[0];
  const lastSess = sessions[sessions.length - 1];
  const allTimeBest1RM = sessions.reduce((m, s) => Math.max(m, s.best1RM), 0);
  const allTimeMaxWeight = sessions.reduce((m, s) => Math.max(m, s.maxWeight), 0);

  let recentPct = 0;
  if (sessions.length >= 2) {
    const prevSlice = sessions.slice(Math.max(0, sessions.length - 4), sessions.length - 1);
    const avgPrev1RM = prevSlice.reduce((acc, s) => acc + s.best1RM, 0) / prevSlice.length;
    if (avgPrev1RM > 0) {
      recentPct = ((lastSess.best1RM - avgPrev1RM) / avgPrev1RM) * 100;
    }
  }

  let totalPct = 0;
  if (sessions.length >= 2 && firstSess.best1RM > 0) {
    totalPct = ((lastSess.best1RM - firstSess.best1RM) / firstSess.best1RM) * 100;
  }

  const daysSince = daysBetweenISO(lastSess.date, todayIso);
  const isFreqLag = daysSince >= 10;
  const isPerfLag = recentPct <= -3.0;

  let status = 'steady';
  if (isFreqLag || isPerfLag) {
    status = 'lag';
  } else if (recentPct >= 1.5) {
    status = 'up';
  }

  const prRatio = allTimeBest1RM > 0 ? Math.min(100, Math.round((lastSess.best1RM / allTimeBest1RM) * 100)) : 0;
  const top = lastSess.topSet || sortedSets[sortedSets.length - 1];
  const unit = normalizeUnit(top.weight_unit).toUpperCase();
  const repCeiling = isHighRepExercise(exName, category) ? 20 : 11;
  const weightStepRec = isHighRepExercise(exName, category) ? '2.5-5' : '2.5';

  let recommendation = '';
  if (isFreqLag && isPerfLag) {
    recommendation = `Retraso (${daysSince} días sin hacerlo): retoma suave con ${formatNumber(top.weight)} ${unit} × ${Math.max(6, top.reps)} reps.`;
  } else if (isFreqLag) {
    recommendation = `Llevas ${daysSince} días sin entrenarlo: inclúyelo esta semana manteniendo ${formatNumber(top.weight)} ${unit}.`;
  } else if (isPerfLag) {
    recommendation = `Bajó ${formatSignedPct(recentPct)} reciente: mantén ${formatNumber(top.weight)} ${unit} cuidando descanso y técnica.`;
  } else if (Number(top.reps) >= repCeiling) {
    recommendation = `¡Listo para subir! Lograste ${formatNumber(top.weight)} ${unit} × ${top.reps} reps; prueba +${weightStepRec} ${unit}.`;
  } else if (recentPct >= 1.5) {
    recommendation = `En buen avance (${formatSignedPct(recentPct)}): mantén ${formatNumber(top.weight)} ${unit} y busca ${Number(top.reps) + 1} reps.`;
  } else {
    recommendation = `Estable: intenta sacar ${Number(top.reps) + 1} reps con ${formatNumber(top.weight)} ${unit}.`;
  }

  if (lastSess.lastComment) {
    recommendation += ` (Nota: "${lastSess.lastComment}")`;
  }

  return {
    name: exName,
    category,
    hasData: true,
    sessionsCount: sessions.length,
    recentPct,
    totalPct,
    daysSince,
    status,
    prRatio,
    lastLabel: `Última: ${formatNumber(top.weight)} ${unit} × ${top.reps} (${lastSess.date}) · Récord: ${formatNumber(allTimeMaxWeight)} ${unit}`,
    recommendation
  };
}

function getInsightForSingleExercise(exName) {
  const exObj = state.exercises.find((e) => e.name === exName);
  const cat = exObj?.category || 'Other';
  const setsForEx = getActiveSets().filter((s) => s.exercise_name === exName);
  return buildExerciseInsight(exName, cat, setsForEx, getLocalISODate());
}

function renderSummaryColumn() {
  const container = document.getElementById('categorySummaryList');
  const kpiStrip = document.getElementById('summaryKpiStrip');
  const globalBadge = document.getElementById('summaryGlobalBadge');
  if (!container) return;

  const todayIso = getLocalISODate();
  const activeSets = getActiveSets();

  const exMetaMap = new Map();
  state.exercises.forEach((ex) => {
    exMetaMap.set(ex.name, ex.category || 'Other');
  });
  activeSets.forEach((s) => {
    if (s.exercise_name && !exMetaMap.has(s.exercise_name)) {
      exMetaMap.set(s.exercise_name, s.exercise_category || 'Other');
    }
  });

  const setsByEx = new Map();
  activeSets.forEach((s) => {
    if (!setsByEx.has(s.exercise_name)) setsByEx.set(s.exercise_name, []);
    setsByEx.get(s.exercise_name).push(s);
  });

  const allInsights = [];
  exMetaMap.forEach((cat, name) => {
    allInsights.push(buildExerciseInsight(name, cat, setsByEx.get(name) || [], todayIso));
  });

  const upCount = allInsights.filter((i) => i.status === 'up').length;
  const steadyCount = allInsights.filter((i) => i.status === 'steady').length;
  const lagCount = allInsights.filter((i) => i.status === 'lag').length;

  const trainedInsights = allInsights.filter((i) => i.hasData);
  const globalAvgTotal =
    trainedInsights.length > 0
      ? trainedInsights.reduce((acc, i) => acc + i.totalPct, 0) / trainedInsights.length
      : 0;

  globalBadge.textContent = `TOTAL ${formatSignedPct(globalAvgTotal)}`;

  kpiStrip.innerHTML = `
    <div class="summary-kpi-box">
      <span class="summary-kpi-num">${upCount}</span>
      <span class="summary-kpi-lbl">SUBIENDO</span>
    </div>
    <div class="summary-kpi-box">
      <span class="summary-kpi-num">${steadyCount}</span>
      <span class="summary-kpi-lbl">ESTABLES</span>
    </div>
    <div class="summary-kpi-box">
      <span class="summary-kpi-num">${lagCount}</span>
      <span class="summary-kpi-lbl">RETRASOS</span>
    </div>
  `;

  const catMap = new Map();
  allInsights.forEach((ins) => {
    if (!catMap.has(ins.category)) catMap.set(ins.category, []);
    catMap.get(ins.category).push(ins);
  });

  const sortedCats = Array.from(catMap.keys()).sort((a, b) => a.localeCompare(b, 'es'));

  const cardsHtml = [];
  sortedCats.forEach((cat) => {
    const catList = catMap.get(cat).sort((a, b) => a.name.localeCompare(b.name, 'es'));
    const filteredList = catList.filter((item) => {
      if (state.summaryFilter === 'up') return item.status === 'up';
      if (state.summaryFilter === 'lag') return item.status === 'lag';
      return true;
    });

    if (filteredList.length === 0) return;

    const trainedInCat = catList.filter((i) => i.hasData);
    const avgRecent =
      trainedInCat.length > 0
        ? trainedInCat.reduce((acc, i) => acc + i.recentPct, 0) / trainedInCat.length
        : 0;
    const avgTotal =
      trainedInCat.length > 0
        ? trainedInCat.reduce((acc, i) => acc + i.totalPct, 0) / trainedInCat.length
        : 0;
    const minDays =
      trainedInCat.length > 0
        ? trainedInCat.reduce((min, i) => Math.min(min, i.daysSince), 999)
        : null;

    const catHasLag = minDays === null || minDays >= 10 || avgRecent <= -2.5;
    const catIsUp = !catHasLag && avgRecent >= 1.2;
    const badgeClass = catIsUp ? 'delta-up' : catHasLag ? 'delta-lag' : '';

    const isExpanded = state.summaryFilter !== 'all' || state.expandedCategories.has(cat);
    const arrow = isExpanded ? '[-]' : '[+]';
    const lastTrainedText =
      minDays === null
        ? 'Sin entrenar'
        : minDays === 0
          ? 'Entrenado hoy'
          : minDays >= 10
            ? `Hace ${minDays} días (retraso)`
            : `Hace ${minDays} días`;

    const exercisesHtml = isExpanded
      ? `<div class="cat-exercises-body">
          ${filteredList
            .map((ex) => {
              const exBadgeClass =
                ex.status === 'up' ? 'delta-up' : ex.status === 'lag' ? 'delta-lag' : '';
              const statusTag = !ex.hasData
                ? 'SIN REGISTRO'
                : ex.status === 'up'
                  ? `AVANCE ${formatSignedPct(ex.recentPct)}`
                  : ex.status === 'lag'
                    ? ex.daysSince !== null && ex.daysSince >= 10
                      ? `RETRASO ${ex.daysSince}D`
                      : `BAJÓ ${formatSignedPct(ex.recentPct)}`
                    : `ESTABLE ${formatSignedPct(ex.recentPct)}`;

              return `
                <div class="ex-insight-item">
                  <div class="ex-insight-top">
                    <span class="ex-insight-name">${escapeHtml(ex.name)}</span>
                    <button type="button" class="ex-load-btn" data-load-today="${escapeHtml(ex.name)}">
                      CARGAR &gt;
                    </button>
                  </div>
                  <div class="ex-insight-metrics">
                    <span class="delta-badge ${exBadgeClass}">${escapeHtml(statusTag)}</span>
                    <span>Total: <strong>${formatSignedPct(ex.totalPct)}</strong></span>
                  </div>
                  <div class="ex-insight-metrics">
                    <span>${escapeHtml(ex.lastLabel)}</span>
                  </div>
                  <div class="crt-meter-track" style="margin-top: 8px">
                    <div class="crt-meter-fill" style="width: ${ex.prRatio}%"></div>
                  </div>
                  <div class="ex-insight-rec">${escapeHtml(ex.recommendation)}</div>
                </div>
              `;
            })
            .join('')}
        </div>`
      : '';

    cardsHtml.push(`
      <div class="cat-summary-card">
        <button type="button" class="cat-summary-header" data-toggle-cat="${escapeHtml(cat)}">
          <div class="cat-summary-title-wrap">
            <span class="cat-summary-name">${arrow} ${escapeHtml(cat.toUpperCase())} (${catList.length})</span>
            <span class="cat-summary-sub">${escapeHtml(lastTrainedText)} · Avance total ${formatSignedPct(avgTotal)}</span>
          </div>
          <span class="delta-badge ${badgeClass}">${formatSignedPct(avgRecent)}</span>
        </button>
        ${exercisesHtml}
      </div>
    `);
  });

  container.innerHTML =
    cardsHtml.length > 0
      ? cardsHtml.join('')
      : '<div class="empty-state">NO HAY EJERCICIOS EN ESTE FILTRO.</div>';
}

// ============================================================================
// PESTAÑA 2 "GRUPOS":
//   BLOQUE 1: Seleccionar grupo + registrar serie en la misma tarjeta (Lun-Dom HECHO)
//   BLOQUE 2: Historial de ejercicios SOLO del día de hoy
//   BLOQUE 3: Crear / editar otro grupo
// ============================================================================
function getWeekSetCountsByExercise(referenceIsoDate) {
  const { mondayIso, sundayIso } = getCalendarWeekBounds(referenceIsoDate);
  const weekCounts = new Map();
  getActiveSets().forEach((s) => {
    if (s.workout_date >= mondayIso && s.workout_date <= sundayIso) {
      weekCounts.set(s.exercise_name, (weekCounts.get(s.exercise_name) || 0) + 1);
    }
  });
  return { mondayIso, sundayIso, weekCounts };
}

function renderGroupsTab() {
  const select = document.getElementById('activeGroupSelect');
  const listEl = document.getElementById('activeGroupExercisesList');
  const badgeEl = document.getElementById('groupWeekBadge');
  const weekBanner = document.getElementById('weekWindowBanner');
  const progressBar = document.getElementById('groupWeekProgressBar');
  const loggerZone = document.getElementById('groupInlineLogger');
  if (!select || !listEl) return;

  const todayIso = getLocalISODate();
  const { mondayIso, sundayIso, weekCounts } = getWeekSetCountsByExercise(todayIso);
  weekBanner.textContent = `Semana actual: Lunes ${mondayIso} al Domingo ${sundayIso}`;

  const groups = getActiveGroups();
  if (!groups.some((g) => g.client_id === state.prefs.activeGroupClientId)) {
    state.prefs.activeGroupClientId = groups.length > 0 ? groups[0].client_id : '';
  }

  if (groups.length === 0) {
    select.innerHTML = '<option value="">-- CREA UN GRUPO MÁS ABAJO --</option>';
    badgeEl.textContent = '0/0 HECHOS';
    progressBar.style.width = '0%';
    listEl.innerHTML =
      '<div class="empty-state">AÚN NO HAY GRUPOS. BAJA A LA SECCIÓN 3 PARA CREAR TU PRIMER GRUPO.</div>';
    loggerZone.classList.add('hidden');
    renderGroupsTodayOnlyHistory();
    return;
  }

  select.innerHTML = groups
    .map((g) => {
      const sel = g.client_id === state.prefs.activeGroupClientId ? 'selected' : '';
      return `<option value="${escapeHtml(g.client_id)}" ${sel}>${escapeHtml(g.name)} (${g.exercises.length})</option>`;
    })
    .join('');

  const activeGroup = groups.find((g) => g.client_id === state.prefs.activeGroupClientId) || groups[0];

  if (
    activeGroup.exercises.length > 0 &&
    !activeGroup.exercises.includes(state.prefs.groupSelectedExercise)
  ) {
    const firstPending = activeGroup.exercises.find((ex) => (weekCounts.get(ex) || 0) === 0);
    state.prefs.groupSelectedExercise = firstPending || activeGroup.exercises[0];
    preloadGroupExerciseInputs(state.prefs.groupSelectedExercise);
  }

  let doneCount = 0;
  activeGroup.exercises.forEach((exName) => {
    if ((weekCounts.get(exName) || 0) > 0) doneCount += 1;
  });

  const totalEx = activeGroup.exercises.length;
  const pctDone = totalEx > 0 ? Math.round((doneCount / totalEx) * 100) : 0;
  badgeEl.textContent = `${doneCount}/${totalEx} HECHOS`;
  progressBar.style.width = `${pctDone}%`;

  if (totalEx === 0) {
    listEl.innerHTML =
      '<div class="empty-state">ESTE GRUPO NO TIENE EJERCICIOS. PULSA &laquo;EDITAR&raquo; ARRIBA.</div>';
    loggerZone.classList.add('hidden');
    renderGroupsTodayOnlyHistory();
    return;
  }

  loggerZone.classList.remove('hidden');

  listEl.innerHTML = activeGroup.exercises
    .map((exName, idx) => {
      const weekSets = weekCounts.get(exName) || 0;
      const isDoneWeek = weekSets > 0;
      const isSelectedNow = state.prefs.groupSelectedExercise === exName;
      const lastSet = getLastRecordedSet(exName);
      const lastInfo = lastSet
        ? `Última vez: ${formatNumber(lastSet.weight)} ${normalizeUnit(lastSet.weight_unit).toUpperCase()} × ${lastSet.reps}`
        : 'Sin registro previo';

      const btnClasses = ['group-ex-btn', isSelectedNow ? 'selected-now' : '']
        .filter(Boolean)
        .join(' ');

      const statusHtml = isDoneWeek
        ? `<span class="group-ex-status done">&#10003; HECHO</span>`
        : '<span class="group-ex-status">PENDIENTE</span>';

      const orderStr = String(idx + 1).padStart(2, '0');
      return `
        <button type="button" class="${btnClasses}" data-grp-pick-ex="${escapeHtml(exName)}">
          <div class="group-ex-info">
            <span class="group-ex-title">${orderStr}. ${escapeHtml(exName)}</span>
            <span class="group-ex-sub">${escapeHtml(lastInfo)}</span>
          </div>
          ${statusHtml}
        </button>
      `;
    })
    .join('');

  renderGroupInlineLogger(activeGroup, weekCounts);
  renderGroupsTodayOnlyHistory();
}

function preloadGroupExerciseInputs(exName) {
  if (!exName) return;
  const lastSet = getLastRecordedSet(exName);
  const exObj = state.exercises.find((e) => e.name === exName);

  if (lastSet) {
    document.getElementById('grpWeightInput').value = formatNumber(lastSet.weight);
    document.getElementById('grpRepsInput').value = String(lastSet.reps);
    setWeightUnitUI(normalizeUnit(lastSet.weight_unit));
  } else if (exObj) {
    setWeightUnitUI(normalizeUnit(exObj.default_unit));
  }
}

function renderGroupInlineLogger(activeGroup, weekCounts) {
  const stepBadge = document.getElementById('grpLoggerStepBadge');
  const nameEl = document.getElementById('grpActiveExName');
  const statusEl = document.getElementById('grpActiveWeekStatus');
  const lastBanner = document.getElementById('grpLastSetBanner');
  const recBanner = document.getElementById('grpRecommendationBanner');

  const exName = state.prefs.groupSelectedExercise;
  const idx = activeGroup.exercises.indexOf(exName);
  const exObj = state.exercises.find((e) => e.name === exName);
  const cat = exObj?.category || 'Other';
  const weekSets = weekCounts.get(exName) || 0;
  const isDoneWeek = weekSets > 0;

  stepBadge.textContent = `EJERCICIO ${idx + 1} DE ${activeGroup.exercises.length} · ${cat.toUpperCase()}`;
  nameEl.textContent = exName;
  statusEl.textContent = isDoneWeek
    ? `HECHO ESTA SEMANA (${weekSets} SERIES)`
    : 'PENDIENTE ESTA SEMANA';
  statusEl.classList.toggle('done', isDoneWeek);

  const lastSet = getLastRecordedSet(exName);
  if (lastSet) {
    const notePart = lastSet.comment ? ` — "${lastSet.comment}"` : '';
    lastBanner.textContent = `Última vez (${lastSet.workout_date}): ${formatNumber(lastSet.weight)} ${normalizeUnit(lastSet.weight_unit).toUpperCase()} × ${lastSet.reps} reps${notePart}`;
  } else {
    lastBanner.textContent = 'Última vez: aún no tienes series registradas en este ejercicio.';
  }

  const insight = getInsightForSingleExercise(exName);
  recBanner.textContent = insight.recommendation;
}

function renderGroupsTodayOnlyHistory() {
  const todayIso = getLocalISODate();
  const titleEl = document.getElementById('grpTodayLogTitle');
  const countEl = document.getElementById('grpTodayLogCount');
  const listEl = document.getElementById('grpTodayOnlySetsList');
  if (!listEl) return;

  titleEl.textContent = `2. ENTRENAMIENTO DE HOY (${todayIso})`;

  const todaySets = sortSetsChronologically(
    getActiveSets().filter((s) => s.workout_date === todayIso)
  );
  const totalVol = todaySets.reduce((acc, s) => acc + (Number(s.weight) || 0) * (Number(s.reps) || 0), 0);
  countEl.textContent = `${todaySets.length} SERIES · VOL ${formatNumber(totalVol, 0)}`;

  if (todaySets.length === 0) {
    listEl.innerHTML =
      '<div class="empty-state">AÚN NO LLEVAS SERIES REGISTRADAS EL DÍA DE HOY.</div>';
    return;
  }

  listEl.innerHTML = buildGroupedSetsCardsHtml(todaySets);
}

function selectExerciseInGroupTab(exName, scrollToLogger = false) {
  if (!exName) return;
  state.prefs.groupSelectedExercise = exName;
  state.prefs.selectedExerciseName = exName;
  saveLocalPrefs();

  preloadGroupExerciseInputs(exName);
  renderGroupsTab();
  renderExerciseSelect();

  if (scrollToLogger) {
    const zone = document.getElementById('groupInlineLogger');
    if (zone) zone.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
}

function stepGroupExercise(direction) {
  const groups = getActiveGroups();
  const activeGroup = groups.find((g) => g.client_id === state.prefs.activeGroupClientId);
  if (!activeGroup || activeGroup.exercises.length === 0) return;

  const list = activeGroup.exercises;
  const currIdx = Math.max(0, list.indexOf(state.prefs.groupSelectedExercise));
  const nextIdx = (currIdx + direction + list.length) % list.length;
  selectExerciseInGroupTab(list[nextIdx], false);
}

function jumpToNextPendingGroupExercise() {
  const groups = getActiveGroups();
  const activeGroup = groups.find((g) => g.client_id === state.prefs.activeGroupClientId);
  if (!activeGroup || activeGroup.exercises.length === 0) return;

  const { weekCounts } = getWeekSetCountsByExercise(getLocalISODate());
  const list = activeGroup.exercises;
  const currIdx = Math.max(0, list.indexOf(state.prefs.groupSelectedExercise));

  for (let offset = 1; offset <= list.length; offset += 1) {
    const candidate = list[(currIdx + offset) % list.length];
    if ((weekCounts.get(candidate) || 0) === 0) {
      selectExerciseInGroupTab(candidate, false);
      showToast(`SIGUIENTE PENDIENTE: ${candidate.toUpperCase()}`);
      return;
    }
  }

  showToast('¡TODOS LOS EJERCICIOS DE ESTE GRUPO YA ESTÁN HECHOS ESTA SEMANA!');
}

function handleSaveGroupSet() {
  const groups = getActiveGroups();
  const activeGroup = groups.find((g) => g.client_id === state.prefs.activeGroupClientId);
  const exName = state.prefs.groupSelectedExercise;

  if (!activeGroup || !exName) {
    showToast('ELIGE UN GRUPO Y UN EJERCICIO PRIMERO');
    return;
  }

  const workoutDate = getLocalISODate();
  const weight = Math.max(0, parseFloat(document.getElementById('grpWeightInput').value) || 0);
  const reps = Math.max(0, parseInt(document.getElementById('grpRepsInput').value, 10) || 0);
  const comment = document.getElementById('grpCommentInput').value.trim();

  recordWorkoutSet({
    exName,
    workoutDate,
    weight,
    reps,
    comment,
    clearCommentInputId: 'grpCommentInput'
  });
}

// Constructor de grupos (Bloque 3)
function renderGroupBuilderPickers() {
  populateExerciseFilterSelects('groupAddCategoryFilter', 'groupExercisePicker');
  renderGroupDraftList();
}

function renderGroupDraftList() {
  const listEl = document.getElementById('groupDraftList');
  const countLbl = document.getElementById('builderCountLabel');
  if (!listEl) return;

  countLbl.textContent = String(state.groupDraftExercises.length);

  if (state.groupDraftExercises.length === 0) {
    listEl.innerHTML =
      '<div class="empty-state">ELIGE UN EJERCICIO ARRIBA Y PULSA &laquo;+ AÑADIR&raquo;.</div>';
    return;
  }

  listEl.innerHTML = state.groupDraftExercises
    .map(
      (exName, idx) => `
        <div class="draft-item">
          <span class="draft-item-name">${idx + 1}. ${escapeHtml(exName)}</span>
          <div class="draft-item-actions">
            <button type="button" class="draft-ctrl-btn" data-draft-up="${idx}" title="Subir">&#9650;</button>
            <button type="button" class="draft-ctrl-btn" data-draft-down="${idx}" title="Bajar">&#9660;</button>
            <button type="button" class="draft-ctrl-btn" data-draft-rem="${idx}" title="Quitar">&#10005;</button>
          </div>
        </div>
      `
    )
    .join('');
}

function resetGroupBuilder() {
  document.getElementById('editingGroupClientId').value = '';
  document.getElementById('groupBuilderTitle').textContent = '3. CREAR NUEVO GRUPO';
  document.getElementById('groupNameInput').value = '';
  document.getElementById('btnDeleteGroup').classList.add('hidden');
  state.groupDraftExercises = [];
  renderGroupDraftList();
}

function loadGroupIntoBuilder(clientId) {
  const grp = getActiveGroups().find((g) => g.client_id === clientId);
  if (!grp) {
    showToast('SELECCIONA UN GRUPO PARA EDITAR');
    return;
  }
  document.getElementById('editingGroupClientId').value = grp.client_id;
  document.getElementById('groupBuilderTitle').textContent = '3. EDITANDO GRUPO ACTUAL';
  document.getElementById('groupNameInput').value = grp.name;
  document.getElementById('btnDeleteGroup').classList.remove('hidden');
  state.groupDraftExercises = [...grp.exercises];
  renderGroupDraftList();

  const box = document.getElementById('groupBuilderBox');
  if (box) box.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function addPickedExerciseToDraft() {
  const exName = document.getElementById('groupExercisePicker').value;
  if (!exName) return;
  if (state.groupDraftExercises.includes(exName)) {
    showToast('YA ESTÁ EN LA LISTA DEL GRUPO');
    return;
  }
  state.groupDraftExercises.push(exName);
  renderGroupDraftList();
}

function saveGroupFromBuilder() {
  const name = document.getElementById('groupNameInput').value.trim();
  const editingId = document.getElementById('editingGroupClientId').value;

  if (!name) {
    showToast('PONLE UN NOMBRE AL GRUPO (EJ. MIÉRCOLES)');
    return;
  }
  if (state.groupDraftExercises.length === 0) {
    showToast('AÑADE AL MENOS 1 EJERCICIO AL GRUPO');
    return;
  }

  if (editingId) {
    const existing = state.groups.find((g) => g.client_id === editingId);
    if (existing) {
      existing.name = name;
      existing.exercises = [...state.groupDraftExercises];
      existing.sync_status = 'pending';
      state.prefs.activeGroupClientId = existing.client_id;
      state.prefs.groupSelectedExercise = existing.exercises[0] || '';
    }
  } else {
    const maxOrder = getActiveGroups().reduce((m, g) => Math.max(m, Number(g.sort_order) || 0), 0);
    const newGrp = {
      id: null,
      client_id: generateUUID(),
      name,
      exercises: [...state.groupDraftExercises],
      sort_order: maxOrder + 1,
      sync_status: 'pending'
    };
    state.groups.push(newGrp);
    state.prefs.activeGroupClientId = newGrp.client_id;
    state.prefs.groupSelectedExercise = newGrp.exercises[0] || '';
  }

  saveLocalGroups();
  saveLocalPrefs();
  resetGroupBuilder();
  preloadGroupExerciseInputs(state.prefs.groupSelectedExercise);
  renderGroupsTab();
  updateSyncBadge();
  showToast(`GRUPO GUARDADO: ${name.toUpperCase()}`);
  window.scrollTo({ top: 0, behavior: 'smooth' });
  syncWithSupabase(false);
}

function deleteEditingGroup() {
  const editingId = document.getElementById('editingGroupClientId').value;
  const target = state.groups.find((g) => g.client_id === editingId);
  if (!target) return;

  if (!window.confirm(`¿Eliminar el grupo "${target.name}"?`)) return;

  if (!target.id && (!state.isConfigured || !state.user)) {
    state.groups = state.groups.filter((g) => g.client_id !== editingId);
  } else {
    target.sync_status = 'pending_delete';
  }

  saveLocalGroups();
  const remaining = getActiveGroups();
  state.prefs.activeGroupClientId = remaining.length > 0 ? remaining[0].client_id : '';
  state.prefs.groupSelectedExercise = '';
  saveLocalPrefs();

  resetGroupBuilder();
  renderGroupsTab();
  updateSyncBadge();
  showToast('GRUPO ELIMINADO');
  syncWithSupabase(false);
}

// ============================================================================
// PESTAÑA 1 (DERECHA - REGISTRO LIBRE) Y GUARDADO COMPARTIDO DE SERIES
// ============================================================================
function selectExerciseInTodayPanel(exName) {
  if (!exName) return;
  const exObj = state.exercises.find((e) => e.name === exName);
  if (exObj && state.prefs.selectedCategory !== 'ALL' && state.prefs.selectedCategory !== exObj.category) {
    state.prefs.selectedCategory = exObj.category;
  }
  state.prefs.selectedExerciseName = exName;
  saveLocalPrefs();

  renderCategoryPills();
  renderExerciseSelect();

  if (window.innerWidth < 880) {
    switchMobileResumenCol('colToday');
  }
  showToast(`CARGADO: ${exName.toUpperCase()}`);
}

function switchMobileResumenCol(colId) {
  state.mobileActiveCol = colId;
  ['colSummary', 'colToday'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.classList.toggle('mobile-hidden-col', id !== colId);
  });
  document.querySelectorAll('.mobile-col-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.col === colId);
  });
}

function getCategories() {
  const set = new Set();
  state.exercises.forEach((ex) => {
    if (ex.category) set.add(ex.category.trim());
  });
  getActiveSets().forEach((s) => {
    if (s.exercise_category) set.add(s.exercise_category.trim());
  });
  return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'));
}

function renderCategoryPills() {
  const container = document.getElementById('categoryPills');
  const categories = getCategories();
  const allCats = ['ALL', ...categories];

  if (state.prefs.selectedCategory !== 'ALL' && !categories.includes(state.prefs.selectedCategory)) {
    state.prefs.selectedCategory = 'ALL';
  }

  container.innerHTML = allCats
    .map((cat) => {
      const active = state.prefs.selectedCategory === cat ? 'active' : '';
      const label = cat === 'ALL' ? 'TODAS' : escapeHtml(cat.toUpperCase());
      return `<button type="button" class="cat-pill ${active}" data-cat="${escapeHtml(cat)}">${label}</button>`;
    })
    .join('');

  const datalist = document.getElementById('categorySuggestions');
  datalist.innerHTML = categories.map((c) => `<option value="${escapeHtml(c)}"></option>`).join('');
}

function renderExerciseSelect() {
  const select = document.getElementById('exerciseSelect');
  const cat = state.prefs.selectedCategory;
  const filtered = state.exercises.filter((ex) => cat === 'ALL' || ex.category === cat);

  if (filtered.length === 0) {
    select.innerHTML = '<option value="">-- CREA UN EJERCICIO --</option>';
    return;
  }

  const exists = filtered.some((ex) => ex.name === state.prefs.selectedExerciseName);
  if (!exists) {
    state.prefs.selectedExerciseName = filtered[0].name;
    saveLocalPrefs();
  }

  select.innerHTML = filtered
    .map((ex) => {
      const sel = ex.name === state.prefs.selectedExerciseName ? 'selected' : '';
      const label = cat === 'ALL' ? `${ex.name} [${ex.category}]` : ex.name;
      return `<option value="${escapeHtml(ex.name)}" ${sel}>${escapeHtml(label)}</option>`;
    })
    .join('');

  preloadLastSetForSelectedExercise();
}

function getLastRecordedSet(exerciseName) {
  if (!exerciseName) return null;
  const active = getActiveSets().filter((s) => s.exercise_name === exerciseName);
  if (active.length === 0) return null;
  const sorted = sortSetsChronologically(active);
  return sorted[sorted.length - 1];
}

function preloadLastSetForSelectedExercise() {
  const exName = document.getElementById('exerciseSelect').value;
  const banner = document.getElementById('lastSetBanner');
  if (!exName) {
    banner.textContent = 'ÚLTIMA VEZ: SELECCIONA UN EJERCICIO';
    return;
  }

  const lastSet = getLastRecordedSet(exName);
  const exObj = state.exercises.find((e) => e.name === exName);

  if (!lastSet) {
    banner.textContent = `ÚLTIMA VEZ (${exName}): SIN SERIES PREVIAS`;
    if (exObj) {
      setWeightUnitUI(normalizeUnit(exObj.default_unit));
    }
    return;
  }

  document.getElementById('weightInput').value = formatNumber(lastSet.weight);
  document.getElementById('repsInput').value = String(lastSet.reps);
  setWeightUnitUI(normalizeUnit(lastSet.weight_unit));

  const noteSnippet = lastSet.comment ? ` — "${lastSet.comment}"` : '';
  banner.textContent = `Última vez (${lastSet.workout_date}): ${formatNumber(lastSet.weight)} ${lastSet.weight_unit.toUpperCase()} × ${lastSet.reps} reps${noteSnippet}`;
}

function setWeightUnitUI(unit) {
  const norm = normalizeUnit(unit);
  state.prefs.weightUnit = norm;
  const upper = norm.toUpperCase();
  document.querySelectorAll('.js-unit-toggle').forEach((btn) => {
    btn.textContent = upper;
  });
  document.querySelectorAll('.js-weight-unit-label').forEach((lbl) => {
    lbl.textContent = upper;
  });
  saveLocalPrefs();
}

function adjustInputWeight(inputId, delta) {
  const input = document.getElementById(inputId);
  const current = parseFloat(input.value) || 0;
  const next = Math.max(0, Math.round((current + delta) * 100) / 100);
  input.value = formatNumber(next);
}

function adjustInputReps(inputId, delta) {
  const input = document.getElementById(inputId);
  const current = parseInt(input.value, 10) || 0;
  const next = Math.max(0, current + delta);
  input.value = String(next);
}

function recordWorkoutSet({ exName, workoutDate, weight, reps, comment, clearCommentInputId }) {
  unlockAudioContext();

  const unit = normalizeUnit(state.prefs.weightUnit);
  const exObj = state.exercises.find((e) => e.name === exName);
  const daySets = getActiveSets().filter((s) => s.workout_date === workoutDate);
  const maxOrder = daySets.reduce((max, s) => Math.max(max, Number(s.set_order) || 0), 0);
  const nowIso = new Date().toISOString();

  const newSet = {
    id: null,
    client_id: generateUUID(),
    exercise_id: exObj?.id || null,
    exercise_name: exName,
    exercise_category: exObj?.category || 'Other',
    workout_date: workoutDate,
    set_order: maxOrder + 1,
    weight,
    weight_unit: unit,
    reps,
    comment,
    sync_status: 'pending',
    created_at: nowIso,
    updated_at: nowIso
  };

  state.sets.push(newSet);
  state.sets = sortSetsChronologically(state.sets);
  saveLocalSets();

  if (clearCommentInputId) {
    const cInput = document.getElementById(clearCommentInputId);
    if (cInput) cInput.value = '';
  }

  preloadLastSetForSelectedExercise();
  if (state.prefs.groupSelectedExercise === exName) {
    preloadGroupExerciseInputs(exName);
  }
  renderTodaySession();
  renderSummaryColumn();
  renderGroupsTab();
  renderHistoryView();
  if (!document.getElementById('viewCharts').classList.contains('hidden')) {
    renderChartsView();
  }
  updateSyncBadge();

  showToast(`GUARDADO: ${formatNumber(weight)} ${unit.toUpperCase()} × ${reps}`);

  if (document.getElementById('autoStartTimer').checked) {
    resetAndStartTimer();
  }

  syncWithSupabase(false);
}

function handleSaveTodaySet() {
  const exName = document.getElementById('exerciseSelect').value;
  if (!exName) {
    showToast('SELECCIONA UN EJERCICIO PRIMERO');
    return;
  }

  const workoutDate = document.getElementById('workoutDate').value || getLocalISODate();
  const weight = Math.max(0, parseFloat(document.getElementById('weightInput').value) || 0);
  const reps = Math.max(0, parseInt(document.getElementById('repsInput').value, 10) || 0);
  const comment = document.getElementById('commentInput').value.trim();

  recordWorkoutSet({
    exName,
    workoutDate,
    weight,
    reps,
    comment,
    clearCommentInputId: 'commentInput'
  });
}

function buildGroupedSetsCardsHtml(setsList) {
  const groups = [];
  const groupMap = new Map();
  setsList.forEach((s) => {
    if (!groupMap.has(s.exercise_name)) {
      const grp = {
        exercise_name: s.exercise_name,
        category: s.exercise_category || 'Other',
        sets: []
      };
      groupMap.set(s.exercise_name, grp);
      groups.push(grp);
    }
    groupMap.get(s.exercise_name).sets.push(s);
  });

  return groups
    .map((grp) => {
      const rowsHtml = grp.sets.map((s, idx) => renderSetRowHtml(s, idx + 1)).join('');
      return `
        <div class="group-card">
          <div class="group-card-head">
            <span class="group-title">${escapeHtml(grp.exercise_name)}</span>
            <span class="group-meta">${escapeHtml(grp.category.toUpperCase())} · ${grp.sets.length} SERIES</span>
          </div>
          ${rowsHtml}
        </div>
      `;
    })
    .join('');
}

function renderTodaySession() {
  const targetDate = document.getElementById('workoutDate').value || getLocalISODate();
  const titleEl = document.getElementById('todaySessionTitle');
  const summaryEl = document.getElementById('todaySessionSummary');
  const container = document.getElementById('todaySetsList');

  const isToday = targetDate === getLocalISODate();
  titleEl.textContent = isToday ? `SERIES DE HOY (${targetDate})` : `SERIES (${targetDate})`;

  const daySets = sortSetsChronologically(
    getActiveSets().filter((s) => s.workout_date === targetDate)
  );

  const totalVolume = daySets.reduce((acc, s) => acc + (Number(s.weight) || 0) * (Number(s.reps) || 0), 0);
  summaryEl.textContent = `${daySets.length} SERIES · VOL ${formatNumber(totalVolume, 0)}`;

  if (daySets.length === 0) {
    container.innerHTML =
      '<div class="empty-state">SIN SERIES REGISTRADAS EN ESTA FECHA.</div>';
    return;
  }

  container.innerHTML = buildGroupedSetsCardsHtml(daySets);
}

function renderSetRowHtml(s, indexNum) {
  const est1rm = calcEpley1RM(s.weight, s.reps);
  const syncBadge =
    s.sync_status === 'synced'
      ? '<span class="sync-dot">OK</span>'
      : '<span class="sync-dot pending">PEND</span>';
  const commentHtml = s.comment
    ? `<div class="set-comment">&gt; ${escapeHtml(s.comment)}</div>`
    : '';

  return `
    <div class="set-item">
      <div class="set-main">
        <div class="set-metrics">
          <span class="set-index">#${indexNum}</span>
          <span class="set-numbers">${formatNumber(s.weight)} ${escapeHtml(s.weight_unit.toUpperCase())} × ${s.reps}</span>
          <span class="set-epley">1RM~${formatNumber(est1rm, 1)}</span>
          ${syncBadge}
        </div>
        ${commentHtml}
      </div>
      <div class="set-actions">
        <button type="button" class="mini-btn" data-edit-id="${escapeHtml(s.client_id)}">EDIT</button>
        <button type="button" class="mini-btn mini-btn-del" data-del-id="${escapeHtml(s.client_id)}">DEL</button>
      </div>
    </div>
  `;
}

// ============================================================================
// CRONÓMETRO DE DESCANSO + WEB AUDIO API BEEP + VIBRACIÓN ANDROID
// ============================================================================
function updateTimerVisibility() {
  const timerBox = document.getElementById('timerBar');
  if (!timerBox) return;
  const isTrainingView = state.activeViewId === 'viewToday' || state.activeViewId === 'viewGroups';
  timerBox.classList.toggle('hidden', !isTrainingView && !state.timer.running);
  timerBox.classList.toggle('wide-timer', state.activeViewId === 'viewToday');
}

function unlockAudioContext() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!state.audioCtx) {
      state.audioCtx = new AudioCtx();
    }
    if (state.audioCtx.state === 'suspended') {
      state.audioCtx.resume();
    }
  } catch (_) {
    // Ignorar restricción sin gesto
  }
}

function playCrtBeep() {
  try {
    unlockAudioContext();
    const ctx = state.audioCtx;
    if (!ctx) return;

    const pulses = [
      { start: 0, dur: 0.11, freq: 980 },
      { start: 0.16, dur: 0.11, freq: 980 },
      { start: 0.32, dur: 0.22, freq: 1320 }
    ];

    pulses.forEach((p) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(p.freq, ctx.currentTime + p.start);

      gain.gain.setValueAtTime(0.0001, ctx.currentTime + p.start);
      gain.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + p.start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + p.start + p.dur);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(ctx.currentTime + p.start);
      osc.stop(ctx.currentTime + p.start + p.dur + 0.02);
    });
  } catch (_) {
    // Fallback silencioso
  }

  if (typeof navigator.vibrate === 'function') {
    navigator.vibrate([220, 90, 220, 90, 320]);
  }
}

function formatTimerMMSS(ms) {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function updateTimerDisplay() {
  const display = document.getElementById('timerDisplay');
  const toggleBtn = document.getElementById('btnTimerToggle');
  display.textContent = formatTimerMMSS(state.timer.remainingMs);
  display.classList.toggle('timer-running', state.timer.running);
  toggleBtn.textContent = state.timer.running ? 'PAUSAR' : 'INICIAR';
  updateTimerVisibility();
}

function setTimerDuration(seconds) {
  const cleanSec = Math.min(999, Math.max(5, Math.round(Number(seconds) || 90)));
  state.timer.durationSec = cleanSec;
  state.prefs.restSeconds = cleanSec;
  saveLocalPrefs();

  document.getElementById('customTimerInput').value = String(cleanSec);
  document.querySelectorAll('.timer-presets .preset-btn[data-seconds]').forEach((btn) => {
    btn.classList.toggle('active', Number(btn.dataset.seconds) === cleanSec);
  });

  stopTimerLoop();
  state.timer.remainingMs = cleanSec * 1000;
  document.getElementById('timerDisplay').classList.remove('timer-done');
  updateTimerDisplay();
}

function stopTimerLoop() {
  if (state.timer.intervalId) {
    clearInterval(state.timer.intervalId);
    state.timer.intervalId = null;
  }
  state.timer.running = false;
  state.timer.endTime = null;
}

function toggleTimer() {
  unlockAudioContext();
  const display = document.getElementById('timerDisplay');
  display.classList.remove('timer-done');

  if (state.timer.running) {
    state.timer.remainingMs = Math.max(0, state.timer.endTime - Date.now());
    stopTimerLoop();
    updateTimerDisplay();
    return;
  }

  if (state.timer.remainingMs <= 0) {
    state.timer.remainingMs = state.timer.durationSec * 1000;
  }

  state.timer.running = true;
  state.timer.endTime = Date.now() + state.timer.remainingMs;
  updateTimerDisplay();

  state.timer.intervalId = setInterval(() => {
    const left = state.timer.endTime - Date.now();
    if (left <= 0) {
      state.timer.remainingMs = 0;
      stopTimerLoop();
      updateTimerDisplay();
      display.classList.add('timer-done');
      playCrtBeep();
      showToast('¡DESCANSO TERMINADO!');
      return;
    }
    state.timer.remainingMs = left;
    updateTimerDisplay();
  }, 200);
}

function resetAndStartTimer() {
  stopTimerLoop();
  state.timer.remainingMs = state.timer.durationSec * 1000;
  toggleTimer();
}

function adjustActiveTimerSeconds(deltaSec) {
  if (state.timer.running && state.timer.endTime) {
    state.timer.endTime += deltaSec * 1000;
    state.timer.remainingMs = Math.max(0, state.timer.endTime - Date.now());
    updateTimerDisplay();
  } else {
    setTimerDuration(state.timer.durationSec + deltaSec);
  }
}

// ============================================================================
// PESTAÑA 3 "HISTORIAL" + EDICIÓN Y BORRADO
// ============================================================================
function populateExerciseFilterSelects(catSelectId, exSelectId) {
  const catSelect = document.getElementById(catSelectId);
  const exSelect = document.getElementById(exSelectId);
  if (!catSelect || !exSelect) return;

  const prevCat = catSelect.value || 'ALL';
  const prevEx = exSelect.value;

  const categories = getCategories();
  catSelect.innerHTML =
    '<option value="ALL">TODAS LAS CATEGORÍAS</option>' +
    categories.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c.toUpperCase())}</option>`).join('');

  if (prevCat === 'ALL' || categories.includes(prevCat)) {
    catSelect.value = prevCat;
  }

  const activeCat = catSelect.value;
  const exNamesSet = new Set(
    state.exercises
      .filter((e) => activeCat === 'ALL' || e.category === activeCat)
      .map((e) => e.name)
  );
  getActiveSets().forEach((s) => {
    if (activeCat === 'ALL' || s.exercise_category === activeCat) {
      exNamesSet.add(s.exercise_name);
    }
  });

  const exNames = Array.from(exNamesSet).sort((a, b) => a.localeCompare(b, 'es'));
  if (exNames.length === 0) {
    exSelect.innerHTML = '<option value="">-- SIN EJERCICIOS --</option>';
    return;
  }

  exSelect.innerHTML = exNames
    .map((name) => `<option value="${escapeHtml(name)}">${escapeHtml(name)}</option>`)
    .join('');

  if (prevEx && exNames.includes(prevEx)) {
    exSelect.value = prevEx;
  } else if (exNames.includes(state.prefs.selectedExerciseName)) {
    exSelect.value = state.prefs.selectedExerciseName;
  }
}

function renderHistoryView() {
  const mode = state.prefs.historyMode;
  const container = document.getElementById('historyContainer');
  const statsBar = document.getElementById('historyStatsBar');
  const activeSets = sortSetsChronologically(getActiveSets());

  document.getElementById('btnHistByDate').classList.toggle('crt-btn-primary', mode === 'date');
  document.getElementById('btnHistByExercise').classList.toggle('crt-btn-primary', mode === 'exercise');
  document.getElementById('histDateFilterWrap').classList.toggle('hidden', mode !== 'date');
  document.getElementById('histExerciseFilterWrap').classList.toggle('hidden', mode !== 'exercise');

  if (activeSets.length === 0) {
    statsBar.innerHTML = '<span>SERIES TOTALES: <strong>0</strong></span>';
    container.innerHTML = '<div class="empty-state">AÚN NO HAY SERIES EN TU HISTORIAL.</div>';
    return;
  }

  if (mode === 'date') {
    const query = document.getElementById('histSearchInput').value.trim().toLowerCase();
    const filtered = query
      ? activeSets.filter(
          (s) =>
            s.workout_date.toLowerCase().includes(query) ||
            (s.exercise_name || '').toLowerCase().includes(query) ||
            (s.exercise_category || '').toLowerCase().includes(query) ||
            (s.comment || '').toLowerCase().includes(query)
        )
      : activeSets;

    const byDate = new Map();
    filtered.forEach((s) => {
      if (!byDate.has(s.workout_date)) byDate.set(s.workout_date, []);
      byDate.get(s.workout_date).push(s);
    });

    const datesDesc = Array.from(byDate.keys()).sort((a, b) => b.localeCompare(a));
    const totalVol = filtered.reduce((sum, s) => sum + (Number(s.weight) || 0) * (Number(s.reps) || 0), 0);

    statsBar.innerHTML = `
      <span>DÍAS: <strong>${datesDesc.length}</strong></span>
      <span>SERIES: <strong>${filtered.length}</strong></span>
      <span>VOLUMEN: <strong>${formatNumber(totalVol, 0)}</strong></span>
    `;

    if (datesDesc.length === 0) {
      container.innerHTML = '<div class="empty-state">SIN RESULTADOS PARA ESA BÚSQUEDA.</div>';
      return;
    }

    container.innerHTML = datesDesc
      .map((date) => {
        const daySets = byDate.get(date);
        const dayVol = daySets.reduce((sum, s) => sum + (Number(s.weight) || 0) * (Number(s.reps) || 0), 0);

        const exGroups = [];
        const exMap = new Map();
        daySets.forEach((s) => {
          if (!exMap.has(s.exercise_name)) {
            const g = { name: s.exercise_name, cat: s.exercise_category || 'Other', sets: [] };
            exMap.set(s.exercise_name, g);
            exGroups.push(g);
          }
          exMap.get(s.exercise_name).sets.push(s);
        });

        const bodyHtml = exGroups
          .map(
            (g) => `
              <div class="exercise-subhead">${escapeHtml(g.name)} [${escapeHtml(g.cat)}]</div>
              ${g.sets.map((s, idx) => renderSetRowHtml(s, idx + 1)).join('')}
            `
          )
          .join('');

        return `
          <div class="group-card">
            <div class="group-card-head">
              <span class="group-title">${escapeHtml(date)}</span>
              <span class="group-meta">${exGroups.length} EJ · ${daySets.length} SERIES · VOL ${formatNumber(dayVol, 0)}</span>
            </div>
            ${bodyHtml}
          </div>
        `;
      })
      .join('');
  } else {
    const selectedEx = document.getElementById('histExerciseSelect').value;
    const exSets = activeSets.filter((s) => s.exercise_name === selectedEx);

    const byDate = new Map();
    exSets.forEach((s) => {
      if (!byDate.has(s.workout_date)) byDate.set(s.workout_date, []);
      byDate.get(s.workout_date).push(s);
    });

    const datesDesc = Array.from(byDate.keys()).sort((a, b) => b.localeCompare(a));
    const bestWeight = exSets.reduce((m, s) => Math.max(m, Number(s.weight) || 0), 0);
    const best1RM = exSets.reduce((m, s) => Math.max(m, calcEpley1RM(s.weight, s.reps)), 0);

    statsBar.innerHTML = `
      <span>SESIONES: <strong>${datesDesc.length}</strong></span>
      <span>SERIES: <strong>${exSets.length}</strong></span>
      <span>PR PESO: <strong>${formatNumber(bestWeight)}</strong></span>
      <span>1RM: <strong>${formatNumber(best1RM, 1)}</strong></span>
    `;

    if (datesDesc.length === 0) {
      container.innerHTML = '<div class="empty-state">SIN SERIES EN ESTE EJERCICIO.</div>';
      return;
    }

    container.innerHTML = datesDesc
      .map((date) => {
        const daySets = byDate.get(date);
        const dayVol = daySets.reduce((sum, s) => sum + (Number(s.weight) || 0) * (Number(s.reps) || 0), 0);
        return `
          <div class="group-card">
            <div class="group-card-head">
              <span class="group-title">${escapeHtml(date)}</span>
              <span class="group-meta">${daySets.length} SERIES · VOL ${formatNumber(dayVol, 0)}</span>
            </div>
            ${daySets.map((s, idx) => renderSetRowHtml(s, idx + 1)).join('')}
          </div>
        `;
      })
      .join('');
  }
}

function openEditModal(clientId) {
  const target = getActiveSets().find((s) => s.client_id === clientId);
  if (!target) return;

  document.getElementById('editClientId').value = target.client_id;
  document.getElementById('editExerciseLabel').textContent = `${target.exercise_name} [${target.exercise_category || 'Other'}]`;
  document.getElementById('editDateInput').value = target.workout_date;
  document.getElementById('editWeightInput').value = formatNumber(target.weight);
  document.getElementById('editUnitSelect').value = normalizeUnit(target.weight_unit);
  document.getElementById('editRepsInput').value = String(target.reps);
  document.getElementById('editCommentInput').value = target.comment || '';

  document.getElementById('editModal').classList.remove('hidden');
}

function closeEditModal() {
  document.getElementById('editModal').classList.add('hidden');
}

function saveEditedSet() {
  const clientId = document.getElementById('editClientId').value;
  const target = state.sets.find((s) => s.client_id === clientId);
  if (!target) return;

  target.workout_date = document.getElementById('editDateInput').value || target.workout_date;
  target.weight = Math.max(0, parseFloat(document.getElementById('editWeightInput').value) || 0);
  target.weight_unit = normalizeUnit(document.getElementById('editUnitSelect').value);
  target.reps = Math.max(0, parseInt(document.getElementById('editRepsInput').value, 10) || 0);
  target.comment = document.getElementById('editCommentInput').value.trim();
  target.updated_at = new Date().toISOString();
  target.sync_status = 'pending';

  state.sets = sortSetsChronologically(state.sets);
  saveLocalSets();
  closeEditModal();

  refreshAllViews();
  updateSyncBadge();
  showToast('SERIE ACTUALIZADA');
  syncWithSupabase(false);
}

function deleteSetByClientId(clientId) {
  const target = state.sets.find((s) => s.client_id === clientId);
  if (!target) return;

  const ok = window.confirm(
    `¿Borrar serie de ${target.exercise_name} (${formatNumber(target.weight)} ${target.weight_unit} × ${target.reps})?`
  );
  if (!ok) return;

  if (!target.id && (!state.isConfigured || !state.user)) {
    state.sets = state.sets.filter((s) => s.client_id !== clientId);
  } else {
    target.sync_status = 'pending_delete';
    target.updated_at = new Date().toISOString();
  }

  saveLocalSets();
  closeEditModal();
  refreshAllViews();
  updateSyncBadge();
  showToast('SERIE BORRADA');
  syncWithSupabase(false);
}

// ============================================================================
// MODAL NUEVO EJERCICIO
// ============================================================================
function openNewExerciseModal() {
  document.getElementById('newExerciseName').value = '';
  document.getElementById('newExerciseCategory').value =
    state.prefs.selectedCategory !== 'ALL' ? state.prefs.selectedCategory : '';
  document.getElementById('newExerciseUnit').value = state.prefs.weightUnit || 'kg';
  document.getElementById('exerciseModal').classList.remove('hidden');
  document.getElementById('newExerciseName').focus();
}

function closeNewExerciseModal() {
  document.getElementById('exerciseModal').classList.add('hidden');
}

function createNewExercise() {
  const name = document.getElementById('newExerciseName').value.trim();
  const category = document.getElementById('newExerciseCategory').value.trim() || 'Other';
  const unit = normalizeUnit(document.getElementById('newExerciseUnit').value);

  if (!name) {
    showToast('ESCRIBE UN NOMBRE PARA EL EJERCICIO');
    return;
  }

  const duplicate = state.exercises.find((e) => e.name.toLowerCase() === name.toLowerCase());
  if (duplicate) {
    state.prefs.selectedCategory = duplicate.category;
    state.prefs.selectedExerciseName = duplicate.name;
    saveLocalPrefs();
    closeNewExerciseModal();
    refreshAllViews();
    showToast('ESE EJERCICIO YA EXISTE');
    return;
  }

  state.exercises.push({
    id: null,
    client_id: generateUUID(),
    name,
    category,
    default_unit: unit,
    sync_status: 'pending'
  });
  state.exercises.sort((a, b) => a.name.localeCompare(b.name, 'es'));
  saveLocalExercises();

  state.prefs.selectedCategory = category;
  state.prefs.selectedExerciseName = name;
  saveLocalPrefs();

  closeNewExerciseModal();
  refreshAllViews();
  updateSyncBadge();
  showToast(`CREADO: ${name.toUpperCase()}`);
  syncWithSupabase(false);
}

// ============================================================================
// PESTAÑA 4 "GRÁFICAS" CON CHART.JS
// ============================================================================
function renderChartsView() {
  const exName = document.getElementById('chartExerciseSelect').value;
  const kpiGrid = document.getElementById('chartKpiGrid');
  const emptyState = document.getElementById('chartEmptyState');
  const canvas = document.getElementById('progressChart');

  let exSets = sortSetsChronologically(
    getActiveSets().filter((s) => s.exercise_name === exName)
  );

  if (state.prefs.chartRangeDays > 0) {
    const cutoff = shiftISODate(getLocalISODate(), -state.prefs.chartRangeDays);
    exSets = exSets.filter((s) => s.workout_date >= cutoff);
  }

  const sessionMap = new Map();
  exSets.forEach((s) => {
    if (!sessionMap.has(s.workout_date)) {
      sessionMap.set(s.workout_date, {
        date: s.workout_date,
        maxWeight: 0,
        volume: 0,
        epley1rm: 0,
        unit: normalizeUnit(s.weight_unit)
      });
    }
    const entry = sessionMap.get(s.workout_date);
    const w = Number(s.weight) || 0;
    const r = Number(s.reps) || 0;
    entry.maxWeight = Math.max(entry.maxWeight, w);
    entry.volume += w * r;
    entry.epley1rm = Math.max(entry.epley1rm, calcEpley1RM(w, r));
  });

  const sessions = Array.from(sessionMap.values()).sort((a, b) => a.date.localeCompare(b.date));
  const unitLabel = (sessions[sessions.length - 1]?.unit || state.prefs.weightUnit || 'kg').toUpperCase();

  const bestMaxW = sessions.reduce((m, s) => Math.max(m, s.maxWeight), 0);
  const bestVol = sessions.reduce((m, s) => Math.max(m, s.volume), 0);
  const best1RM = sessions.reduce((m, s) => Math.max(m, s.epley1rm), 0);

  kpiGrid.innerHTML = `
    <div class="kpi-card">
      <span class="kpi-label">PR PESO</span>
      <span class="kpi-val">${formatNumber(bestMaxW)} ${unitLabel}</span>
    </div>
    <div class="kpi-card">
      <span class="kpi-label">MÁX VOLUMEN</span>
      <span class="kpi-val">${formatNumber(bestVol, 0)} ${unitLabel}</span>
    </div>
    <div class="kpi-card">
      <span class="kpi-label">MEJOR 1RM</span>
      <span class="kpi-val">${formatNumber(best1RM, 1)} ${unitLabel}</span>
    </div>
  `;

  if (sessions.length === 0 || typeof window.Chart === 'undefined') {
    emptyState.classList.remove('hidden');
    if (state.chartInstance) {
      state.chartInstance.destroy();
      state.chartInstance = null;
    }
    return;
  }

  emptyState.classList.add('hidden');

  const metricConfig = {
    maxWeight: {
      label: `PESO MÁXIMO (${unitLabel})`,
      values: sessions.map((s) => Number(s.maxWeight.toFixed(2)))
    },
    volume: {
      label: `VOLUMEN DE SESIÓN (${unitLabel})`,
      values: sessions.map((s) => Number(s.volume.toFixed(1)))
    },
    epley1rm: {
      label: `1RM ESTIMADO EPLEY (${unitLabel})`,
      values: sessions.map((s) => Number(s.epley1rm.toFixed(2)))
    }
  }[state.prefs.chartMetric];

  const labels = sessions.map((s) => s.date);

  if (state.chartInstance) {
    state.chartInstance.destroy();
  }

  const fontMono = "'Consolas', 'Cascadia Mono', 'Courier New', monospace";

  state.chartInstance = new window.Chart(canvas.getContext('2d'), {
    type: 'line',
    data: {
      labels,
      datasets: [
        {
          label: metricConfig.label,
          data: metricConfig.values,
          borderColor: '#FFD700',
          backgroundColor: 'rgba(255, 215, 0, 0.14)',
          pointBackgroundColor: '#FFB800',
          pointBorderColor: '#000000',
          pointBorderWidth: 1.5,
          pointRadius: 4,
          pointHoverRadius: 6,
          borderWidth: 2,
          tension: 0.15,
          fill: true
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: {
        mode: 'index',
        intersect: false
      },
      plugins: {
        legend: {
          labels: {
            color: '#FFD700',
            font: { family: fontMono, size: 12, weight: 'bold' }
          }
        },
        tooltip: {
          backgroundColor: '#000000',
          borderColor: '#FFD700',
          borderWidth: 1,
          titleColor: '#FFD700',
          bodyColor: '#FFB800',
          titleFont: { family: fontMono, size: 12 },
          bodyFont: { family: fontMono, size: 12 }
        }
      },
      scales: {
        x: {
          ticks: {
            color: '#CAAA00',
            maxRotation: 45,
            font: { family: fontMono, size: 10 }
          },
          grid: {
            color: 'rgba(202, 170, 0, 0.18)'
          }
        },
        y: {
          ticks: {
            color: '#CAAA00',
            font: { family: fontMono, size: 11 }
          },
          grid: {
            color: 'rgba(202, 170, 0, 0.22)'
          }
        }
      }
    }
  });
}

// ============================================================================
// EXPORTAR HISTORIAL A CSV EN 1 CLIC
// ============================================================================
function exportHistoryToCSV() {
  const activeSets = sortSetsChronologically(getActiveSets());
  if (activeSets.length === 0) {
    showToast('NO HAY SERIES PARA EXPORTAR');
    return;
  }

  const header = 'Date,Exercise,Category,Weight,Weight Unit,Reps,Distance,Distance Unit,Time,Comment';
  const csvField = (val, alwaysQuote = false) => {
    const str = String(val ?? '');
    if (alwaysQuote || str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = activeSets.map((s) => {
    const fitnotesUnit = normalizeUnit(s.weight_unit) === 'lb' ? 'lbs' : 'kgs';
    const weightFixed = Number(s.weight || 0).toFixed(1);
    return [
      csvField(s.workout_date),
      csvField(s.exercise_name),
      csvField(s.exercise_category || 'Other'),
      csvField(weightFixed),
      csvField(fitnotesUnit),
      csvField(s.reps),
      '',
      '',
      '',
      csvField(s.comment || '', true)
    ].join(',');
  });

  const csvContent = '\uFEFF' + [header, ...rows].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = `gym_crt_export_${getLocalISODate()}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  showToast(`CSV DESCARGADO (${activeSets.length} SERIES)`);
}

// ============================================================================
// NAVEGACIÓN DE 4 PESTAÑAS Y REFRESCO
// ============================================================================
function switchView(targetViewId) {
  state.activeViewId = targetViewId;
  ['viewToday', 'viewGroups', 'viewHistory', 'viewCharts'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.classList.toggle('hidden', id !== targetViewId);
  });

  document.querySelectorAll('.nav-tab').forEach((tab) => {
    tab.classList.toggle('active', tab.dataset.target === targetViewId);
  });

  updateTimerVisibility();

  if (targetViewId === 'viewGroups') {
    renderGroupsTab();
    if (state.prefs.groupSelectedExercise) {
      preloadGroupExerciseInputs(state.prefs.groupSelectedExercise);
    }
  } else if (targetViewId === 'viewHistory') {
    renderHistoryView();
  } else if (targetViewId === 'viewCharts') {
    renderChartsView();
  } else {
    renderSummaryColumn();
    renderTodaySession();
  }
}

function refreshAllViews() {
  renderCategoryPills();
  renderExerciseSelect();
  populateExerciseFilterSelects('histCategorySelect', 'histExerciseSelect');
  populateExerciseFilterSelects('chartCategorySelect', 'chartExerciseSelect');
  renderGroupBuilderPickers();
  renderSummaryColumn();
  renderTodaySession();
  renderGroupsTab();
  if (state.prefs.groupSelectedExercise) {
    preloadGroupExerciseInputs(state.prefs.groupSelectedExercise);
  }
  renderHistoryView();
  if (!document.getElementById('viewCharts').classList.contains('hidden')) {
    renderChartsView();
  }
}

// ============================================================================
// EVENTOS DOM Y SERVICE WORKER
// ============================================================================
function bindEvents() {
  document.getElementById('authForm').addEventListener('submit', handleSignIn);
  document.getElementById('btnSignUp').addEventListener('click', handleSignUp);
  document.getElementById('btnLocalMode').addEventListener('click', enterLocalMode);
  document.getElementById('btnLogout').addEventListener('click', handleLogout);

  document.getElementById('btnSyncNow').addEventListener('click', () => syncWithSupabase(true));
  document.getElementById('btnExportCsv').addEventListener('click', exportHistoryToCSV);
  document.getElementById('btnExportCsvHistory').addEventListener('click', exportHistoryToCSV);

  window.addEventListener('online', () => {
    updateSyncBadge();
    showToast('ONLINE // SINCRONIZANDO...');
    syncWithSupabase(false);
  });
  window.addEventListener('offline', () => {
    updateSyncBadge();
    showToast('OFFLINE // GUARDANDO EN MEMORIA LOCAL');
  });

  // Navegación inferior (4 pestañas)
  document.getElementById('bottomNav').addEventListener('click', (e) => {
    const tab = e.target.closest('.nav-tab');
    if (tab && tab.dataset.target) {
      switchView(tab.dataset.target);
    }
  });

  // Sub-pestañas móviles dentro de RESUMEN
  document.getElementById('resumenMobileTabs').addEventListener('click', (e) => {
    const btn = e.target.closest('.mobile-col-btn');
    if (btn && btn.dataset.col) {
      switchMobileResumenCol(btn.dataset.col);
    }
  });

  // Filtros en RESUMEN
  document.querySelectorAll('.summary-filter-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.summaryFilter = btn.dataset.filter;
      document.querySelectorAll('.summary-filter-btn').forEach((b) => {
        b.classList.toggle('active', b === btn);
      });
      renderSummaryColumn();
    });
  });

  // Pestaña GRUPOS
  document.getElementById('activeGroupSelect').addEventListener('change', (e) => {
    state.prefs.activeGroupClientId = e.target.value;
    state.prefs.groupSelectedExercise = '';
    saveLocalPrefs();
    renderGroupsTab();
    if (state.prefs.groupSelectedExercise) {
      preloadGroupExerciseInputs(state.prefs.groupSelectedExercise);
    }
  });

  document.getElementById('btnEditSelectedGroup').addEventListener('click', () => {
    const cid = document.getElementById('activeGroupSelect').value;
    loadGroupIntoBuilder(cid);
  });

  document.getElementById('btnResetGroupBuilder').addEventListener('click', resetGroupBuilder);
  document.getElementById('btnNewExerciseFromGroups').addEventListener('click', openNewExerciseModal);

  document.getElementById('groupAddCategoryFilter').addEventListener('change', () => {
    populateExerciseFilterSelects('groupAddCategoryFilter', 'groupExercisePicker');
  });

  document.getElementById('btnAddExToGroup').addEventListener('click', addPickedExerciseToDraft);
  document.getElementById('btnSaveGroup').addEventListener('click', saveGroupFromBuilder);
  document.getElementById('btnDeleteGroup').addEventListener('click', deleteEditingGroup);

  document.getElementById('btnGrpPrevEx').addEventListener('click', () => stepGroupExercise(-1));
  document.getElementById('btnGrpNextEx').addEventListener('click', () => stepGroupExercise(1));
  document.getElementById('btnGrpNextPending').addEventListener('click', jumpToNextPendingGroupExercise);

  document.getElementById('btnGrpWeightMinus').addEventListener('click', () => {
    adjustInputWeight('grpWeightInput', -(Number(state.prefs.weightStep) || 2.5));
  });
  document.getElementById('btnGrpWeightPlus').addEventListener('click', () => {
    adjustInputWeight('grpWeightInput', Number(state.prefs.weightStep) || 2.5);
  });
  document.getElementById('btnGrpRepsMinus').addEventListener('click', () => adjustInputReps('grpRepsInput', -1));
  document.getElementById('btnGrpRepsPlus').addEventListener('click', () => adjustInputReps('grpRepsInput', 1));
  document.getElementById('btnGrpRepsMinus2').addEventListener('click', () => adjustInputReps('grpRepsInput', -2));
  document.getElementById('btnGrpRepsPlus2').addEventListener('click', () => adjustInputReps('grpRepsInput', 2));
  document.getElementById('btnGrpSaveSet').addEventListener('click', handleSaveGroupSet);

  // Selector de fecha en Registro Libre (Hoy)
  const dateInput = document.getElementById('workoutDate');
  dateInput.value = getLocalISODate();
  dateInput.addEventListener('change', renderTodaySession);
  document.getElementById('btnPrevDay').addEventListener('click', () => {
    dateInput.value = shiftISODate(dateInput.value || getLocalISODate(), -1);
    renderTodaySession();
  });
  document.getElementById('btnNextDay').addEventListener('click', () => {
    dateInput.value = shiftISODate(dateInput.value || getLocalISODate(), 1);
    renderTodaySession();
  });
  document.getElementById('btnTodayDate').addEventListener('click', () => {
    dateInput.value = getLocalISODate();
    renderTodaySession();
  });

  // Categorías y ejercicios en Registro Libre
  document.getElementById('categoryPills').addEventListener('click', (e) => {
    const pill = e.target.closest('.cat-pill');
    if (!pill) return;
    state.prefs.selectedCategory = pill.dataset.cat;
    saveLocalPrefs();
    renderCategoryPills();
    renderExerciseSelect();
  });

  document.getElementById('exerciseSelect').addEventListener('change', (e) => {
    state.prefs.selectedExerciseName = e.target.value;
    saveLocalPrefs();
    preloadLastSetForSelectedExercise();
  });

  // Paso de peso y unidad KG/LB sincronizados
  const syncStepChipsUI = () => {
    document.querySelectorAll('.step-chip[data-step]').forEach((c) => {
      c.classList.toggle('active', Number(c.dataset.step) === Number(state.prefs.weightStep));
    });
  };
  syncStepChipsUI();
  document.querySelectorAll('.step-chip[data-step]').forEach((chip) => {
    chip.addEventListener('click', () => {
      state.prefs.weightStep = Number(chip.dataset.step);
      saveLocalPrefs();
      syncStepChipsUI();
    });
  });

  document.querySelectorAll('.js-unit-toggle').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextUnit = state.prefs.weightUnit === 'kg' ? 'lb' : 'kg';
      setWeightUnitUI(nextUnit);
    });
  });

  document.getElementById('btnWeightMinus').addEventListener('click', () => {
    adjustInputWeight('weightInput', -(Number(state.prefs.weightStep) || 2.5));
  });
  document.getElementById('btnWeightPlus').addEventListener('click', () => {
    adjustInputWeight('weightInput', Number(state.prefs.weightStep) || 2.5);
  });

  document.getElementById('btnRepsMinus').addEventListener('click', () => adjustInputReps('repsInput', -1));
  document.getElementById('btnRepsPlus').addEventListener('click', () => adjustInputReps('repsInput', 1));
  document.getElementById('btnRepsMinus2').addEventListener('click', () => adjustInputReps('repsInput', -2));
  document.getElementById('btnRepsPlus2').addEventListener('click', () => adjustInputReps('repsInput', 2));

  document.getElementById('btnSaveSet').addEventListener('click', handleSaveTodaySet);

  // Cronómetro de descanso
  document.getElementById('btnTimerToggle').addEventListener('click', toggleTimer);
  document.getElementById('btnTimerReset').addEventListener('click', () => {
    setTimerDuration(state.timer.durationSec);
  });

  document.querySelectorAll('.timer-presets .preset-btn[data-seconds]').forEach((btn) => {
    btn.addEventListener('click', () => {
      setTimerDuration(Number(btn.dataset.seconds));
    });
  });

  document.getElementById('btnTimerMinus15').addEventListener('click', () => adjustActiveTimerSeconds(-15));
  document.getElementById('btnTimerPlus15').addEventListener('click', () => adjustActiveTimerSeconds(15));

  document.getElementById('customTimerInput').addEventListener('change', (e) => {
    setTimerDuration(Number(e.target.value));
  });

  const autoCheck = document.getElementById('autoStartTimer');
  autoCheck.checked = Boolean(state.prefs.autoStartTimer);
  autoCheck.addEventListener('change', () => {
    state.prefs.autoStartTimer = autoCheck.checked;
    saveLocalPrefs();
  });

  // Delegación global de eventos dinámicos
  document.addEventListener('click', (e) => {
    const editBtn = e.target.closest('[data-edit-id]');
    if (editBtn) {
      openEditModal(editBtn.dataset.editId);
      return;
    }

    const delBtn = e.target.closest('[data-del-id]');
    if (delBtn) {
      deleteSetByClientId(delBtn.dataset.delId);
      return;
    }

    const toggleCatBtn = e.target.closest('[data-toggle-cat]');
    if (toggleCatBtn) {
      const cat = toggleCatBtn.dataset.toggleCat;
      if (state.expandedCategories.has(cat)) {
        state.expandedCategories.delete(cat);
      } else {
        state.expandedCategories.add(cat);
      }
      renderSummaryColumn();
      return;
    }

    const loadTodayBtn = e.target.closest('[data-load-today]');
    if (loadTodayBtn) {
      selectExerciseInTodayPanel(loadTodayBtn.dataset.loadToday);
      return;
    }

    const grpPickBtn = e.target.closest('[data-grp-pick-ex]');
    if (grpPickBtn) {
      selectExerciseInGroupTab(grpPickBtn.dataset.grpPickEx, true);
      return;
    }

    const upDraft = e.target.closest('[data-draft-up]');
    if (upDraft) {
      const idx = Number(upDraft.dataset.draftUp);
      if (idx > 0) {
        const tmp = state.groupDraftExercises[idx - 1];
        state.groupDraftExercises[idx - 1] = state.groupDraftExercises[idx];
        state.groupDraftExercises[idx] = tmp;
        renderGroupDraftList();
      }
      return;
    }

    const downDraft = e.target.closest('[data-draft-down]');
    if (downDraft) {
      const idx = Number(downDraft.dataset.draftDown);
      if (idx < state.groupDraftExercises.length - 1) {
        const tmp = state.groupDraftExercises[idx + 1];
        state.groupDraftExercises[idx + 1] = state.groupDraftExercises[idx];
        state.groupDraftExercises[idx] = tmp;
        renderGroupDraftList();
      }
      return;
    }

    const remDraft = e.target.closest('[data-draft-rem]');
    if (remDraft) {
      const idx = Number(remDraft.dataset.draftRem);
      state.groupDraftExercises.splice(idx, 1);
      renderGroupDraftList();
    }
  });

  // Modal Editar Serie
  document.getElementById('btnCloseEditModal').addEventListener('click', closeEditModal);
  document.getElementById('btnSaveEdit').addEventListener('click', saveEditedSet);
  document.getElementById('btnDeleteFromModal').addEventListener('click', () => {
    const cid = document.getElementById('editClientId').value;
    deleteSetByClientId(cid);
  });

  // Modal Nuevo Ejercicio
  document.getElementById('btnNewExercise').addEventListener('click', openNewExerciseModal);
  document.getElementById('btnCloseExerciseModal').addEventListener('click', closeNewExerciseModal);
  document.getElementById('btnCreateExercise').addEventListener('click', createNewExercise);

  ['editModal', 'exerciseModal'].forEach((modalId) => {
    const modal = document.getElementById(modalId);
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.classList.add('hidden');
    });
  });

  // Controles de Historial
  document.getElementById('btnHistByDate').addEventListener('click', () => {
    state.prefs.historyMode = 'date';
    saveLocalPrefs();
    renderHistoryView();
  });
  document.getElementById('btnHistByExercise').addEventListener('click', () => {
    state.prefs.historyMode = 'exercise';
    saveLocalPrefs();
    populateExerciseFilterSelects('histCategorySelect', 'histExerciseSelect');
    renderHistoryView();
  });
  document.getElementById('histSearchInput').addEventListener('input', renderHistoryView);
  document.getElementById('histCategorySelect').addEventListener('change', () => {
    populateExerciseFilterSelects('histCategorySelect', 'histExerciseSelect');
    renderHistoryView();
  });
  document.getElementById('histExerciseSelect').addEventListener('change', renderHistoryView);

  // Controles de Gráficas
  document.getElementById('chartCategorySelect').addEventListener('change', () => {
    populateExerciseFilterSelects('chartCategorySelect', 'chartExerciseSelect');
    renderChartsView();
  });
  document.getElementById('chartExerciseSelect').addEventListener('change', renderChartsView);

  document.querySelectorAll('.chart-metric-btn').forEach((btn) => {
    btn.classList.toggle('crt-btn-primary', btn.dataset.metric === state.prefs.chartMetric);
    btn.addEventListener('click', () => {
      state.prefs.chartMetric = btn.dataset.metric;
      saveLocalPrefs();
      document.querySelectorAll('.chart-metric-btn').forEach((b) => {
        b.classList.toggle('crt-btn-primary', b === btn);
      });
      renderChartsView();
    });
  });

  document.querySelectorAll('.chart-range-btn').forEach((btn) => {
    btn.classList.toggle('active', Number(btn.dataset.range) === Number(state.prefs.chartRangeDays));
    btn.addEventListener('click', () => {
      state.prefs.chartRangeDays = Number(btn.dataset.range);
      saveLocalPrefs();
      document.querySelectorAll('.chart-range-btn').forEach((b) => {
        b.classList.toggle('active', b === btn);
      });
      renderChartsView();
    });
  });
}

function registerServiceWorker() {
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch((err) => {
        console.warn('No se pudo registrar sw.js:', err);
      });
    });
  }
}

document.addEventListener('DOMContentLoaded', () => {
  loadLocalState();
  setWeightUnitUI(state.prefs.weightUnit);
  setTimerDuration(state.prefs.restSeconds);
  bindEvents();
  registerServiceWorker();
  initSupabase();
});
