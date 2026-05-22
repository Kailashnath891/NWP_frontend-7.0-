import axios from 'axios';

export const API = 'http://localhost:8000';
const LOCAL_USERS_KEY = 'nwp_local_users';

const api = axios.create({ baseURL: API, timeout: 30000 });

const readLocalUsers = (): any[] => {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(LOCAL_USERS_KEY);
    const users = raw ? JSON.parse(raw) : [];
    return Array.isArray(users) ? users : [];
  } catch (error) {
    return [];
  }
};

const writeLocalUsers = (users: any[]) => {
  if (typeof window === 'undefined') return;
  localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(users));
};

// ── AUTH ENDPOINTS ──
export const registerUser = async (username: string, password: string, fullName = '', securityQuestion = '', securityAnswer = '') => {
  try {
    return await api.post('/auth/register', { 
      username, 
      password, 
      full_name: fullName,
      security_question: securityQuestion,
      security_answer: securityAnswer
    });

  } catch (error: any) {
    const status = error.response?.status;
    if (status && status !== 404) {
      throw error;
    }

    const users = readLocalUsers();
    const normalizedUsername = username.trim().toLowerCase();
    const exists = users.some(
      (user: any) => user.username.trim().toLowerCase() === normalizedUsername
    );

    if (exists) {
      const duplicateError = new Error('Username already exists') as any;
      duplicateError.response = { data: { detail: 'Username already exists' } };
      throw duplicateError;
    }

    const createdUser = {
      username: username.trim(),
      password,
      role: 'Operator',
      name: fullName.trim() || username.trim(),
      security_question: securityQuestion,
      security_answer: securityAnswer
    };


    users.push(createdUser);
    writeLocalUsers(users);

    return {
      status: 200,
      data: {
        status: 'success',
        source: 'local',
        user: createdUser,
      },
    };
  }
};

export const loginUser = (username: string, password: string) => 
  api.post('/auth/login', { username, password });

export const fetchSecurityQuestion = (username: string) => api.get(`/auth/forgot-password/${username}`);
export const resetPassword = (username: string, securityAnswer: string, newPassword: string) => 
  api.post('/auth/reset-password', { username, security_answer: securityAnswer, new_password: newPassword });

export const getLocalUsers = () => readLocalUsers();


export const checkUsernameAvailable = (username: string) => 
  api.get(`/auth/check-username/${username}`);

export const fetchStatus = () => api.get('/status');
export const fetchHealth = () => api.get('/health');

export const fetchICONData = (variable: string) => api.get(`/icon?variable=${variable}`);
export const fetchICONBitmap = (variable: string, forecast_hour = 0) => api.get(`/icon/bitmap?variable=${variable}&forecast_hour=${forecast_hour}`);
export const fetchICONVariables = () => api.get('/icon/variables');
export const fetchICONInfo = () => api.get('/icon/info');

export const fetchLAMData = (variable: string, time_idx=0, level=-1) => api.get(`/icon/lam?variable=${variable}&time_idx=${time_idx}&level=${level}`);
export const fetchLAMBitmap = (variable: string, time_idx = 0, level = -1) => {
  return api.get(`/icon/lam/bitmap?variable=${variable}&time_idx=${time_idx}&level=${level}`);
};

export const fetchLAMVariables = () => api.get('/icon/lam/variables');
export const fetchLAMInfo = () => api.get('/icon/lam/info');

export const fetchWRFData = (variable: string, hour = 0, level = -1) => api.get(`/wrf?variable=${variable}&hour=${hour}&level=${level}`);
export const fetchWRFBitmap = (variable: string, hour = 0, level = -1) => api.get(`/wrf/bitmap?variable=${variable}&hour=${hour}&level=${level}`);

export const fetchRadarStations = () => api.get('/radar/stations');
export const fetchMetadata = () => api.get('/radar/stations'); // Alias for Dashboard compatibility

export const fetchRadarData = (station: string) => api.get(`/radar/data/${station}`);
export const fetchRadarQPE = (station: string) => api.get(`/radar/products/qpe/${station}`);
export const fetchRadarVIL = (station: string) => api.get(`/radar/products/vil/${station}`);
export const fetchRadarHail = (station: string) => api.get(`/radar/products/hail/${station}`);

export const fetchSatelliteList = () => api.get('/satellite/list');
export const fetchSatelliteData = (product: string) => api.get(`/satellite/data/${product}`);

export const fetchVerificationDWR = () => api.get('/verification/dwr');
export const fetchVerificationICON = () => api.get('/verification/icon');
export const fetchVerificationWRF = () => api.get('/verification/wrf');
export const fetchVerificationReport = () => api.get('/verification/report');
export const fetchVerificationCompare = (type: string) => api.get(`/verification/compare/${type}`);

export const fetchEnsembleStatus = () => api.get('/ensemble/status');
export const fetchEnsembleMetadata = () => api.get('/ensemble/forecast_hours');

export const fetchEnsembleStats = (variable: string, time_idx = 0, region: any = null, mode = "ensemble_mean") => {
  let url = `/ensemble/stats?variable=${variable}&time_idx=${time_idx}&mode=${mode}`;
  if (region) {
    const { lat_min, lat_max, lon_min, lon_max } = region;
    url += `&lat_min=${lat_min}&lat_max=${lat_max}&lon_min=${lon_min}&lon_max=${lon_max}`;
  }
  return api.get(url);
};

export const fetchAssimilationStatus = () => api.get('/assimilation/status');
export const fetchAssimilationHistory = () => api.get('/assimilation/history');
export const startAssimilationCycle = (params = {}) => api.post('/assimilation/start', params);
export const fetchRadarIngestionStats = () => api.get('/assimilation/radar/stats');
export const scanRadarData = () => api.post('/assimilation/radar/scan');
export const fetchAssimilationIncrement = (variable = 'T2') => api.get(`/assimilation/increment?variable=${variable}`);
export const fetchRadarMergeBitmap = (station: string) => api.get(`/weather/radar/merge_bitmap/${station}`);



export const fetchLogs = () => api.get('/log/runs');
export const fetchPerfLogs = () => api.get('/log/performance');

export const fetchLAMLevels = () => api.get('/icon/lam/levels');
export const fetchWRFLevels = () => api.get('/wrf/levels');

export const fetchICONWind = (forecast_hour=0, level=-1) => api.get(`/icon/wind?forecast_hour=${forecast_hour}&level=${level}`);
export const fetchWRFWind = (hour=0, level=-1) => api.get(`/wrf/wind?hour=${hour}&level=${level}`);
export const fetchLAMWind = (time_idx=0, level=-1) => api.get(`/icon/lam/wind?time_idx=${time_idx}&level=${level}`);

export const restartBackend = () => api.post('/restart');

export const fetchRadarRaw = (station: string, product = 'reflectivity', filename: string | null = null) => {
  let url = `/radar/data/${station}?product=${product}`;
  if (filename) url += `&filename=${filename}`;
  return api.get(url);
};
export const fetchRadarFiles = (station: string) => api.get(`/radar/files/${station}`);
export const fetchRadarMerge = (station: string, date: string | null = null) =>
  api.get(`/radar/merge/${station}${date ? `?date=${date}` : ''}`, { timeout: 120000 });


export const fetchICONForecastHours = () => api.get('/icon/forecast_hours');
export const fetchICONAvailableHours = (variable = 'T_2M') => api.get(`/icon/forecast_hours?variable=${variable}`); // Alias

export const fetchICONDataAtHour = (variable: string, hour: number) => api.get(`/icon?variable=${variable}&forecast_hour=${hour}`);

// ── File info endpoints (for right-side info tab) ──
export const fetchICONFileInfo = (variable: string, forecastHour = -1, maxVariables = 200) =>
  api.get(`/icon/file_info?variable=${variable}&forecast_hour=${forecastHour}&max_variables=${maxVariables}`);

export const fetchWRFFileInfo = (hour = 0, maxVariables = 200) =>
  api.get(`/wrf/file_info?hour=${hour}&max_variables=${maxVariables}`);

export const fetchLAMFileInfo = (maxVariables = 200) =>
  api.get(`/icon/lam/file_info?max_variables=${maxVariables}`);


let ws: WebSocket | null = null;
let wsReconnectTimer: any = null;
let wsOfflineTimer: any = null;
let wsConnecting = false;
let wsIntentionalClose = false;
const wsSubscribers = new Set<(online: boolean) => void>();

const notifyWsSubscribers = (online: boolean) => {
  wsSubscribers.forEach((callback) => {
    try {
      callback(online);
    } catch (error) {}
  });
};

const clearWsTimers = () => {
  if (wsReconnectTimer) clearTimeout(wsReconnectTimer);
  if (wsOfflineTimer) clearTimeout(wsOfflineTimer);
  wsReconnectTimer = null;
  wsOfflineTimer = null;
};

const openWebSocket = () => {
  if (typeof window === 'undefined') return;
  if (wsConnecting || (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING))) {
    return;
  }

  wsConnecting = true;
  wsIntentionalClose = false;

  try {
    ws = new WebSocket('ws://localhost:8000/ws');

    ws.onopen = () => {
      wsConnecting = false;
      clearWsTimers();
      notifyWsSubscribers(true);
    };

    ws.onmessage = () => {
      clearWsTimers();
      notifyWsSubscribers(true);
    };

    ws.onclose = () => {
      wsConnecting = false;
      ws = null;
      if (wsIntentionalClose) return;
      scheduleOfflineNotice();
      scheduleWsReconnect();
    };

    ws.onerror = () => {
      wsConnecting = false;
      try { ws?.close(); } catch (e) {}
    };
  } catch (error) {
    wsConnecting = false;
    scheduleOfflineNotice();
    scheduleWsReconnect();
  }
};

const scheduleWsReconnect = () => {
  if (wsIntentionalClose || wsReconnectTimer) return;
  wsReconnectTimer = setTimeout(() => {
    wsReconnectTimer = null;
    openWebSocket();
  }, 3000);
};

const scheduleOfflineNotice = () => {
  if (wsIntentionalClose || wsOfflineTimer) return;
  wsOfflineTimer = setTimeout(() => {
    wsOfflineTimer = null;
    notifyWsSubscribers(false);
  }, 1500);
};

export const connectWebSocket = (onStatusChange: (online: boolean) => void) => {
  wsSubscribers.add(onStatusChange);
  openWebSocket();

  return () => {
    wsSubscribers.delete(onStatusChange);
    if (wsSubscribers.size === 0) {
      wsIntentionalClose = true;
      clearWsTimers();
      if (ws) {
        try { ws.close(); } catch (error) {}
        ws = null;
      }
    }
  };
};

export const disconnectWebSocket = () => {
  wsIntentionalClose = true;
  clearWsTimers();
  if (ws) {
    try { ws.close(); } catch (error) {}
    ws = null;
  }
};


export const fetchWRFRainfall = () => api.get(`/wrf/rainfall`);
export const fetchICONRainfall = () => api.get(`/icon/lam/rainfall`);

export const fetchWRFForecastHours = () => api.get('/wrf/forecast_hours');
export const fetchWRFAvailableHours = () => api.get('/wrf/forecast_hours'); // Alias
export const fetchLAMForecastHours = () => api.get('/icon/lam/forecast_hours');
export const fetchLAMAvailableHours = () => api.get('/icon/lam/forecast_hours'); // Alias

export const fetchWeatherPoint = (lat: number, lon: number, hour: number) => api.get(`/weather/point?lat=${lat}&lon=${lon}&hour=${hour}`);

// ── STORM FORECAST ENDPOINTS ──
export const fetchStormHours = () => api.get('/forecast/storm/hours');
export const fetchStormProduct = (product: string, hourIdx: number) => api.get(`/forecast/storm/${product}/${hourIdx}`);
