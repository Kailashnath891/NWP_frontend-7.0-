'use client';

import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { Map } from 'react-map-gl/maplibre';
import DeckGL from '@deck.gl/react';
import { ScatterplotLayer, BitmapLayer, GeoJsonLayer } from '@deck.gl/layers';
import { HeatmapLayer } from '@deck.gl/aggregation-layers';
import { WebMercatorViewport } from '@deck.gl/core';
// Dynamic import for Plotly to avoid SSR errors
import dynamic from 'next/dynamic';
import 'maplibre-gl/dist/maplibre-gl.css';
import * as api from '../../utils/api';

const INDIA_STATES_URL = '/india_states.geojson';
const MAPSTYLE = 'https://basemaps.cartocdn.com/gl/dark-matter-nolabels-gl-style/style.json';

const MODELS = [
  { id: 'icon', label: 'ICON', icon: '🌍', color: '#00d4ff' },
  { id: 'wrf', label: 'WRF', icon: '🌪', color: '#0088ff' },
  { id: 'radar', label: 'DWR Radar', icon: '📡', color: '#ff4488' },
  { id: 'satellite', label: 'Satellite', icon: '🛰', color: '#aa44ff' },
  { id: 'verification', label: 'Verification', icon: '📊', color: '#00ff88' },
  { id: 'ensemble', label: 'Ensemble', icon: '🎲', color: '#ffdd00' },
];

const ICON_PARAMS = [
  { id: 'T_2M', label: 'Temperature', unit: '°C', icon: '🌡', color: '#ff6600' },
  { id: 'PMSL', label: 'Pressure', unit: 'hPa', icon: '⬇', color: '#00aaff' },
  { id: 'TOT_PREC', label: 'Precipitation', unit: 'mm', icon: '🌧', color: '#0066ff' },
  { id: 'U_10M', label: 'Zonal Wind', unit: 'm/s', icon: '💨', color: '#00ff88' },
  { id: 'V_10M', label: 'Meridional Wind', unit: 'm/s', icon: '💨', color: '#00ff88' },
  { id: 'CAPE_ML', label: 'CAPE', unit: 'J/kg', icon: '⚡', color: '#ffdd00' },
  { id: 'IMR', label: 'IMR Satellite', unit: 'mm/h', icon: '🛰', color: '#aa44ff' },
  { id: 'CTP', label: 'Cloud Top Pres', unit: 'hPa', icon: '☁', color: '#00d4ff' },
  { id: 'CTR', label: 'Cloud Top Temp', unit: '°C', icon: '❄', color: '#88aaff' },
];

const WRF_PARAMS = [
  { id: 'T2', label: 'Temperature', unit: '°C', icon: '🌡', color: '#ff6600' },
  { id: 'PSFC', label: 'Surface Pressure', unit: 'Pa', icon: '⬇', color: '#00aaff' },
  { id: 'U10', label: 'Zonal Wind', unit: 'm/s', icon: '💨', color: '#00ff88' },
  { id: 'V10', label: 'Meridional Wind', unit: 'm/s', icon: '💨', color: '#00ff88' },
  { id: 'REFL_10CM', label: 'Radar Reflectivity', unit: 'dBZ', icon: '📡', color: '#ff4488' },
  { id: 'RAIN_TOTAL', label: 'Total Rainfall', unit: 'mm', icon: '🌧', color: '#0066ff' },
  { id: 'max_reflectivity', label: 'Storm: Max Refl', unit: 'dBZ', icon: '🌩️', color: '#ff4488' },
  { id: 'hail_max', label: 'Storm: Hail', unit: 'mm', icon: '❄️', color: '#ffffff' },
  { id: 'vil', label: 'Storm: VIL', unit: 'kg/m²', icon: '💧', color: '#0066ff' },
  { id: 'IMR', label: 'IMR Satellite', unit: 'mm/h', icon: '🛰', color: '#aa44ff' },
  { id: 'CTP', label: 'Cloud Top Pres', unit: 'hPa', icon: '☁', color: '#00d4ff' },
  { id: 'CTR', label: 'Cloud Top Temp', unit: '°C', icon: '❄', color: '#88aaff' },
];

const ENSEMBLE_PARAMS = [
  { id: 'T2', label: 'Temperature', unit: '°C', icon: '🌡', color: '#ff6600' },
  { id: 'PSFC', label: 'Surface Pressure', unit: 'Pa', icon: '⬇', color: '#00aaff' },
  { id: 'U10', label: 'Zonal Wind', unit: 'm/s', icon: '💨', color: '#00ff88' },
  { id: 'V10', label: 'Meridional Wind', unit: 'm/s', icon: '💨', color: '#00ff88' },
];

const LAM_PARAMS = [
  { id: 't_2m', label: 'Temperature', unit: '°C', icon: '🌡', color: '#ff6600' },
  { id: 'pres_msl', label: 'Pressure', unit: 'hPa', icon: '⬇', color: '#00aaff' },
  { id: 'tot_prec', label: 'Precipitation', unit: 'mm', icon: '🌧', color: '#0066ff' },
  { id: 'u_10m', label: 'Zonal Wind', unit: 'm/s', icon: '💨', color: '#00ff88' },
  { id: 'v_10m', label: 'Meridional Wind', unit: 'm/s', icon: '💨', color: '#00ff88' },
  { id: 'cape_ml', label: 'CAPE', unit: 'J/kg', icon: '⚡', color: '#ffdd00' },
  { id: 'clct', label: 'Cloud Cover', unit: '%', icon: '☁', color: '#aaaaaa' },
  { id: 'tqv', label: 'Water Vapour', unit: 'kg/m²', icon: '💧', color: '#44aaff' },
];

const VERIFICATION_THRESHOLDS: Record<string, { green: number; orange: number; radiusMultiplier: number; baseRadius: number }> = {
  reflectivity: { green: 4.0, orange: 12.0, radiusMultiplier: 2500, baseRadius: 20000 },
  wind_speed: { green: 2.0, orange: 5.0, radiusMultiplier: 6000, baseRadius: 20000 },
  precipitation: { green: 2.0, orange: 10.0, radiusMultiplier: 3000, baseRadius: 20000 },
  spectrum_width: { green: 0.5, orange: 1.5, radiusMultiplier: 20000, baseRadius: 20000 },
  differential_reflectivity: { green: 0.2, orange: 0.6, radiusMultiplier: 50000, baseRadius: 20000 },
  cross_correlation: { green: 0.02, orange: 0.08, radiusMultiplier: 300000, baseRadius: 20000 },
};

const REGIONS = [
  { id: 'india', label: 'ALL INDIA', icon: '🇮🇳', lat: 20, lon: 78, zoom: 4.5, bounds: null },
  { id: 'south_west', label: 'SOUTH WEST (KERALA/AS)', icon: '🌊', lat: 10, lon: 74, zoom: 6, bounds: { lat_min: 8, lat_max: 15, lon_min: 70, lon_max: 78 } },
  { id: 'south_east', label: 'SOUTH EAST (TN/AP/BoB)', icon: '☀️', lat: 14, lon: 82, zoom: 6, bounds: { lat_min: 10, lat_max: 20, lon_min: 78, lon_max: 88 } },
];

const getColorRange = (paramId: string) => {
  const lower = paramId?.toLowerCase();
  if (['tot_prec', 'rain_total', 'imr', 'rainc', 'rainnc'].includes(lower)) return [[240,248,255,60], [150,200,255,120], [0,255,255,180], [255,255,0,220], [255,140,0,240], [255,0,0,255]];
  if (['t_2m', 't2', 'temperature', 'ctr'].includes(lower)) return [[0,0,255,180], [0,150,255,180], [0,255,200,180], [255,255,0,200], [255,120,0,220], [255,0,0,240]];
  if (['pmsl', 'psfc', 'pres_msl', 'pressure', 'ctp'].includes(lower)) return [[68,0,136,180], [0,68,255,180], [0,200,255,180], [200,255,200,200], [255,255,255,220], [255,255,255,255]];
  if (['u_10m', 'v_10m', 'u10', 'v10', 'u', 'v'].includes(lower)) return [[0,0,60,140], [0,60,160,160], [0,120,220,180], [0,200,255,200], [150,230,255,220], [255,255,255,240]];
  if (['cape_ml'].includes(lower)) return [[0,0,0,140], [80,0,0,180], [200,0,0,200], [255,80,0,220], [255,200,0,240], [255,255,0,255]];
  return [[0,0,180,160], [0,80,255,160], [0,220,180,160], [255,240,0,160], [255,120,0,160], [255,0,0,160]];
};

export default function Dashboard() {
  const router = useRouter();
  const [user, setUser] = useState<any>({});
  
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const stored = sessionStorage.getItem('nwp_user');
      if (stored) setUser(JSON.parse(stored));
      else router.push('/login');
    }
  }, [router]);

  const [model, setModel] = useState('icon');
  const [iconMode, setIconMode] = useState('global');
  const [iconVar, setIconVar] = useState('T_2M');
  const [lamVar, setLamVar] = useState('t_2m');
  const [wrfVar, setWrfVar] = useState('T2');
  const [ensembleVar, setEnsembleVar] = useState('T2');
  const [ensembleMode, setEnsembleMode] = useState('ensemble_mean');
  const [radarStation, setRadarStation] = useState('DWRCHN');
  const [radarStations, setRadarStations] = useState<any[]>([]);
  const [satProduct, setSatProduct] = useState('IMR');
  const [satList, setSatList] = useState<any[]>([]);
  const [mapData, setMapData] = useState<any>(null);
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [showDropdown, setShowDropdown] = useState<string | null>(null);
  const [showWindLayer, setShowWindLayer] = useState(true);
  const [showSatOverlay, setShowSatOverlay] = useState(false);
  const [verReport, setVerReport] = useState<any>(null);
  const [verActiveParam, setVerActiveParam] = useState('reflectivity');
  const [radarProducts, setRadarProducts] = useState<any>(null);
  const [radarOverlay, setRadarOverlay] = useState<any>(null);
  const [showRadarOverlay, setShowRadarOverlay] = useState(false);
  const [showRadarSelector, setShowRadarSelector] = useState(false);
  const [mergedRadarData, setMergedRadarData] = useState<any>(null);
  const [mergedRadarBitmap, setMergedRadarBitmap] = useState<any>(null);
  const [mergingRadar, setMergingRadar] = useState<string | null>(null);
  const [iconLamForRadar, setIconLamForRadar] = useState<any>(null);
  const [wrfForRadar, setWrfForRadar] = useState<any>(null);
  const [indiaGeoJSON, setIndiaGeoJSON] = useState<any>(null);
  const [viewState, setViewState] = useState({ longitude: 78, latitude: 20, zoom: 4.5, pitch: 0, bearing: 0 });
  const [backendOnline, setBackendOnline] = useState(false);
  const [forecastHour, setForecastHour] = useState(0);
  const [availableHours, setAvailableHours] = useState<number[]>([]);
  const [wrfHour, setWrfHour] = useState(0);
  const [wrfAvailableHours, setWrfAvailableHours] = useState<number[]>([]);
  const [lamHour, setLamHour] = useState(0);
  const [lamAvailableHours, setLamAvailableHours] = useState<number[]>([]);
  const [ensembleHour, setEnsembleHour] = useState(0);
  const [ensembleAvailableHours, setEnsembleAvailableHours] = useState<number[]>([]);
  const [ensembleMembers, setEnsembleMembers] = useState<string[]>([]);
  const [rightTab, setRightTab] = useState('controls');
  const [activeRegion, setActiveRegion] = useState(REGIONS[0]);
  const [fileInfo, setFileInfo] = useState<any>(null);
  const [fileInfoLoading, setFileInfoLoading] = useState(false);
  const [fileInfoError, setFileInfoError] = useState<string | null>(null);
  const [selectedPoint, setSelectedPoint] = useState<any>(null);
  const [pointData, setPointData] = useState<any>(null);
  const [pointLoading, setPointLoading] = useState(false);
  const [assimilationMethod, setAssimilationMethod] = useState('3dvar');
  const [assimStatus, setAssimStatus] = useState<any>(null);
  const [assimHistory, setAssimHistory] = useState<any[]>([]);
  const [radarStats, setRadarStats] = useState<any>(null);
  const [windData, setWindData] = useState<any>(null);
  const [expandedRadar, setExpandedRadar] = useState<string | null>(null);
  const [radarFileMap, setRadarFileMap] = useState<Record<string, any>>({});
  const [incrementData, setIncrementData] = useState<any>(null);
  const [showIncrement, setShowIncrement] = useState(false);

  // Refs for animation and control
  const windCanvasRef = useRef<HTMLCanvasElement>(null);
  const particlesRef = useRef<any[]>([]);
  const animRef = useRef<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  
  // Bitmap States
  const [lamBitmap, setLamBitmap] = useState<any>(null);
  const [wrfBitmap, setWrfBitmap] = useState<any>(null);
  const [iconBitmap, setIconBitmap] = useState<any>(null);
  const [playing, setPlaying] = useState(false);
  const [canvasSize, setCanvasSize] = useState({ width: 1200, height: 800 });
  const plotRef = useRef<HTMLDivElement>(null);

  const init = useCallback(async () => {
    try {
      const [geo, meta, hours, wrfH, lamH, ensH, ensS, sats, aStat, aHist, rStat, rIncr] = await Promise.allSettled([
        fetch(INDIA_STATES_URL).then(r => r.json()).catch(() => null),
        api.fetchMetadata().catch(() => null),
        api.fetchICONAvailableHours().catch(() => null),
        api.fetchWRFAvailableHours().catch(() => null),
        api.fetchLAMAvailableHours().catch(() => null),
        api.fetchEnsembleMetadata().catch(() => null),
        api.fetchEnsembleStatus().catch(() => null),
        api.fetchSatelliteList().catch(() => null),
        api.fetchAssimilationStatus().catch(() => null),
        api.fetchAssimilationHistory().catch(() => null),
        api.fetchRadarIngestionStats().catch(() => null),
        api.fetchAssimilationIncrement().catch(() => null),
      ]).then(results => results.map(r => r.status === 'fulfilled' ? r.value : null));

      if (geo) setIndiaGeoJSON(geo);
      if (meta?.data) setRadarStations(meta.data.stations || []);
      if (hours?.data) setAvailableHours(hours.data.hours || []);
      if (wrfH?.data) setWrfAvailableHours(wrfH.data.hours || []);
      if (lamH?.data) setLamAvailableHours(lamH.data.hours || []);
      if (ensH?.data) setEnsembleAvailableHours(ensH.data.hours || []);
      if (ensS?.data) setEnsembleMembers(ensS.data.members || []);
      if (sats?.data) setSatList(sats.data.products || []);
      if (aStat?.data) setAssimStatus(aStat.data);
      if (aHist?.data) setAssimHistory(aHist.data || []);
      if (rStat?.data) setRadarStats(rStat.data);
      if (rIncr?.data) setIncrementData(rIncr.data);
      setBackendOnline(true);
    } catch (err) {
      setBackendOnline(false);
    }
  }, []);

  const checkBackendHealth = useCallback(async () => {
    try {
      await api.fetchStatus();
      setBackendOnline(true);
    } catch {
      setBackendOnline(false);
    }
  }, []);

  const reconnectBackend = useCallback(() => {
    setBackendOnline(false);
    checkBackendHealth();
  }, [checkBackendHealth]);

  const loadRadarOverlay = async (stationId: string) => {
    try {
      const r = await api.fetchRadarRaw(stationId);
      setRadarOverlay(r.data);
      setRadarStation(stationId);
      setShowRadarOverlay(true);
      setShowRadarSelector(false);
      if (r.data?.lon && r.data?.lat) {
        setViewState(v => ({ ...v, longitude: r.data.lon, latitude: r.data.lat, zoom: 7.5 }));
      }
      try {
        const [qpe, vil, hail] = await Promise.all([
          api.fetchRadarQPE(stationId),
          api.fetchRadarVIL(stationId),
          api.fetchRadarHail(stationId)
        ]);
        setRadarProducts({ qpe: qpe.data, vil: vil.data, hail: hail.data });
      } catch (err) {}
    } catch (e) {}
  };

  const getRadarCoverageKm = useCallback((overlay: any) => {
    if (!overlay?.rng_km || !overlay.rng_km.length) return 250;
    const finiteRanges = overlay.rng_km.filter((v: any) => Number.isFinite(v));
    return finiteRanges.length ? Math.max(...finiteRanges) : 250;
  }, []);

  const getValidTimeIST = useCallback((hour: number) => {
    try {
      const baseDate = new Date("2026-02-09T00:00:00Z");
      const validDate = new Date(baseDate.getTime() + (hour * 3600000));
      return validDate.toLocaleString('en-IN', {
        year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', second: '2-digit',
        hour12: false, timeZone: 'Asia/Kolkata'
      }).replace(/\//g, '-').replace(',', '') + " IST";
    } catch (e) { return "Updating..."; }
  }, []);

  const handleMapClick = async (info: any) => {
    let coords = info.coordinate;
    if (!coords && info.lngLat) {
      coords = [
        typeof info.lngLat.lng === 'number' ? info.lngLat.lng : info.lngLat[0],
        typeof info.lngLat.lat === 'number' ? info.lngLat.lat : info.lngLat[1]
      ];
    }
    // Fallback: unproject x and y if coordinate is missing
    if (!coords && typeof window !== 'undefined' && info.x !== undefined && info.y !== undefined) {
      try {
        const vpW = window.innerWidth - 260;
        const vpH = window.innerHeight - 52;
        const viewport = new WebMercatorViewport({ ...viewState, width: vpW, height: vpH });
        coords = viewport.unproject([info.x, info.y]);
      } catch (e) {}
    }

    if (coords) {
      const [lon, lat] = coords;
      
      // Clean and validate lat/lon to prevent API 422 failures
      const cleanLat = Number(lat);
      const cleanLon = Number(lon);
      if (isNaN(cleanLat) || isNaN(cleanLon)) {
        setSelectedPoint(null);
        return;
      }
      
      const isInsideLAM = cleanLat >= 5 && cleanLat <= 40 && cleanLon >= 60 && cleanLon <= 100;
      const isInsideWRF = cleanLat >= 5 && cleanLat <= 38 && cleanLon >= 65 && cleanLon <= 98;
      
      // If active model is ICON LAM, click outside India should hide detail
      if (model === 'icon' && iconMode === 'lam' && !isInsideLAM) {
        setSelectedPoint(null);
        return;
      }
      // If active model is WRF, click outside India/WRF domain should hide detail
      if (model === 'wrf' && !isInsideWRF) {
        setSelectedPoint(null);
        return;
      }
      // For other regional tabs (radar, satellite, verification, ensemble), restrict to India bounds
      if (model !== 'icon' && !isInsideLAM) {
        setSelectedPoint(null);
        return;
      }

      setSelectedPoint({ lat: cleanLat, lon: cleanLon });
      setPointLoading(true);
      setPointData(null);
      try {
        const h = model === 'icon' ? (iconMode === 'lam' ? lamHour : forecastHour) : (model === 'wrf' ? wrfHour : forecastHour);
        const hVal = Math.floor(Number(h));
        const cleanHour = isNaN(hVal) ? 0 : hVal;
        
        const res = await api.fetchWeatherPoint(cleanLat, cleanLon, cleanHour);
        setPointData(res.data);
      } catch (err) {
        console.error("Failed to fetch point data:", err);
      } finally {
        setPointLoading(false);
      }
    } else {
      setSelectedPoint(null);
    }
  };

  const handleStartAssimilation = async () => {
    try {
      await api.startAssimilationCycle({ method: assimilationMethod, ensemble_size: 16 });
      setAssimStatus((prev: any) => ({ ...prev, wrfda: { ...prev?.wrfda, running: true } }));
      const [aStat, aHist] = await Promise.all([api.fetchAssimilationStatus(), api.fetchAssimilationHistory()]);
      setAssimStatus(aStat.data);
      setAssimHistory(aHist.data);
    } catch (e) { console.error(e); }
  };

  const handleScanRadar = async () => {
    try {
      await api.scanRadarData();
      const res = await api.fetchRadarIngestionStats();
      if (res.data) setRadarStats(res.data);
    } catch (err) { }
  };

  const loadFileInfo = useCallback(async () => {
    setFileInfoLoading(true);
    setFileInfoError(null);
    try {
      let r;
      if (model === 'wrf') r = await api.fetchWRFFileInfo(wrfHour);
      else if (model === 'icon' && iconMode === 'lam') r = await api.fetchLAMFileInfo();
      else if (model === 'icon' && iconMode === 'global') r = await api.fetchICONFileInfo(iconVar, forecastHour);
      if (r?.data) setFileInfo(r.data);
    } catch (e) { setFileInfoError("Failed to load file info"); }
    setFileInfoLoading(false);
  }, [model, iconMode, iconVar, forecastHour, wrfHour]);

  const gridToPoints = useCallback((grid: any) => {
    if (!grid?.data) return [];
    const pts = [];
    const lats = grid.lat;
    const lons = grid.lon;
    const data = grid.data;
    const is2DLat = Array.isArray(lats[0]);
    const is2DLon = Array.isArray(lons[0]);
    for (let i = 0; i < data.length; i++) {
      for (let j = 0; j < data[0].length; j++) {
        const lat = is2DLat ? lats[i][j] : lats[i];
        const lon = is2DLon ? lons[i][j] : lons[j];
        const val = data[i][j];
        if (val !== null && val !== -999 && isFinite(val)) {
          pts.push({ position: [lon, lat], value: val });
        }
      }
    }
    return pts;
  }, []);

  const memoizedPts = useMemo(() => gridToPoints(mapData), [mapData, gridToPoints]);
  const memoizedRadarPts = useMemo(() => {
    if (!radarOverlay?.data) return [];
    const pts = [];
    const stLat = radarOverlay.lat;
    const stLon = radarOverlay.lon;
    const azArr = radarOverlay.az;
    const rngArr = radarOverlay.rng_km;
    const dataArr = radarOverlay.data;
    const DEG2RAD = Math.PI / 180;
    const R = 6371;

    for (let a = 0; a < azArr.length; a++) {
      for (let r = 0; r < rngArr.length; r++) {
        const val = Array.isArray(dataArr[a]) ? dataArr[a][r] : null;
        if (val === null || !isFinite(val) || val < 5) continue;
        const az = azArr[a] * DEG2RAD;
        const dist = rngArr[r];
        const lat = stLat + (dist / R) * (180 / Math.PI) * Math.cos(az);
        const lon = stLon + (dist / R) * (180 / Math.PI) * Math.sin(az) / Math.cos(stLat * DEG2RAD);
        pts.push({ position: [lon, lat] as [number, number], value: val });
      }
    }
    return pts;
  }, [radarOverlay]);

  const processBitmap = (bitmapR: any, setFn: any) => {
    if (bitmapR?.data?.image) {
      const b = bitmapR.data;
      const imgSrc = b.image.startsWith('data:') ? b.image : `data:image/png;base64,${b.image}`;
      const img = new Image();
      img.onload = () => {
        setFn((prev: any) => (prev?.url === imgSrc ? prev : { ...b, image: img, url: imgSrc }));
      };
      img.src = imgSrc;
    }
  };

  const loadModelData = useCallback(async () => {
    if (loading) return;
    setLoading(true);
    try {
      let res;
      if (model === 'icon') {
        if (iconMode === 'global') {
          const [dataR, bitmapR] = await Promise.all([
            api.fetchICONDataAtHour(iconVar, forecastHour),
            api.fetchICONBitmap(iconVar, forecastHour).catch(() => null)
          ]);
          res = dataR;
          processBitmap(bitmapR, setIconBitmap);
        } else {
          const [dataR, bitmapR] = await Promise.all([
            api.fetchLAMData(lamVar, lamHour),
            api.fetchLAMBitmap(lamVar, lamHour).catch(() => null)
          ]);
          res = dataR;
          processBitmap(bitmapR, setLamBitmap);
          setShowWindLayer(true);
        }
      } else if (model === 'wrf') {
        const isStormParam = ['max_reflectivity', 'hail_max', 'vil'].includes(wrfVar);
        const [dataR, bitmapR] = await Promise.all([
          isStormParam
            ? api.fetchStormProduct(wrfVar, wrfAvailableHours.indexOf(wrfHour))
            : (wrfVar === 'RAIN_TOTAL' ? api.fetchWRFRainfall() : api.fetchWRFData(wrfVar, wrfHour)),
          isStormParam ? Promise.resolve(null) : api.fetchWRFBitmap(wrfVar, wrfHour).catch(() => null)
        ]);
        res = dataR;
        processBitmap(bitmapR, setWrfBitmap);
      } else if (model === 'radar') {
        const raw = await api.fetchRadarRaw(radarStation);
        setRadarOverlay({
          ...raw.data,
          station: radarStation
        });
        setStats(null);
        try {
          const [qpe, vil, hail] = await Promise.all([
            api.fetchRadarQPE(radarStation), api.fetchRadarVIL(radarStation), api.fetchRadarHail(radarStation)
          ]);
          setRadarProducts({
            qpe: qpe.data,
            vil: vil.data,
            hail: hail.data
          });
        } catch (err) {}
      } else if (model === 'ensemble') {
        res = await api.fetchEnsembleStats(ensembleVar, ensembleHour, activeRegion.bounds, ensembleMode);
        if (res.data?.[ensembleMode]) res.data.data = res.data[ensembleMode];
      } else if (model === 'satellite') {
        const r = await api.fetchSatelliteData(satProduct);
        const d = r.data;
        if (d?.data) {
          const flat = d.data.flat().filter((v: any) => v !== -999 && isFinite(v));
          if (flat.length) {
            d.statistics = {
              min: Math.min(...flat),
              max: Math.max(...flat),
              mean: flat.reduce((a: any, b: any) => a + b, 0) / flat.length
            };
          }
        }
        res = r;
      } else if (model === 'verification') {
        res = await api.fetchVerificationReport();
        setVerReport(res.data);
      }
      if (res?.data) {
        setMapData(res.data);
        setStats(res.data.statistics || res.data.stats);
      }
    } catch (e) {}
    setLoading(false);
  }, [model, iconMode, iconVar, lamVar, wrfVar, ensembleVar, ensembleMode, forecastHour, lamHour, wrfHour, ensembleHour, satProduct, activeRegion, radarStation]);

  // Sync Radar Focus Predictions
  useEffect(() => {
    if (!mergedRadarData || !backendOnline) return;
    const fetchProjPreds = async () => {
      try {
        if (model === 'icon') {
          const getLamVar = (v: string) => {
            const low = v.toLowerCase();
            if (low === 't_2m' || low === 't2' || low === 'temp') return 'temperature';
            return low;
          };
          const varToFetch = iconMode === 'global' ? getLamVar(iconVar) : lamVar;
          const hourToFetch = iconMode === 'global' ? forecastHour : lamHour;
          let lamR = await api.fetchLAMData(varToFetch, hourToFetch).catch(() => null);
          if (!lamR?.data && iconMode === 'global') {
            lamR = await api.fetchICONDataAtHour(iconVar, forecastHour).catch(() => null);
          }
          if (lamR?.data) {
            const d = lamR.data;
            if (d.stats && !d.statistics) d.statistics = d.stats;
            setIconLamForRadar(d);
          }
          setWrfForRadar(null);
        } else if (model === 'wrf') {
          const wrfR = await api.fetchWRFData(wrfVar, wrfHour).catch(() => null);
          if (wrfR?.data) {
            const d = wrfR.data;
            if (d.stats && !d.statistics) d.statistics = d.stats;
            setWrfForRadar(d);
          }
          setIconLamForRadar(null);
        }
      } catch (e) {}
    };
    fetchProjPreds();
  }, [mergedRadarData, iconVar, lamVar, wrfVar, lamHour, wrfHour, forecastHour, iconMode, model, backendOnline]);

  const getClippedBitmap = useCallback((bitmapObj: any, stationLon: number, stationLat: number, rangeKm: number) => {
    if (!bitmapObj?.image || !stationLon || !stationLat) return null;
    try {
      const img = bitmapObj.image;
      const [lonMin, latMin, lonMax, latMax] = [bitmapObj.bounds[0][0], bitmapObj.bounds[0][1], bitmapObj.bounds[1][0], bitmapObj.bounds[1][1]];
      const lonSpan = lonMax - lonMin, latSpan = latMax - latMin;
      const centerX = ((stationLon - lonMin) / lonSpan) * img.width;
      const centerY = (1 - (stationLat - latMin) / latSpan) * img.height;
      const kmPerPixelLat = (latSpan * 111) / img.height;
      const radiusPx = Math.max(20, rangeKm / kmPerPixelLat);
      const canvas = document.createElement('canvas');
      canvas.width = img.width; canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;
      ctx.drawImage(img, 0, 0);
      ctx.globalCompositeOperation = 'destination-in';
      ctx.beginPath(); ctx.arc(centerX, centerY, radiusPx, 0, Math.PI * 2); ctx.fill();
      return canvas;
    } catch (err) { return null; }
  }, []);

  const clippedIconBitmap = useMemo(() => {
    const r = mergedRadarData || radarOverlay;
    return getClippedBitmap(iconBitmap, r?.lon, r?.lat, getRadarCoverageKm(r));
  }, [iconBitmap, radarOverlay, mergedRadarData, getClippedBitmap, getRadarCoverageKm]);

  const clippedLamBitmap = useMemo(() => {
    const r = mergedRadarData || radarOverlay;
    return getClippedBitmap(lamBitmap, r?.lon, r?.lat, getRadarCoverageKm(r));
  }, [lamBitmap, radarOverlay, mergedRadarData, getClippedBitmap, getRadarCoverageKm]);

  const clippedWrfBitmap = useMemo(() => {
    const r = mergedRadarData || radarOverlay;
    return getClippedBitmap(wrfBitmap, r?.lon, r?.lat, getRadarCoverageKm(r));
  }, [wrfBitmap, radarOverlay, mergedRadarData, getClippedBitmap, getRadarCoverageKm]);

  useEffect(() => { loadModelData(); }, [loadModelData]);

  // Dynamically update available hours when ICON Global variable changes
  useEffect(() => {
    if (model === 'icon' && iconMode === 'global') {
      api.fetchICONAvailableHours(iconVar).then(res => {
        if (res?.data?.hours) {
          const newHours = res.data.hours;
          setAvailableHours(newHours);
          setForecastHour(prev => newHours.includes(prev) ? prev : newHours[0]);
        }
      }).catch(() => {});
    }
  }, [iconVar, model, iconMode]);

  // Auto zoom per model
  useEffect(() => {
    if (model === 'radar' || model === 'verification') {
      setViewState(v => ({ ...v, longitude: 80, latitude: 12, zoom: 6 }));
    } else if (model === 'icon' && iconMode === 'lam') {
      setViewState(v => ({ ...v, longitude: 80, latitude: 20, zoom: 4.5 }));
    } else if (model === 'icon' && iconMode === 'global') {
      setViewState(v => ({ ...v, longitude: 78, latitude: 20, zoom: 3 }));
    } else if (model === 'wrf') {
      setViewState(v => ({ ...v, longitude: 80, latitude: 21, zoom: 3.8 }));
    }
  }, [model, iconMode]);

  // Reset point data when switching tabs to prevent domain error message leakage
  useEffect(() => {
    setSelectedPoint(null);
    setPointData(null);
  }, [model, iconMode]);

  // -- AUTO-UPDATE SELECTED POINT VALUE ON HOUR CHANGE --
  useEffect(() => {
    const hour = model === 'wrf' ? wrfHour
      : model === 'ensemble' ? ensembleHour
        : (iconMode === 'global' ? forecastHour : lamHour);
    const timeStr = getValidTimeIST(hour);

    if (selectedPoint && mapData?.data && mapData.lat && mapData.lon && !pointLoading) {
      const { lat, lon } = selectedPoint;
      try {
        const lats = mapData.lat;
        const lons = mapData.lon;
        const data = mapData.data;

        // Find nearest grid indices (handles both 1D regular and 2D curvilinear grids)
        let iy = 0, ix = 0;
        if (!Array.isArray(lats[0])) {
          // 1D regular grid
          let minDy = Math.abs(lats[0] - lat);
          for (let i = 1; i < lats.length; i++) {
            const dy = Math.abs(lats[i] - lat);
            if (dy < minDy) { minDy = dy; iy = i; }
          }
          let minDx = Math.abs(lons[0] - lon);
          for (let j = 1; j < lons.length; j++) {
            const dx = Math.abs(lons[j] - lon);
            if (dx < minDx) { minDx = dx; ix = j; }
          }
        } else {
          // 2D curvilinear grid (WRF / ensemble)
          let minDist = Infinity;
          for (let i = 0; i < lats.length; i++) {
            for (let j = 0; j < lats[0].length; j++) {
              const d = Math.pow(lats[i][j] - lat, 2) + Math.pow(lons[i][j] - lon, 2);
              if (d < minDist) { minDist = d; iy = i; ix = j; }
            }
          }
        }

        const val = Array.isArray(data[iy]) ? data[iy][ix] : null;
        if (val !== null && val !== -999 && isFinite(val)) {
          setSelectedPoint((prev: any) => {
            if (!prev) return null;
            if (prev.value === val) return prev;
            return { ...prev, value: val };
          });

          setPointData((prev: any) => {
            const base = prev || { lat, lon, hour, models: {} };
            
            const unit = mapData.unit || '°C';
            const vName = mapData.variable_name || mapData.variable || 'Value';
            const activeModelKey = model === 'icon' ? (iconMode === 'global' ? 'icon_global' : 'icon_lam') : (model === 'wrf' ? 'wrf' : 'ensemble');
            const currentValStr = val.toFixed(2);
            
            if (base.models?.[activeModelKey]?.temperature === currentValStr &&
                base.models?.[activeModelKey]?.time === timeStr &&
                base.models?.[activeModelKey]?.unit === unit &&
                base.models?.[activeModelKey]?.varName === vName) {
              return prev;
            }

            const next = { ...base, models: { ...base.models } };
            if (model === 'icon' && iconMode === 'lam') {
              next.models.icon_lam = { ...(next.models.icon_lam || {}), temperature: currentValStr, time: timeStr, unit, varName: vName };
            } else if (model === 'wrf') {
              next.models.wrf = { ...(next.models.wrf || {}), temperature: currentValStr, time: timeStr, unit, varName: vName };
            } else if (model === 'icon' && iconMode === 'global') {
              next.models.icon_global = { ...(next.models.icon_global || {}), temperature: currentValStr, time: timeStr, unit, varName: vName };
            } else if (model === 'ensemble') {
              const ensParam = ENSEMBLE_PARAMS.find((p: any) => p.id === (mapData.variable || ensembleVar));
              const ensUnit = ensParam?.unit || unit;
              const ensVarLabel = ensParam?.label || vName;
              const modeLabel = mapData.mode_label || ensembleMode;
              next.models.ensemble = {
                ...(next.models.ensemble || {}),
                temperature: currentValStr,
                time: timeStr,
                unit: ensUnit,
                varName: ensVarLabel,
                modeLabel,
              };
            }
            return next;
          });
        }
      } catch (e) { console.error("Point lookup failed", e); }
    }
  }, [mapData, forecastHour, wrfHour, lamHour, ensembleHour, ensembleVar, ensembleMode, selectedPoint, pointLoading, model, iconMode, getValidTimeIST]);

  // Handle resize and window initialization
  useEffect(() => {
    if (typeof window !== 'undefined') {
      setCanvasSize({ width: window.innerWidth, height: window.innerHeight });
      const handleResize = () => setCanvasSize({ width: window.innerWidth, height: window.innerHeight });
      window.addEventListener('resize', handleResize);
      return () => window.removeEventListener('resize', handleResize);
    }
  }, []);

  // Handle health check and init
  useEffect(() => {
    init();
    checkBackendHealth();
    const b = setInterval(checkBackendHealth, 5000);
    return () => clearInterval(b);
  }, [checkBackendHealth, init]);

  // Animation Loop
  useEffect(() => {
    if (!playing) return;
    const interval = setInterval(() => {
      if (model === 'icon') {
        if (iconMode === 'global') {
          const idx = availableHours.indexOf(forecastHour);
          setForecastHour(availableHours[(idx + 1) % availableHours.length]);
        } else {
          const idx = lamAvailableHours.indexOf(lamHour);
          setLamHour(lamAvailableHours[(idx + 1) % lamAvailableHours.length]);
        }
      } else if (model === 'wrf') {
        const idx = wrfAvailableHours.indexOf(wrfHour);
        setWrfHour(wrfAvailableHours[(idx + 1) % wrfAvailableHours.length]);
      } else if (model === 'ensemble') {
        const idx = ensembleAvailableHours.indexOf(ensembleHour);
        setEnsembleHour(ensembleAvailableHours[(idx + 1) % ensembleAvailableHours.length]);
      }
    }, 800);
    return () => clearInterval(interval);
  }, [playing, model, iconMode, availableHours, lamAvailableHours, wrfAvailableHours, ensembleAvailableHours, forecastHour, lamHour, wrfHour, ensembleHour]);

  // Wind Data fetcher
  useEffect(() => {
    if (!showWindLayer || !backendOnline) { setWindData(null); return; }
    if (model === 'icon') {
      if (iconMode === 'global') api.fetchICONWind().then(r => setWindData(r.data)).catch(() => {});
      else api.fetchLAMWind(lamHour).then(r => setWindData(r.data)).catch(() => {});
    } else if (model === 'wrf') {
      api.fetchWRFWind().then(r => setWindData(r.data)).catch(() => {});
    }
  }, [model, iconMode, lamHour, showWindLayer, backendOnline]);

  // Wind Particle Engine (12k Particles)
  useEffect(() => {
    const canvas = windCanvasRef.current;
    if (!canvas || !windData?.u || !windData?.v || !showWindLayer) {
      if (animRef.current) cancelAnimationFrame(animRef.current);
      if (canvas) canvas.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const [W, H] = [canvas.width, canvas.height];
    const [uGrid, vGrid] = [windData.u, windData.v];
    const [rows, cols] = [uGrid.length, uGrid[0]?.length || 0];
    
    const flatten = (g: any) => Array.isArray(g[0]) ? g.flat() : g;
    const lats = flatten(windData.lat).filter(Number.isFinite);
    const lons = flatten(windData.lon).filter(Number.isFinite);
    if (!lats.length) return;
    const [LAT_MIN, LAT_MAX] = [Math.min(...lats), Math.max(...lats)];
    const [LON_MIN, LON_MAX] = [Math.min(...lons), Math.max(...lons)];

    const project = (lat: number, lon: number) => {
      const scale = Math.pow(2, viewState.zoom);
      const worldSize = 512 * scale;
      const x = ((lon + 180) / 360) * worldSize;
      const latRad = (lat * Math.PI) / 180;
      const y = ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * worldSize;
      const cx = ((viewState.longitude + 180) / 360) * worldSize;
      const cy = ((1 - Math.log(Math.tan((viewState.latitude * Math.PI) / 180) + 1 / Math.cos((viewState.latitude * Math.PI) / 180)) / Math.PI) / 2) * worldSize;
      return { x: x - cx + W / 2, y: y - cy + H / 2 };
    };

    const tl = project(LAT_MAX, LON_MIN), br = project(LAT_MIN, LON_MAX);
    const dW = Math.max(1, br.x - tl.x), dH = Math.max(1, br.y - tl.y);

    particlesRef.current = Array.from({ length: 12000 }, () => ({
      x: tl.x + Math.random() * dW, y: tl.y + Math.random() * dH,
      age: Math.random() * 80, maxAge: 120 + Math.random() * 100
    }));

    const animate = () => {
      ctx.fillStyle = 'rgba(0,0,0,0.05)'; ctx.fillRect(0, 0, W, H);
      particlesRef.current.forEach(p => {
        const nx = (p.x - tl.x) / dW, ny = (p.y - tl.y) / dH;
        if (nx < 0 || nx > 1 || ny < 0 || ny > 1) { p.age = p.maxAge; return; }
        const r = Math.floor((1 - ny) * (rows - 1)), c = Math.floor(nx * (cols - 1));
        const u = uGrid[r]?.[c] || 0, v = vGrid[r]?.[c] || 0;
        const speed = Math.sqrt(u*u + v*v);
        const step = 1.5 + Math.min(speed / 4, 5);
        const nx_p = p.x + (u / (speed || 1)) * step, ny_p = p.y - (v / (speed || 1)) * step;
        
        const alpha = Math.min(1, (p.maxAge - p.age) / 25) * 0.9;
        const sn = Math.min(1, speed / 22);
        ctx.strokeStyle = sn < 0.3 ? `rgba(0,${180 + sn*255},255,${alpha})` : (sn < 0.7 ? `rgba(${(sn-0.3)*300},255,255,${alpha})` : `rgba(255,255,50,${alpha})`);
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(nx_p, ny_p); ctx.stroke();
        p.x = nx_p; p.y = ny_p; p.age++;
        if (p.age >= p.maxAge) { p.x = tl.x + Math.random() * dW; p.y = tl.y + Math.random() * dH; p.age = 0; }
      });
      animRef.current = requestAnimationFrame(animate);
    };
    animate();
    return () => { if (animRef.current) cancelAnimationFrame(animRef.current); };
  }, [windData, viewState, showWindLayer]);

  const getLayers = useCallback(() => {
    const layers: any[] = [];
    const inRadarFocusMode = showRadarOverlay || !!mergedRadarData;

    // Bitmap Layers (High Fidelity - Primary)
    if (!inRadarFocusMode) {
      if (model === 'icon') {
        const bitmap = iconMode === 'global' ? iconBitmap : lamBitmap;
        if (bitmap?.image) {
          layers.push(new BitmapLayer({
            id: 'icon-bitmap-layer',
            image: bitmap.image,
            bounds: [bitmap.bounds[0][0], bitmap.bounds[0][1], bitmap.bounds[1][0], bitmap.bounds[1][1]],
            opacity: mergedRadarData ? 0.3 : 0.85
          }));
        }
      } else if (model === 'wrf' && wrfBitmap?.image) {
        layers.push(new BitmapLayer({
          id: 'wrf-bitmap-layer',
          image: wrfBitmap.image,
          bounds: [wrfBitmap.bounds[0][0], wrfBitmap.bounds[0][1], wrfBitmap.bounds[1][0], wrfBitmap.bounds[1][1]],
          opacity: mergedRadarData ? 0.3 : 0.85
        }));
      }
    } else {
      // Clipped Bitmaps for Focus Radar mode
      const clipped = model === 'wrf' ? clippedWrfBitmap : (iconMode === 'global' ? clippedIconBitmap : clippedLamBitmap);
      const original = model === 'wrf' ? wrfBitmap : (iconMode === 'global' ? iconBitmap : lamBitmap);
      if (clipped && original) {
        layers.push(new BitmapLayer({
          id: 'clipped-bitmap-layer',
          image: clipped,
          bounds: [original.bounds[0][0], original.bounds[0][1], original.bounds[1][0], original.bounds[1][1]],
          opacity: mergedRadarData ? 0.4 : 0.9
        }));
      }
    }

    // ── Main weather heatmap / bitmap ──
    const hasValidBitmap = (model === 'wrf' && wrfBitmap?.image) || (model === 'icon' && (iconMode === 'global' ? iconBitmap?.image : lamBitmap?.image));
    const showHeatmap = !inRadarFocusMode && !hasValidBitmap && !['satellite', 'radar', 'verification'].includes(model);

    if (memoizedPts.length > 0 && showHeatmap) {
      const activeVar = model === 'icon' ? (iconMode === 'global' ? iconVar : lamVar) : (model === 'wrf' ? wrfVar : ensembleVar);
      layers.push(new HeatmapLayer({
        id: `weather-heatmap-${activeVar}`,
        data: memoizedPts,
        pickable: true,
        getPosition: (d: any) => d.position,
        getWeight: (d: any) => {
          const min = stats?.min ?? 0,
            max = stats?.max ?? 1;
          return Math.max(0.01, (d.value - min) / (max - min + 0.0001));
        },
        radiusPixels: 25,
        intensity: 1.5,
        colorRange: getColorRange(activeVar) as any,
      }));
    }

    // ── Radar Layer ──
    if (model === 'radar' && radarOverlay?.data && memoizedRadarPts.length > 0 && !mergedRadarData) {
      layers.push(new HeatmapLayer({
        id: 'radar-heatmap',
        data: memoizedRadarPts,
        getPosition: (d: any) => d.position,
        getWeight: (d: any) => Math.max(0.01, (d.value - 5) / 55),
        radiusPixels: 40,
        intensity: 1.5,
        threshold: 0.03,
        colorRange: [
          [0, 100, 255, 120], [0, 200, 255, 140], [0, 255, 0, 160],
          [255, 255, 0, 180], [255, 140, 0, 200], [255, 0, 0, 220]
        ],
      }));

      // Coverage circle
      if (radarOverlay?.lat && radarOverlay?.lon) {
        layers.push(new ScatterplotLayer({
          id: 'radar-coverage',
          data: [{
            position: [radarOverlay.lon, radarOverlay.lat],
            radius: (radarOverlay.max_range_km || 250) * 1000
          }],
          getPosition: (d: any) => d.position,
          getRadius: (d: any) => d.radius,
          getFillColor: [255, 68, 136, 15],
          getLineColor: [255, 68, 136, 180],
          lineWidthMinPixels: 2,
          stroked: true,
          filled: true,
        }));
      }
    }
    // ── Merged Radar Focus Layers ──
    if (mergedRadarBitmap?.image || mergedRadarData?.points?.length > 0) {
      if (mergedRadarBitmap?.image) {
        layers.push(new BitmapLayer({
          id: 'merged-radar-bitmap',
          image: mergedRadarBitmap.image,
          bounds: [
            mergedRadarBitmap.bounds[0][0], mergedRadarBitmap.bounds[0][1],
            mergedRadarBitmap.bounds[1][0], mergedRadarBitmap.bounds[1][1]
          ],
          opacity: 0.85,
        }));
      } else if (mergedRadarData?.points?.length > 0) {
        const mMin = mergedRadarData.statistics?.min ?? 5;
        const mMax = Math.max(mergedRadarData.statistics?.max ?? 70, mMin + 1);
        layers.push(new HeatmapLayer({
          id: 'merged-radar-heatmap',
          data: mergedRadarData.points,
          getPosition: (d: any) => [d.lon, d.lat],
          getWeight: (d: any) => Math.max(0.01, (d.value - mMin) / (mMax - mMin + 0.001)),
          radiusPixels: 35,
          intensity: 1.2,
          threshold: 0.05,
          colorRange: [
            [0, 255, 255, 100],   // Cyan (Light)
            [0, 255, 0, 150],     // Green (Moderate)
            [255, 255, 0, 200],   // Yellow (Heavy)
            [255, 128, 0, 220],   // Orange (Very Heavy)
            [255, 0, 0, 240],     // Red (Extreme)
            [255, 0, 255, 255],   // Purple (Severe)
          ] as any,
        }));
      }

      const stLat = mergedRadarBitmap?.lat || mergedRadarData?.lat;
      const stLon = mergedRadarBitmap?.lon || mergedRadarData?.lon;
      if (stLat && stLon) {
        layers.push(new ScatterplotLayer({
          id: 'merged-radar-center',
          data: [{ position: [stLon, stLat] }],
          getPosition: (d: any) => d.position,
          getRadius: 12000,
          radiusMinPixels: 8,
          getFillColor: [255, 136, 0, 240],
          getLineColor: [255, 255, 255, 230],
          lineWidthMinPixels: 2,
          stroked: true,
          pickable: false,
        }));
      }
    }

    // ── Satellite Layer ──
    if (model === 'satellite' && mapData?.data && memoizedPts.length > 0) {
      const min = mapData.statistics?.min ?? 0;
      const max = mapData.statistics?.max ?? 100;
      layers.push(new HeatmapLayer({
        id: 'satellite-heatmap',
        data: memoizedPts,
        getPosition: (d: any) => d.position,
        getWeight: (d: any) => Math.max(0.01, (d.value - min) / (max - min + 0.001)),
        radiusPixels: 18,
        intensity: 2.0,
        threshold: 0.02,
        colorRange: [
          [0, 0, 80, 100], [0, 50, 200, 120], [0, 150, 255, 140],
          [100, 255, 200, 150], [255, 200, 0, 160], [255, 50, 0, 180]
        ],
      }));
    }

    if (model === 'verification' && verReport) {
      const paramData = verReport.details?.ICON?.[verActiveParam]?.stations || [];
      const stationPts = paramData.map((s: any) => ({
        id: s.station,
        lon: s.lon,
        lat: s.lat,
        observed: s.observed,
        forecast: s.forecast,
        error: s.observed !== null && s.forecast !== null ? Math.abs(s.observed - s.forecast) : null,
      }));
      layers.push(new ScatterplotLayer({
        id: 'ver-stations',
        data: stationPts,
        getPosition: (d: any) => [d.lon, d.lat],
        getRadius: (d: any) => {
          if (d.error === null) return 25000;
          const cfg = VERIFICATION_THRESHOLDS[verActiveParam] || { baseRadius: 20000, radiusMultiplier: 3000 };
          return Math.max(cfg.baseRadius, d.error * cfg.radiusMultiplier);
        },
        getFillColor: (d: any) => {
          if (d.error === null) return [80, 80, 120, 160];
          const cfg = VERIFICATION_THRESHOLDS[verActiveParam] || { green: 2.0, orange: 8.0 };
          if (d.error < cfg.green) return [0, 255, 136, 200];
          if (d.error < cfg.orange) return [255, 200, 0, 200];
          return [255, 60, 60, 200];
        },
        getLineColor: [0, 255, 136, 60],
        lineWidthMinPixels: 1.5,
        stroked: true,
        pickable: true,
      }));
    }
    // Assimilation Increment Layer
    if (showIncrement && incrementData?.image) {
      const b = incrementData;
      layers.push(new BitmapLayer({
        id: 'increment-bitmap-layer',
        image: b.image,
        bounds: [b.bounds[0][0], b.bounds[0][1], b.bounds[1][0], b.bounds[1][1]],
        opacity: 0.7
      }));
    }

    if (indiaGeoJSON) {
      // Outer thick white border for visibility over any basemap/overlay
      layers.push(new GeoJsonLayer({
        id: 'india-borders-outer',
        data: indiaGeoJSON,
        pickable: false,
        stroked: true,
        filled: false,
        getLineColor: [255, 255, 255, 230],
        getLineWidth: 4000,
        lineWidthMinPixels: 3.5,
      }));
      // Inner thin dark border for crisp definition
      layers.push(new GeoJsonLayer({
        id: 'india-borders-inner',
        data: indiaGeoJSON,
        pickable: true,
        stroked: true,
        filled: false,
        getLineColor: [10, 20, 40, 220],
        getLineWidth: 1500,
        lineWidthMinPixels: 1.5,
      }));
    }

    return layers;
  }, [indiaGeoJSON, memoizedPts, memoizedRadarPts, loading, stats, model, iconMode, iconVar, lamVar, wrfVar, ensembleVar, iconBitmap, lamBitmap, wrfBitmap, showRadarOverlay, mergedRadarData, mergedRadarBitmap, clippedIconBitmap, clippedLamBitmap, clippedWrfBitmap, showIncrement, incrementData, radarOverlay]);

  const [plotlyLib, setPlotlyLib] = useState<any>(null);

  // Load Plotly only on client
  useEffect(() => {
    if (typeof window !== 'undefined') {
      import('plotly.js-dist-min').then(mod => setPlotlyLib(mod.default));
    }
  }, []);

  // Plotly chart engine
  useEffect(() => {
    if (!plotRef.current || loading || !plotlyLib) return;
    try {
      if (model === 'verification' && verReport?.ICON) {
        const params = Object.keys(verReport.ICON);
        plotlyLib.newPlot(plotRef.current, [
          { type: 'bar', name: 'ICON RMSE', x: params, y: params.map(p => verReport.ICON[p]?.rmse || 0), marker: { color: '#00d4ff' } },
          { type: 'bar', name: 'WRF RMSE', x: params, y: params.map(p => (verReport.WRF?.[p]?.rmse ?? 0)), marker: { color: '#ff4488' } }
        ], {
          paper_bgcolor: '#060f1e', plot_bgcolor: '#060f1e',
          font: { color: '#6a8fa8', family: 'Inter', size: 10 },
          margin: { l: 40, r: 15, t: 20, b: 50 },
          legend: { font: { color: '#aaa', size: 8 } },
          xaxis: { color: '#2a4055', gridcolor: '#0a2040', tickangle: -30, tickfont: { size: 8 } },
          yaxis: { color: '#2a4055', gridcolor: '#0a2040', title: 'RMSE', titlefont: { size: 9 }, tickfont: { size: 8 } },
          barmode: 'group',
        }, { responsive: true, displayModeBar: false });
      } else if (model === 'radar' && radarProducts?.qpe?.data) {
        const d = radarProducts.qpe.data;
        plotlyLib.newPlot(plotRef.current, [{
          z: d, type: 'heatmap', colorscale: 'Jet',
          showscale: false, connectgaps: true
        }], {
          margin: { t: 0, b: 0, l: 0, r: 0 }, paper_bgcolor: 'transparent', plot_bgcolor: 'transparent',
          xaxis: { visible: false }, yaxis: { visible: false }
        }, { responsive: true, displayModeBar: false });
      } else if (mapData?.data) {
        const d = mapData.data;
        plotlyLib.newPlot(plotRef.current, [{
          z: d, type: 'heatmap', colorscale: 'Viridis',
          showscale: false, connectgaps: true
        }], {
          margin: { t: 0, b: 0, l: 0, r: 0 }, paper_bgcolor: 'transparent', plot_bgcolor: 'transparent',
          xaxis: { visible: false }, yaxis: { visible: false }
        }, { responsive: true, displayModeBar: false });
      }
    } catch (e) {}
  }, [mapData, radarProducts, model, loading, plotlyLib, verActiveParam, verReport]);

  const layers = useMemo(() => getLayers(), [getLayers]);

  const formatPointOrMeanValue = (val: any) => {
    if (val === null || val === undefined || val === '') return '—';
    const num = typeof val === 'number' ? val : parseFloat(val);
    return isNaN(num) ? '—' : num.toFixed(2);
  };

  return (
    <div style={{ width: '100vw', height: '100vh', display: 'flex', flexDirection: 'column', background: '#020812', overflow: 'hidden' }}>
      <style>{`
        @keyframes pulse-glow { 0% { opacity: 0.6; } 50% { opacity: 1; box-shadow: 0 0 15px rgba(0, 212, 255, 0.2); } 100% { opacity: 0.6; } }
        @keyframes spin { 100% { transform: rotate(360deg); } }
        @keyframes shine { 0% { left: -100%; top: 0; } 100% { left: 200%; top: 0; } }
        .nav-tab:hover { transform: translateZ(20px) scale(1.05) !important; filter: brightness(1.2); }
        button:hover { filter: brightness(1.1); transform: translateY(-1px); }
        .premium-card { background: #061122; border: 1px solid #0a2040; border-radius: 12px; box-shadow: 0 10px 30px rgba(0,0,0,0.5); }
      `}</style>

      {/* HEADER */}
      <div style={{ height: 52, flexShrink: 0, background: 'linear-gradient(90deg, #020d1f, #030f22, #020d1f)', borderBottom: '1px solid #0a2040', display: 'flex', alignItems: 'center', padding: '0 16px', gap: 10, boxShadow: '0 2px 20px #00000080' }}>
        <div onClick={() => { sessionStorage.clear(); router.push('/login'); }} style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
          <div style={{ fontSize: 18 }}>🛰</div>
          <div>
            <div style={{ fontFamily: 'Orbitron, sans-serif', color: '#00d4ff', fontSize: 11, fontWeight: 700, letterSpacing: 2 }}>ISTRAC NWP</div>
            <div style={{ color: '#2a4055', fontSize: 8, letterSpacing: 1 }}>ISRO · BENGALURU</div>
          </div>
        </div>
        <div style={{ width: 1, height: 28, background: '#0a2040' }} />

        <div style={{ display: 'flex', gap: 2, perspective: '600px' }}>
          {MODELS.map(m => (
            <button
              key={m.id}
              onClick={() => { setModel(m.id); setShowRadarOverlay(false); setMergedRadarData(null); }}
              onMouseEnter={e => {
                e.currentTarget.style.transform = 'translateY(-3px) scale(1.06)';
                e.currentTarget.style.boxShadow = `0 0 14px ${m.color}99, 0 4px 18px ${m.color}55`;
                e.currentTarget.style.color = m.color;
              }}
              onMouseLeave={e => {
                e.currentTarget.style.transform = 'translateY(0) scale(1)';
                e.currentTarget.style.boxShadow = 'none';
                e.currentTarget.style.color = model === m.id ? m.color : '#ffffff';
              }}
              style={{
                padding: '5px 11px', borderRadius: 6, border: 'none', cursor: 'pointer',
                fontSize: 11, fontWeight: model === m.id ? 700 : 400,
                background: model === m.id ? `${m.color}20` : 'transparent',
                color: model === m.id ? m.color : '#ffffff',
                borderBottom: model === m.id ? `2px solid ${m.color}` : '2px solid transparent',
                transition: 'all 0.18s cubic-bezier(.4,2,.6,1)',
                whiteSpace: 'nowrap', willChange: 'transform',
              }}>{m.icon} {m.label}</button>
          ))}
        </div>

        {model === 'icon' && (
          <div style={{ display: 'flex', background: '#0a2040', borderRadius: 6, padding: 2, gap: 2 }}>
            <button onClick={() => setIconMode('global')} style={{ padding: '4px 10px', borderRadius: 4, border: 'none', cursor: 'pointer', fontSize: 10, background: iconMode === 'global' ? '#00d4ff30' : 'transparent', color: iconMode === 'global' ? '#00d4ff' : '#334' }}>🌍 Global</button>
            <button onClick={() => setIconMode('lam')} style={{ padding: '4px 10px', borderRadius: 4, border: 'none', cursor: 'pointer', fontSize: 10, background: iconMode === 'lam' ? '#00aaff30' : 'transparent', color: iconMode === 'lam' ? '#00aaff' : '#334' }}>🇮🇳 LAM India</button>
          </div>
        )}

        <div style={{ flex: 1 }} />
        
        {['icon', 'wrf'].includes(model) && (
          <button onClick={() => setShowWindLayer(v => !v)} style={{ padding: '4px 10px', borderRadius: 6, fontSize: 11, cursor: 'pointer', background: showWindLayer ? '#00ff8820' : '#0a2040', color: showWindLayer ? '#00ff88' : '#ffffff', border: `1px solid ${showWindLayer ? '#00ff8840' : '#0a2040'}` }}>💨 Wind {showWindLayer ? 'ON' : 'OFF'}</button>
        )}

        {['icon', 'wrf', 'radar'].includes(model) && (
          <div style={{ position: 'relative' }}>
            <button onClick={() => setShowRadarSelector(v => !v)} style={{
              padding: '4px 10px', borderRadius: 6, fontSize: 11, cursor: 'pointer', transition: 'all 0.2s',
              background: mergedRadarData ? '#ff880020' : showRadarOverlay ? '#ff448820' : '#0a2040',
              color: mergedRadarData ? '#ff8800' : showRadarOverlay ? '#ff4488' : '#ffffff',
              border: `1px solid ${mergedRadarData ? '#ff880040' : showRadarOverlay ? '#ff448840' : '#0a2040'}`
            }}>
              📡 Focus Radar {mergedRadarData ? `🔀 ${mergedRadarData.station}` : showRadarOverlay ? `✓ ${radarOverlay?.name}` : '— Select Station'}
            </button>
            {showRadarSelector && (
              <div style={{ position: 'absolute', top: '110%', left: 0, marginTop: 4, background: '#060f1e', border: '1px solid #0a2040', borderRadius: 8, minWidth: 320, zIndex: 1000, boxShadow: '0 12px 40px rgba(0,0,0,0.8)', maxHeight: 500, overflow: 'auto', animation: 'fade-in 0.2s' }}>
                <div style={{ padding: '8px 12px', color: '#6a8fa8', fontSize: 10, borderBottom: '1px solid #0a2040', display: 'flex', justifyContent: 'space-between' }}>
                  <span>FOCUS PARAMETER ON RADAR AREA</span>
                  {(showRadarOverlay || mergedRadarData) && <span onClick={() => { setShowRadarOverlay(false); setMergedRadarData(null); setShowRadarSelector(false); }} style={{ color: '#ff4444', cursor: 'pointer', fontSize: 10 }}>✕ Clear</span>}
                </div>
                {radarStations.map(s => (
                  <div key={s.id}>
                    <div style={{ padding: '9px 14px', cursor: 'pointer', fontSize: 12, color: radarOverlay?.station === s.id ? '#ff4488' : '#6a8fa8', background: radarOverlay?.station === s.id ? '#ff448810' : 'transparent', borderLeft: radarOverlay?.station === s.id ? '2px solid #ff4488' : '2px solid transparent', borderBottom: '1px solid #0a204060', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div onClick={() => loadRadarOverlay(s.id)} style={{ flex: 1 }}>
                        <div style={{ fontWeight: 600 }}>📡 {s.name}</div>
                        <div style={{ fontSize: 9, color: '#2a4055', marginTop: 2 }}>{s.id} · {s.files} files</div>
                      </div>
                      <div onClick={async (e) => {
                        e.stopPropagation();
                        if (expandedRadar === s.id) { setExpandedRadar(null); return; }
                        setExpandedRadar(s.id);
                        if (!radarFileMap[s.id]) {
                          const r = await api.fetchRadarFiles(s.id);
                          setRadarFileMap(prev => ({ ...prev, [s.id]: r.data }));
                        }
                      }} style={{ padding: '3px 8px', background: '#0a2040', borderRadius: 4, color: expandedRadar === s.id ? '#00d4ff' : '#6a8fa8', fontSize: 10, cursor: 'pointer' }}>
                        {expandedRadar === s.id ? '▾' : '▸'}
                      </div>
                    </div>
                    {expandedRadar === s.id && (
                      <div style={{ background: '#030b17', paddingBottom: 5 }}>
                        {radarFileMap[s.id]?.dates.map((dg: any) => (
                          <div key={dg.date} style={{ padding: '8px 14px', borderBottom: '1px solid #0a204040', background: '#02081240' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                              <span style={{ color: '#00d4ff', fontSize: 10, fontWeight: 700, fontFamily: 'monospace' }}>📅 {dg.date}</span>
                              <button onClick={async () => {
                                setMergingRadar(s.id + dg.date);
                                try {
                                  const r = await api.fetchRadarMerge(s.id, dg.date);
                                  if (r.data?.status === 'success') {
                                    setMergedRadarData(r.data);
                                    try {
                                      const b = await api.fetchRadarMergeBitmap(s.id);
                                      setMergedRadarBitmap(b.data);
                                    } catch (e) {}
                                    setShowRadarSelector(false);
                                    setViewState(v => ({ ...v, longitude: r.data.lon, latitude: r.data.lat, zoom: 7 }));
                                  }
                                } catch (e) {}
                                setMergingRadar(null);
                              }} style={{ 
                                padding: '3px 10px', borderRadius: 5, 
                                border: '1px solid #ff880060', 
                                background: mergingRadar === s.id + dg.date ? '#ff880030' : '#ff880015', 
                                color: '#ff8800', fontSize: 9, fontWeight: 700, cursor: 'pointer',
                                transition: 'all 0.2s'
                              }}>
                                {mergingRadar === s.id + dg.date ? '⏳ Merging...' : '🔀 Merge & Predict with ICON+WRF'}
                              </button>
                            </div>
                            {dg.files.map((f: any) => (
                              <div key={f.filename} style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0', fontSize: 9, color: '#4a6880' }}>
                                <span style={{ fontFamily: 'monospace' }}>🕐 {f.time.slice(0,2)}:{f.time.slice(2,4)}:{f.time.slice(4,6)} UTC</span>
                                <span style={{ color: '#2a4055' }}>{f.size_mb} MB</span>
                              </div>
                            ))}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <div style={{ width: 8, height: 8, borderRadius: '50%', background: backendOnline ? '#00ff88' : '#ff4444', boxShadow: `0 0 8px ${backendOnline ? '#00ff88' : '#ff4444'}`, animation: 'pulse-glow 2s infinite' }} />
          <span style={{ color: backendOnline ? '#00ff88' : '#ff4444', fontSize: 10, fontFamily: 'monospace' }}>{backendOnline ? 'BACKEND ONLINE' : 'OFFLINE'}</span>
          {!backendOnline && <button onClick={reconnectBackend} style={{ padding: '3px 8px', borderRadius: 4, background: '#ff444415', color: '#ff4444', fontSize: 10, cursor: 'pointer', border: '1px solid #ff444440' }}>↻ RECONNECT</button>}
        </div>

        <div style={{ display: 'flex', gap: 10, marginRight: 15 }}>
          {[{ label: 'ICON', color: '#00d4ff' }, { label: 'WRF', color: '#0088ff' }, { label: 'DWR', color: '#ff4488' }].map(s => (
            <div key={s.label} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <div style={{ width: 6, height: 6, borderRadius: '50%', background: s.color, boxShadow: `0 0 6px ${s.color}` }} />
              <span style={{ color: '#2a4055', fontSize: 9, fontWeight: 700, fontFamily: 'monospace' }}>{s.label}</span>
            </div>
          ))}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '4px 8px', background: '#060f1e', borderRadius: 6, border: '1px solid #0a2040', transition: 'all 0.2s' }}>
          <div style={{ width: 22, height: 22, borderRadius: '50%', background: 'linear-gradient(135deg, #0044cc, #00d4ff)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 9 }}>👤</div>
          <div>
            <div style={{ color: '#00d4ff', fontSize: 10, fontWeight: 700 }}>{user.name}</div>
            <div style={{ color: '#2a4055', fontSize: 8, textTransform: 'uppercase' }}>{user.role || 'Forecaster'}</div>
          </div>
          <button onClick={() => { sessionStorage.clear(); router.push('/login'); }} style={{ background: 'none', border: 'none', color: '#2a4055', cursor: 'pointer', fontSize: 13, marginLeft: 5 }} onMouseEnter={e => e.currentTarget.style.color = '#ff4444'} onMouseLeave={e => e.currentTarget.style.color = '#2a4055'}>⏻</button>
        </div>
      </div>

      {/* MAIN */}
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
        <div style={{ flex: 1, position: 'relative' }}>
          {/* STATION COMPARISON CARD */}
          {model === 'verification' && verReport && (
            <div className="premium-card" style={{ position: 'absolute', top: 20, left: 20, zIndex: 30, width: 400, padding: 16, background: '#020812dd', backdropFilter: 'blur(10px)' }}>
              <div style={{ fontFamily: 'Orbitron, sans-serif', color: '#00ff88', fontSize: 11, letterSpacing: 2, marginBottom: 16, display: 'flex', alignItems: 'center', gap: 10 }}>
                📊 STATION COMPARISON — {verActiveParam.replace(/_/g, ' ').toUpperCase()}
              </div>
              
              <div style={{ display: 'grid', gridTemplateColumns: '120px 1fr 1fr 70px', gap: 8, borderBottom: '1px solid #ffffff10', paddingBottom: 8, marginBottom: 8 }}>
                {['Station', 'Observed', 'ICON Fcst', 'Error'].map(h => (
                  <div key={h} style={{ color: '#6a8fa8', fontSize: 9, fontWeight: 700 }}>{h.toUpperCase()}</div>
                ))}
              </div>

              <div style={{ maxHeight: 300, overflowY: 'auto' }}>
                {(verReport.details?.ICON?.[verActiveParam]?.stations || []).map((s: any) => {
                  const wrfSt = (verReport.details?.WRF?.[verActiveParam]?.stations || []).find((w: any) => w.station === s.station);
                  const err = s.observed !== null && s.forecast !== null ? Math.abs(s.observed - s.forecast) : null;
                  const errColor = err === null ? '#444' : err < 2 ? '#00ff88' : err < 8 ? '#ffcc00' : '#ff4455';
                  return (
                    <div key={s.station} style={{ display: 'grid', gridTemplateColumns: '120px 1fr 1fr 70px', gap: 8, padding: '8px 0', borderBottom: '1px solid #ffffff05', alignItems: 'center' }}>
                      <div>
                        <div style={{ color: '#00d4ff', fontSize: 10, fontWeight: 700 }}>📡 {s.station}</div>
                        <div style={{ color: '#2a4055', fontSize: 8 }}>{s.lat?.toFixed(2)}°N {s.lon?.toFixed(2)}°E</div>
                      </div>
                      <div style={{ color: '#00ff88', fontSize: 11, fontFamily: 'monospace' }}>{s.observed != null ? s.observed.toFixed(2) : '—'}</div>
                      <div>
                        <div style={{ color: '#00d4ff', fontSize: 11, fontFamily: 'monospace' }}>{s.forecast != null ? s.forecast.toFixed(2) : '—'} <span style={{ fontSize: 8 }}>ICON</span></div>
                        {wrfSt && <div style={{ color: '#ff4488', fontSize: 9, fontFamily: 'monospace' }}>{wrfSt.forecast != null ? wrfSt.forecast.toFixed(2) : '—'} <span style={{ fontSize: 8 }}>WRF</span></div>}
                      </div>
                      <div style={{ background: `${errColor}20`, border: `1px solid ${errColor}40`, borderRadius: 4, padding: '2px 4px', textAlign: 'center', color: errColor, fontSize: 10, fontWeight: 700 }}>
                        {err != null ? `±${err.toFixed(1)}` : 'N/A'}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div style={{ display: 'flex', gap: 12, marginTop: 16, borderTop: '1px solid #ffffff10', paddingTop: 12 }}>
                {[['#00ff88', 'Good'], ['#ffcc00', 'Moderate'], ['#ff4455', 'Poor']].map(([c, l]) => (
                  <div key={l} style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                    <div style={{ width: 8, height: 8, borderRadius: '50%', background: c }} />
                    <span style={{ color: '#6a8fa8', fontSize: 9 }}>{l}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
          {/* RADAR FOCUS INFO CARD */}
          {mergedRadarData && (
            <div className="premium-card" style={{ position: 'absolute', top: 20, right: 20, zIndex: 30, width: 320, padding: 16, background: '#020812dd', backdropFilter: 'blur(10px)', border: '1px solid #ff880040' }}>
              <div style={{ fontFamily: 'Orbitron, sans-serif', color: '#ff8800', fontSize: 11, letterSpacing: 2, marginBottom: 12, display: 'flex', alignItems: 'center', gap: 10 }}>
                📡 RADAR FOCUS — {mergedRadarData.station}
              </div>
              <div style={{ fontSize: 10, color: '#6a8fa8', marginBottom: 15, lineHeight: 1.5 }}>
                {mergedRadarData.files_merged} files merged · {mergedRadarData.statistics?.n_points?.toLocaleString()} points
                · dBZ {mergedRadarData.statistics?.min}–{mergedRadarData.statistics?.max}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ padding: '8px 12px', background: '#ff880010', borderRadius: 8, borderLeft: '3px solid #ff8800' }}>
                  <div style={{ fontSize: 9, color: '#ff8800', fontWeight: 700 }}>REFLECTIVITY (MAX)</div>
                  <div style={{ fontSize: 20, fontWeight: 800, color: '#eee' }}>{mergedRadarData.statistics?.max?.toFixed(1)} <span style={{ fontSize: 11, color: '#ff8800' }}>dBZ</span></div>
                </div>
                <div style={{ padding: '10px 14px', background: '#00d4ff08', borderRadius: 10, border: '1px solid #00d4ff20', position: 'relative', overflow: 'hidden' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <div style={{ fontSize: 9, color: '#00d4ff', fontWeight: 700, letterSpacing: 1 }}>{model.toUpperCase()} PREDICTION</div>
                    <div style={{ padding: '2px 6px', background: '#00d4ff20', borderRadius: 4, color: '#00e5ff', fontSize: 8, fontWeight: 800 }}>{model === 'icon' ? (iconMode === 'global' ? iconVar : lamVar) : wrfVar}</div>
                  </div>
                  <div style={{ fontSize: 22, fontWeight: 800, color: '#eee', display: 'flex', alignItems: 'baseline', gap: 4 }}>
                    {(model === 'icon' ? iconLamForRadar : wrfForRadar)?.statistics?.mean?.toFixed(1) || '—'}
                    <span style={{ fontSize: 12, color: '#00d4ff', fontWeight: 400 }}>{model === 'icon' ? (iconMode === 'global' ? ICON_PARAMS.find(p => p.id === iconVar)?.unit : LAM_PARAMS.find(p => p.id === lamVar)?.unit) : WRF_PARAMS.find(p => p.id === wrfVar)?.unit}</span>
                  </div>
                </div>
              </div>
              <button onClick={() => setMergedRadarData(null)} style={{ marginTop: 15, width: '100%', padding: '8px', borderRadius: 6, background: '#ff444415', color: '#ff4444', border: '1px solid #ff444440', cursor: 'pointer', fontSize: 10 }}>EXIT FOCUS MODE</button>
            </div>
          )}
          <DeckGL 
            viewState={viewState} 
            onViewStateChange={({ viewState: vs }: any) => setViewState(vs)} 
            controller={true} 
            layers={layers} 
            onClick={handleMapClick}
            {...({
              glOptions: {
                webgl2: true,
                preserveDrawingBuffer: true,
                antialias: true
              }
            } as any)}
            onWebGLInitialized={(gl) => {
              gl.getExtension('OES_element_index_uint');
            }}
          >
            <Map mapStyle={MAPSTYLE} />
          </DeckGL>

          {/* 📡 Radar emoji markers — pixel-perfect via WebMercatorViewport */}
          {typeof window !== 'undefined' && (model === 'radar' || showRadarOverlay || !!mergedRadarData) && radarStations.length > 0 && (() => {
            const vpW = window.innerWidth - 260;
            const vpH = window.innerHeight - 52;
            try {
              const viewport = new WebMercatorViewport({
                ...viewState, width: vpW, height: vpH,
              });
              const stationsToShow = radarStation
                ? radarStations.filter(s => s.id === radarStation)
                : radarStations;
              return stationsToShow.map(s => {
                const [px, py] = viewport.project([s.lon, s.lat]);
                if (px < -30 || px > vpW + 30 || py < -30 || py > vpH + 30) return null;
                const isActive = s.id === radarStation;
                return (
                  <div key={s.id} onClick={() => { setRadarStation(s.id); loadRadarOverlay(s.id); }} style={{
                    position: 'absolute',
                    left: px - 11, top: py - 11,   // Precise center for 22px emoji
                    cursor: 'pointer', zIndex: 15,
                    userSelect: 'none', pointerEvents: 'all',
                    textAlign: 'center',
                  }}>
                    <div style={{
                      fontSize: isActive ? 22 : 18,
                      lineHeight: 1,
                      transition: 'opacity 0.25s, font-size 0.2s',
                      filter: isActive
                        ? 'drop-shadow(0 0 5px #ff4488) drop-shadow(0 0 10px #ff448860)'
                        : 'drop-shadow(0 0 3px #00d4ff60)',
                    }}>📡</div>
                    <div style={{
                      fontSize: 7, color: isActive ? '#ff4488' : '#00d4ff',
                      fontFamily: 'monospace', marginTop: 1,
                      textShadow: '0 1px 3px #000',
                    }}>{s.id}</div>
                  </div>
                );
              });
            } catch (e) {
              return null;
            }
          })()}

          {/* Wind Particle Overlay Canvas */}
          <canvas
            ref={windCanvasRef}
            width={canvasSize.width}
            height={canvasSize.height}
            style={{
              position: 'absolute', top: 0, left: 0,
              width: '100%', height: '100%',
              pointerEvents: 'none', zIndex: 5,
              mixBlendMode: 'screen', opacity: 0.8
            }}
          />

          {selectedPoint && (
            <div
              style={{
                position: 'absolute',
                zIndex: 10000,
                pointerEvents: 'none',
                ...(() => {
                  try {
                    const viewport = new WebMercatorViewport({
                      ...viewState,
                      width: window.innerWidth - 260,
                      height: window.innerHeight - 52
                    });
                    const [x, y] = viewport.project([selectedPoint.lon, selectedPoint.lat]);
                    return {
                      left: x,
                      top: y,
                      transform: 'translate(-50%, -100%)'
                    };
                  } catch (e) {
                    return {
                      display: 'none'
                    };
                  }
                })()
              }}
            >
              <div
                style={{
                  minWidth: 280,
                  padding: '16px',
                  background: '#050a14',
                  color: '#fff',
                  borderRadius: 14,
                  border: '2px solid #00d4ff',
                  boxShadow: '0 30px 60px rgba(0,0,0,0.9), 0 0 30px rgba(0,212,255,0.4)',
                  pointerEvents: 'auto',
                  position: 'relative'
                }}
              >
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedPoint(null);
                  }}
                  style={{
                    position: 'absolute',
                    top: 10,
                    right: 10,
                    background: 'none',
                    border: 'none',
                    color: '#4a6880',
                    cursor: 'pointer',
                    fontSize: 16
                  }}
                >
                  ×
                </button>
                <div
                  style={{
                    fontSize: 11,
                    fontWeight: 800,
                    color: '#00d4ff',
                    borderBottom: '1px solid #ffffff15',
                    paddingBottom: 8,
                    marginBottom: 12
                  }}
                >
                  🛰 {selectedPoint.lat?.toFixed(4)}°N, {selectedPoint.lon?.toFixed(4)}°E
                </div>
                {pointLoading ? (
                  <div style={{ textAlign: 'center', padding: 20 }}>
                    <div
                      className="loader-mini"
                      style={{
                        width: 16,
                        height: 16,
                        border: '2px solid #00d4ff',
                        borderTopColor: 'transparent',
                        borderRadius: '50%',
                        animation: 'spin 0.8s linear infinite',
                        margin: '0 auto'
                      }}
                    />
                  </div>
                ) : (
                  pointData && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                      {model === 'icon' && iconMode === 'global' && (() => {
                        const mData = pointData.models?.icon_global;
                        if (!mData) {
                          return (
                            <div style={{ fontSize: 10, color: '#ff4488', background: '#ff448810', padding: 8, borderRadius: 6 }}>
                              Outside ICON Global Domain
                            </div>
                          );
                        }
                        const isCustomParam = mData.varName && mData.varName !== 'Value' && mData.varName.toLowerCase() !== 'temperature';
                        const displayLabel = isCustomParam ? `ICON GLOBAL · ${mData.varName.toUpperCase()}` : 'ICON GLOBAL';
                        const displayUnit = mData.unit || '°C';
                        return (
                          <div style={{ background: '#00d4ff10', padding: 10, borderRadius: 8, borderLeft: '3px solid #00d4ff' }}>
                            <div style={{ fontSize: 10, color: '#00d4ff', fontWeight: 700 }}>{displayLabel}</div>
                            <div style={{ fontSize: 22, fontWeight: 800 }}>
                              {mData.temperature || '—'}
                              <span style={{ fontSize: 12, color: '#00d4ff', marginLeft: 2 }}>{displayUnit}</span>
                            </div>
                            {!isCustomParam && mData.pressure && (
                              <div style={{ fontSize: 10, color: '#6a8fa8', marginTop: 4 }}>
                                Pressure: {mData.pressure} hPa
                              </div>
                            )}
                          </div>
                        );
                      })()}

                      {model === 'icon' && iconMode === 'lam' && (() => {
                        const mData = pointData.models?.icon_lam;
                        if (!mData) {
                          return (
                            <div style={{ fontSize: 10, color: '#ff4488', background: '#ff448810', padding: 8, borderRadius: 6 }}>
                              Outside ICON LAM Domain
                            </div>
                          );
                        }
                        const isCustomParam = mData.varName && mData.varName !== 'Value' && mData.varName.toLowerCase() !== 'temperature';
                        const displayLabel = isCustomParam ? `ICON LAM INDIA · ${mData.varName.toUpperCase()}` : 'ICON LAM INDIA';
                        const displayUnit = mData.unit || '°C';
                        return (
                          <div style={{ background: '#00d4ff10', padding: 10, borderRadius: 8, borderLeft: '3px solid #00d4ff' }}>
                            <div style={{ fontSize: 10, color: '#00d4ff', fontWeight: 700 }}>{displayLabel}</div>
                            <div style={{ fontSize: 22, fontWeight: 800 }}>
                              {mData.temperature || '—'}
                              <span style={{ fontSize: 12, color: '#00d4ff', marginLeft: 2 }}>{displayUnit}</span>
                            </div>
                            {!isCustomParam && mData.pressure && (
                              <div style={{ fontSize: 10, color: '#6a8fa8', marginTop: 4 }}>
                                Pressure: {mData.pressure} hPa
                              </div>
                            )}
                          </div>
                        );
                      })()}

                      {model === 'wrf' && (() => {
                        const mData = pointData.models?.wrf;
                        if (!mData) {
                          return (
                            <div style={{ fontSize: 10, color: '#ff4488', background: '#ff448810', padding: 8, borderRadius: 6 }}>
                              Outside WRF Domain
                            </div>
                          );
                        }
                        const isCustomParam = mData.varName && mData.varName !== 'Value' && mData.varName.toLowerCase() !== 'temperature';
                        const displayLabel = isCustomParam ? `WRF REGIONAL · ${mData.varName.toUpperCase()}` : 'WRF REGIONAL';
                        const displayUnit = mData.unit || '°C';
                        return (
                          <div style={{ background: '#ff880010', padding: 10, borderRadius: 8, borderLeft: '3px solid #ff8800' }}>
                            <div style={{ fontSize: 10, color: '#ff8800', fontWeight: 700 }}>{displayLabel}</div>
                            <div style={{ fontSize: 22, fontWeight: 800 }}>
                              {mData.temperature || '—'}
                              <span style={{ fontSize: 12, color: '#ff8800', marginLeft: 2 }}>{displayUnit}</span>
                            </div>
                          </div>
                        );
                      })()}

                      {model === 'ensemble' && (() => {
                        const mData = pointData.models?.ensemble;
                        if (!mData) {
                          return (
                            <div style={{ fontSize: 10, color: '#ff4488', background: '#ff448810', padding: 8, borderRadius: 6 }}>
                              Outside Ensemble Domain
                            </div>
                          );
                        }
                        const isCustomParam = mData.varName && mData.varName !== 'Value' && mData.varName.toLowerCase() !== 'temperature';
                        const displayLabel = isCustomParam ? `ENSEMBLE · ${mData.varName.toUpperCase()}` : 'ENSEMBLE MEAN';
                        const displayUnit = mData.unit || '°C';
                        return (
                          <div style={{ background: '#ffdd0010', padding: 10, borderRadius: 8, borderLeft: '3px solid #ffdd00' }}>
                            <div style={{ fontSize: 10, color: '#ffdd00', fontWeight: 700 }}>{displayLabel}</div>
                            <div style={{ fontSize: 22, fontWeight: 800 }}>
                              {mData.temperature || '—'}
                              <span style={{ fontSize: 12, color: '#ffdd00', marginLeft: 2 }}>{displayUnit}</span>
                            </div>
                          </div>
                        );
                      })()}

                      {/* Display active forecast parameters for other tabs (radar, satellite, verification) */}
                      {model !== 'icon' && model !== 'wrf' && model !== 'ensemble' && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                          {pointData.models?.icon_lam && (() => {
                            const mData = pointData.models.icon_lam;
                            const isCustomParam = mData.varName && mData.varName !== 'Value' && mData.varName.toLowerCase() !== 'temperature';
                            const displayLabel = isCustomParam ? `ICON LAM INDIA · ${mData.varName.toUpperCase()}` : 'ICON LAM INDIA';
                            const displayUnit = mData.unit || '°C';
                            return (
                              <div style={{ background: '#00d4ff10', padding: 10, borderRadius: 8, borderLeft: '3px solid #00d4ff' }}>
                                <div style={{ fontSize: 10, color: '#00d4ff', fontWeight: 700 }}>{displayLabel}</div>
                                <div style={{ fontSize: 20, fontWeight: 800 }}>
                                  {mData.temperature || '—'}
                                  <span style={{ fontSize: 11, color: '#00d4ff', marginLeft: 2 }}>{displayUnit}</span>
                                </div>
                                {!isCustomParam && mData.pressure && (
                                  <div style={{ fontSize: 10, color: '#6a8fa8', marginTop: 4 }}>
                                    Pressure: {mData.pressure} hPa
                                  </div>
                                )}
                              </div>
                            );
                          })()}
                          {pointData.models?.wrf && (() => {
                            const mData = pointData.models.wrf;
                            const isCustomParam = mData.varName && mData.varName !== 'Value' && mData.varName.toLowerCase() !== 'temperature';
                            const displayLabel = isCustomParam ? `WRF REGIONAL · ${mData.varName.toUpperCase()}` : 'WRF REGIONAL';
                            const displayUnit = mData.unit || '°C';
                            return (
                              <div style={{ background: '#ff880010', padding: 10, borderRadius: 8, borderLeft: '3px solid #ff8800' }}>
                                <div style={{ fontSize: 10, color: '#ff8800', fontWeight: 700 }}>{displayLabel}</div>
                                <div style={{ fontSize: 20, fontWeight: 800 }}>
                                  {mData.temperature || '—'}
                                  <span style={{ fontSize: 11, color: '#ff8800', marginLeft: 2 }}>{displayUnit}</span>
                                </div>
                              </div>
                            );
                          })()}
                        </div>
                      )}

                      <div style={{ fontSize: 9, color: '#4a6880', borderTop: '1px solid #ffffff10', paddingTop: 8 }}>
                        Valid: {pointData.models?.[model === 'icon' ? (iconMode === 'global' ? 'icon_global' : 'icon_lam') : model]?.time || 
                                pointData.models?.icon_lam?.time || 
                                pointData.models?.icon_global?.time || 
                                pointData.models?.wrf?.time || '—'}
                      </div>
                    </div>
                  )
                )}
              </div>
            </div>
          )}

          {/* STATISTICS LEGEND */}
          {stats && (
            <div style={{ position: 'absolute', bottom: 60, left: 20, zIndex: 25, display: 'flex', gap: 12, background: '#020812ee', padding: '6px 14px', borderRadius: 8, border: '1px solid #0a2040', backdropFilter: 'blur(8px)' }}>
              {[['MIN', stats.min], ['MAX', stats.max], ['MEAN', stats.mean]].map(([k, v]) => (
                <div key={k} style={{ display: 'flex', flexDirection: 'column' }}>
                  <span style={{ color: '#4a6880', fontSize: 8, fontWeight: 800 }}>{k}</span>
                  <span style={{ color: '#eee', fontSize: 11, fontFamily: 'monospace', fontWeight: 700 }}>{typeof v === 'number' ? v.toFixed(1) : '—'}</span>
                </div>
              ))}
            </div>
          )}

          <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, padding: '8px 16px', background: 'linear-gradient(0deg, #020812ee, transparent)', display: 'flex', alignItems: 'center', gap: 12, zIndex: 20 }}>
            <button onClick={() => setPlaying(!playing)} style={{ width: 32, height: 32, borderRadius: 8, border: '1px solid #00d4ff40', background: playing ? '#00d4ff20' : 'transparent', color: '#00d4ff', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', transition: 'all 0.2s', fontSize: 14 }}>{playing ? '⏸' : '▶'}</button>
            <span style={{ color: '#00d4ff', fontSize: 11, fontFamily: 'monospace' }}>+{model === 'icon' ? (iconMode === 'global' ? forecastHour : lamHour) : (model === 'wrf' ? wrfHour : ensembleHour)}h</span>
            <input type="range" 
              min={0} 
              max={Math.max(0, (model === 'icon' ? (iconMode === 'global' ? availableHours.length - 1 : lamAvailableHours.length - 1) : (model === 'wrf' ? wrfAvailableHours.length - 1 : (model === 'ensemble' ? ensembleAvailableHours.length - 1 : 0))))} 
              value={(() => {
                const hours = model === 'icon' ? (iconMode === 'global' ? availableHours : lamAvailableHours) : (model === 'wrf' ? wrfAvailableHours : ensembleAvailableHours);
                const current = model === 'icon' ? (iconMode === 'global' ? forecastHour : lamHour) : (model === 'wrf' ? wrfHour : ensembleHour);
                return Math.max(0, hours.indexOf(current));
              })()}
              onChange={e => {
                const val = parseInt(e.target.value);
                if (model === 'icon') iconMode === 'global' ? setForecastHour(availableHours[val]) : setLamHour(lamAvailableHours[val]);
                else if (model === 'wrf') setWrfHour(wrfAvailableHours[val]);
                else if (model === 'ensemble') setEnsembleHour(ensembleAvailableHours[val]);
              }}
              style={{ flex: 1, accentColor: '#00d4ff' }}
            />
            <span style={{ color: '#2a4055', fontSize: 10 }}>{getValidTimeIST(model === 'icon' ? (iconMode === 'global' ? forecastHour : lamHour) : (model === 'wrf' ? wrfHour : ensembleHour))}</span>
          </div>
        </div>

        {/* RIGHT PANEL */}
        <div style={{ width: 260, background: 'linear-gradient(180deg, #040d1a, #020812)', borderLeft: '1px solid #0a2040', display: 'flex', flexDirection: 'column' }}>
          <div style={{ padding: '10px 14px', borderBottom: '1px solid #0a2040' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ fontFamily: 'Orbitron, sans-serif', color: '#00d4ff', fontSize: 10, letterSpacing: 2 }}>{MODELS.find(m => m.id === model)?.label?.toUpperCase()}</div>
              <button onClick={() => init()} style={{ background: 'transparent', border: 'none', color: '#00d4ff', fontSize: 12, cursor: 'pointer', padding: 0 }}>↻</button>
            </div>
            <div style={{ display: 'flex', gap: 4, marginTop: 8 }}>
              {['controls', 'info', 'assimilation'].map(t => (
                <button key={t} onClick={() => setRightTab(t)} style={{ flex: 1, padding: '6px 4px', borderRadius: 6, border: '1px solid #0a2040', background: rightTab === t ? '#00d4ff15' : '#060f1e', color: rightTab === t ? '#00d4ff' : '#2a4055', fontSize: 8, cursor: 'pointer' }}>{t.toUpperCase()}</button>
              ))}
            </div>
          </div>
          <div style={{ flex: 1, overflow: 'auto', padding: 10 }}>
            {rightTab === 'controls' && (
              <>
                <div style={{ color: '#2a4055', fontSize: 9, letterSpacing: 2, marginBottom: 6 }}>REGIONS</div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4, marginBottom: 14 }}>
                  {REGIONS.map(r => (
                    <button key={r.id} onClick={() => { setActiveRegion(r); setViewState(v => ({ ...v, longitude: r.lon, latitude: r.lat, zoom: r.zoom })); }} style={{ padding: '6px 4px', borderRadius: 6, border: '1px solid #0a2040', background: activeRegion.id === r.id ? '#00d4ff15' : 'transparent', color: activeRegion.id === r.id ? '#00d4ff' : '#2a4055', fontSize: 9, cursor: 'pointer' }}>{r.label}</button>
                  ))}
                </div>

                <div style={{ color: '#2a4055', fontSize: 9, letterSpacing: 2, marginBottom: 6 }}>PARAMETERS</div>
                {model === 'verification' && verReport ? (
                  <div style={{ marginBottom: 10 }}>
                    <div style={{ color: '#2a4055', fontSize: 9, letterSpacing: 2, marginBottom: 8 }}>PARAMETER</div>
                    {[
                      { id: 'reflectivity', label: 'Reflectivity' },
                      { id: 'wind_speed', label: 'Wind Speed' },
                      { id: 'precipitation', label: 'Precipitation' },
                      { id: 'spectrum_width', label: 'Spectrum Width' },
                      { id: 'differential_reflectivity', label: 'Differential Reflectivity', radarOnly: true },
                      { id: 'cross_correlation', label: 'Cross Correlation', radarOnly: true },
                    ].map(p => (
                      <button key={p.id} onClick={() => setVerActiveParam(p.id)} style={{
                        width: '100%', padding: '6px 10px', borderRadius: 6, border: 'none',
                        cursor: 'pointer', textAlign: 'left', fontSize: 11, marginBottom: 2,
                        background: verActiveParam === p.id ? (p.radarOnly ? '#ff660015' : '#00ff8815') : 'transparent',
                        color: verActiveParam === p.id ? (p.radarOnly ? '#ff8800' : '#00ff88') : '#6a8fa8',
                        borderLeft: verActiveParam === p.id ? `2px solid ${p.radarOnly ? '#ff8800' : '#00ff88'}` : '2px solid transparent',
                        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                      }}>
                        <span>{p.label}</span>
                        {p.radarOnly && (
                          <span style={{
                            fontSize: 8, padding: '1px 5px', borderRadius: 4,
                            background: '#ff880020', color: '#ff8800',
                            border: '1px solid #ff880040', letterSpacing: 0.5,
                          }}>RADAR ONLY</span>
                        )}
                      </button>
                    ))}

                    {/* Dynamic Error Legend */}
                    {(() => {
                      const cfg = VERIFICATION_THRESHOLDS[verActiveParam] || { green: 2.0, orange: 8.0 };
                      const unit = verActiveParam === 'reflectivity' ? 'dBZ' : 
                                   (verActiveParam === 'wind_speed' || verActiveParam === 'spectrum_width' ? 'm/s' : 
                                   (verActiveParam === 'precipitation' ? 'mm' : 
                                   (verActiveParam === 'differential_reflectivity' ? 'dB' : '')));
                      return (
                        <div style={{ marginTop: 10, padding: 10, borderRadius: 8, background: '#0a1628', border: '1px solid #0a2040' }}>
                          <div style={{ fontSize: 8, color: '#6a8fa8', letterSpacing: 1, marginBottom: 8, fontWeight: 700 }}>ERROR THRESHOLDS ({unit})</div>
                          <div style={{ display: 'flex', gap: 12, fontSize: 9 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                              <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#00ff88' }} />
                              <span style={{ color: '#00ff88', fontWeight: 600 }}>&lt; {cfg.green}</span>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                              <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#ffdd00' }} />
                              <span style={{ color: '#ffdd00', fontWeight: 600 }}>&lt; {cfg.orange}</span>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                              <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#ff4444' }} />
                              <span style={{ color: '#ff4444', fontWeight: 600 }}>&ge; {cfg.orange}</span>
                            </div>
                          </div>
                        </div>
                      );
                    })()}

                    <div style={{ color: '#2a4055', fontSize: 9, letterSpacing: 2, marginTop: 12, marginBottom: 8 }}>ICON SCORES</div>
                    {verReport.ICON?.[verActiveParam] && [
                      ['RMSE', verReport.ICON[verActiveParam].rmse, '#00d4ff'],
                      ['Bias', verReport.ICON[verActiveParam].bias, verReport.ICON[verActiveParam].bias > 0 ? '#ff9900' : '#00ff88'],
                      ['Corr', verReport.ICON[verActiveParam].correlation, '#aa44ff'],
                    ].map(([k, v, c]) => (
                      <div key={k as string} style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', borderBottom: '1px solid #0a2040' }}>
                        <span style={{ color: '#2a4055', fontSize: 11 }}>{k as string}</span>
                        <span style={{ color: c as string, fontSize: 11, fontFamily: 'monospace' }}>{v !== null && v !== undefined ? (v as number).toFixed(3) : '—'}</span>
                      </div>
                    ))}

                    {/* Radar Impact Mapping */}
                    <div style={{ background: '#0a204040', padding: 12, borderRadius: 8, border: '1px solid #0a2040', marginBottom: 12, marginTop: 12 }}>
                      <div style={{ color: '#6a8fa8', fontSize: 9, letterSpacing: 2, marginBottom: 12 }}>RADAR IMPACT MAPPING (REQ 19)</div>
                      
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                        <div style={{ fontSize: 11, color: '#eee' }}>Show Assimilation Increment</div>
                        <button onClick={() => setShowIncrement(!showIncrement)} style={{
                          width: 36, height: 18, borderRadius: 10, position: 'relative', cursor: 'pointer',
                          background: showIncrement ? '#00ff88' : '#0a2040', border: 'none', transition: 'all 0.3s'
                        }}>
                          <div style={{
                            width: 14, height: 14, background: '#fff', borderRadius: '50%',
                            position: 'absolute', top: 2, left: showIncrement ? 20 : 2, transition: 'all 0.3s'
                          }} />
                        </button>
                      </div>

                      {showIncrement && incrementData && (
                        <div style={{ borderTop: '1px solid #0a2040', paddingTop: 10 }}>
                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                            <div>
                              <div style={{ fontSize: 8, color: '#6a8fa8' }}>Max Correction</div>
                              <div style={{ fontSize: 13, color: '#00ff88', fontWeight: 700 }}>±{incrementData.statistics?.max_change?.toFixed(2) || '0.00'}</div>
                            </div>
                            <div>
                              <div style={{ fontSize: 8, color: '#6a8fa8' }}>Mean Bias</div>
                              <div style={{ fontSize: 13, color: '#00d4ff', fontWeight: 700 }}>{incrementData.statistics?.mean_bias?.toFixed(3) || '0.000'}</div>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    <div style={{ color: '#2a4055', fontSize: 9, letterSpacing: 2, marginTop: 12, marginBottom: 8 }}>RMSE CHART</div>
                    <div ref={plotRef} style={{ width: '100%', height: 160, borderRadius: 6, overflow: 'hidden', background: '#060f1e' }} />
                  </div>
                ) : model === 'radar' ? (
                  <>
                    <div style={{ color: '#2a4055', fontSize: 9, letterSpacing: 2, marginBottom: 6 }}>FOCAL REGION</div>
                    <div style={{ display: 'flex', gap: 4, marginBottom: 14 }}>
                      {REGIONS.map(r => (
                        <button key={r.id} onClick={() => { setActiveRegion(r); setViewState(v => ({ ...v, longitude: r.lon, latitude: r.lat, zoom: r.zoom })); }} style={{ flex: 1, padding: '8px 4px', borderRadius: 6, border: '1px solid #0a2040', background: activeRegion.id === r.id ? '#00d4ff15' : '#060f1e', color: activeRegion.id === r.id ? '#00d4ff' : '#2a4055', fontSize: 8, cursor: 'pointer' }}>{r.label.toUpperCase()}</button>
                      ))}
                    </div>

                    <div style={{ color: '#2a4055', fontSize: 9, letterSpacing: 2, marginBottom: 6 }}>RADAR STATIONS</div>
                    <div style={{ maxHeight: 150, overflowY: 'auto', marginBottom: 14 }}>
                      {radarStations.map(s => (
                        <button key={s.id} onClick={() => { if (!loading) { setRadarStation(s.id); loadRadarOverlay(s.id); } }} style={{ width: '100%', padding: '8px 10px', borderRadius: 6, border: 'none', textAlign: 'left', fontSize: 11, marginBottom: 2, background: radarStation === s.id ? '#ff448815' : 'transparent', color: radarStation === s.id ? '#ff4488' : '#6a8fa8', borderLeft: radarStation === s.id ? '2px solid #ff4488' : '2px solid transparent' }}>📡 {s.name}</button>
                      ))}
                    </div>

                    {radarOverlay?.station === radarStation && (
                      <div style={{ marginBottom: 14 }}>
                        <div style={{ color: '#2a4055', fontSize: 9, letterSpacing: 2, marginBottom: 6 }}>RADAR INFO</div>
                        <div style={{ background: '#0a204040', padding: 10, borderRadius: 8, border: '1px solid #0a2040', marginBottom: 12 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                            <span style={{ fontSize: 9, color: '#6a8fa8' }}>Coverage</span>
                            <span style={{ fontSize: 9, color: '#ff4488', fontWeight: 700 }}>
                              {(Number.isFinite(radarOverlay?.max_range_km) ? radarOverlay.max_range_km : getRadarCoverageKm(radarOverlay)).toFixed(0)} km
                            </span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                            <span style={{ fontSize: 9, color: '#6a8fa8' }}>Variable</span>
                            <span style={{ fontSize: 9, color: '#eee' }}>
                              {radarOverlay.variable || 'reflectivity'}{radarOverlay.variable_units ? ` (${radarOverlay.variable_units})` : ' (dBZ)'}
                            </span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                            <span style={{ fontSize: 9, color: '#6a8fa8' }}>File</span>
                            <span style={{ fontSize: 9, color: '#00d4ff', fontFamily: 'monospace', textAlign: 'right', wordBreak: 'break-all' }}>
                              {radarOverlay.file || '—'}
                            </span>
                          </div>
                          {radarOverlay.file_mtime && (
                            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                              <span style={{ fontSize: 9, color: '#6a8fa8' }}>Updated</span>
                              <span style={{ fontSize: 9, color: '#00ff88' }}>{radarOverlay.file_mtime}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {radarProducts?.qpe?.statistics && (
                      <div style={{ marginBottom: 14 }}>
                        <div style={{ color: '#2a4055', fontSize: 9, letterSpacing: 2, marginBottom: 6 }}>PRODUCTS</div>
                        {[
                          ['🌧 QPE Max', (radarProducts.qpe.statistics.max_rain_rate || 0).toFixed(1) + ' mm/hr', '#00d4ff'],
                          ['🌧 QPE Mean', (radarProducts.qpe.statistics.mean_rain_rate || 0).toFixed(2) + ' mm/hr', '#0088ff'],
                          ['📍 Rainy px', radarProducts.qpe.statistics.rainy_pixels || 0, '#6a8fa8'],
                          ['☁ VIL Max', (radarProducts.vil?.statistics?.max_vil || 0).toFixed(2) + ' kg/m²', '#ff9900'],
                          ['🧊 Hail px', radarProducts.hail?.statistics?.hail_likely_pixels || 0, '#ff4488'],
                        ].map(([k, v, c]) => (
                          <div key={k} style={{ display: 'flex', justifyContent: 'space-between', padding: '5px 0', borderBottom: '1px solid #ffffff05' }}>
                            <span style={{ color: '#2a4055', fontSize: 10 }}>{k}</span>
                            <span style={{ color: c, fontSize: 10, fontWeight: 700 }}>{v}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    {model === 'ensemble' && (
                      <div style={{ display: 'flex', gap: 4, marginBottom: 10, background: '#060f1e', padding: 4, borderRadius: 8 }}>
                        {['ensemble_mean', 'ensemble_spread'].map(m => (
                          <button key={m} onClick={() => setEnsembleMode(m)} style={{ flex: 1, padding: '4px 0', borderRadius: 6, border: 'none', fontSize: 9, fontWeight: 800, textTransform: 'uppercase', background: ensembleMode === m ? '#ffdd0020' : 'transparent', color: ensembleMode === m ? '#ffdd00' : '#4a6880', transition: 'all 0.2s', cursor: 'pointer' }}>{m.replace('ensemble_', '')}</button>
                        ))}
                      </div>
                    )}
                    {(model === 'icon' ? (iconMode === 'global' ? ICON_PARAMS : LAM_PARAMS) : (model === 'wrf' ? WRF_PARAMS : (model === 'ensemble' ? ENSEMBLE_PARAMS : []))).map(p => (
                      <button key={p.id} onClick={() => { if (model === 'icon') { setIconVar(p.id); setLamVar(p.id); } else if (model === 'wrf') setWrfVar(p.id); else if (model === 'ensemble') setEnsembleVar(p.id); }} style={{ width: '100%', padding: '8px 10px', borderRadius: 6, border: 'none', textAlign: 'left', fontSize: 11, marginBottom: 2, background: (model === 'icon' ? (iconMode === 'global' ? iconVar : lamVar) : (model === 'wrf' ? wrfVar : ensembleVar)) === p.id ? `${p.color}15` : 'transparent', color: (model === 'icon' ? (iconMode === 'global' ? iconVar : lamVar) : (model === 'wrf' ? wrfVar : ensembleVar)) === p.id ? p.color : '#6a8fa8', borderLeft: (model === 'icon' ? (iconMode === 'global' ? iconVar : lamVar) : (model === 'wrf' ? wrfVar : ensembleVar)) === p.id ? `2px solid ${p.color}` : '2px solid transparent' }}>{p.icon} {p.label} <span style={{ float: 'right', fontSize: 9 }}>{p.unit}</span></button>
                    ))}
                  </>
                )}

                {model === 'ensemble' && ensembleMembers.length > 0 && (
                  <div style={{ marginTop: 14 }}>
                    <div style={{ color: '#2a4055', fontSize: 9, letterSpacing: 2, marginBottom: 6 }}>MEMBERS</div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4 }}>
                      {ensembleMembers.map(m => (
                        <button key={m} onClick={() => setEnsembleMode(m)} style={{ padding: '4px', borderRadius: 4, border: '1px solid #ffdd0040', background: ensembleMode === m ? '#ffdd0015' : 'transparent', color: ensembleMode === m ? '#ffdd00' : '#6a8fa8', fontSize: 9, cursor: 'pointer' }}>{m.replace('mem', '')}</button>
                      ))}
                    </div>
                  </div>
                )}

                {model === 'satellite' && (
                  <div style={{ marginTop: 14 }}>
                    <div style={{ color: '#2a4055', fontSize: 9, letterSpacing: 2, marginBottom: 6 }}>PRODUCTS</div>
                    {satList.map(p => (
                      <button key={p.id} onClick={() => setSatProduct(p.id)} style={{ width: '100%', padding: '8px 10px', borderRadius: 6, border: 'none', textAlign: 'left', fontSize: 11, marginBottom: 2, background: satProduct === p.id ? '#aa44ff15' : 'transparent', color: satProduct === p.id ? '#aa44ff' : '#6a8fa8', borderLeft: satProduct === p.id ? '2px solid #aa44ff' : '2px solid transparent' }}>🛰 {p.name} <span style={{ float: 'right', fontSize: 9 }}>{p.unit}</span></button>
                    ))}
                  </div>
                )}
                {model !== 'verification' && (
                  <div style={{ marginTop: 20 }}>
                    <div style={{ color: '#2a4055', fontSize: 9, letterSpacing: 2, marginBottom: 8 }}>DATA VIEW</div>
                    <div ref={plotRef} style={{ width: '100%', height: 180, borderRadius: 8, overflow: 'hidden', background: '#020d1f', border: '1px solid #0a2040' }} />
                  </div>
                )}
              </>
            )}
            {rightTab === 'info' && (() => {
              const getCurrentUnit = () => {
                if (model === 'icon') {
                  return iconMode === 'global'
                    ? (ICON_PARAMS.find(p => p.id === iconVar)?.unit || '°C')
                    : (LAM_PARAMS.find(p => p.id === lamVar)?.unit || '°C');
                }
                if (model === 'wrf') {
                  return WRF_PARAMS.find(p => p.id === wrfVar)?.unit || '°C';
                }
                if (model === 'ensemble') {
                  return ENSEMBLE_PARAMS.find(p => p.id === ensembleVar)?.unit || '°C';
                }
                if (model === 'radar') {
                  return 'dBZ';
                }
                if (model === 'satellite') {
                  return satList.find(p => p.id === satProduct)?.unit || 'mm/h';
                }
                return '°C';
              };

              const getCurrentParamName = () => {
                if (model === 'icon') {
                  return iconMode === 'global'
                    ? (ICON_PARAMS.find(p => p.id === iconVar)?.label || 'Temperature')
                    : (LAM_PARAMS.find(p => p.id === lamVar)?.label || 'Temperature');
                }
                if (model === 'wrf') {
                  return WRF_PARAMS.find(p => p.id === wrfVar)?.label || 'Temperature';
                }
                if (model === 'ensemble') {
                  return ENSEMBLE_PARAMS.find(p => p.id === ensembleVar)?.label || 'Temperature';
                }
                if (model === 'radar') {
                  return 'Radar Reflectivity';
                }
                if (model === 'satellite') {
                  return satList.find(p => p.id === satProduct)?.name || 'Satellite Product';
                }
                return 'Temperature';
              };

              const activeModelKey = model === 'icon' ? (iconMode === 'global' ? 'icon_global' : 'icon_lam') : (model === 'wrf' ? 'wrf' : (model === 'ensemble' ? 'ensemble' : ''));
              
              const displayVal = selectedPoint 
                ? (pointData?.models?.[activeModelKey]?.temperature || pointData?.models?.icon_lam?.temperature || pointData?.models?.wrf?.temperature)
                : stats?.mean;

              const displayUnit = (selectedPoint && pointData?.models?.[activeModelKey]?.unit) || getCurrentUnit();
              const displayLabel = (selectedPoint && pointData?.models?.[activeModelKey]?.varName) || getCurrentParamName();

              return (
                <div style={{ color: '#6a8fa8', fontSize: 11 }}>
                  <div style={{ background: '#0a1628', padding: 12, borderRadius: 8, border: '1px solid #1a2a40', marginBottom: 16 }}>
                    <div style={{ color: '#00d4ff', fontSize: 10, fontWeight: 700, marginBottom: 8 }}>
                      {selectedPoint ? 'POINT INSPECTION' : 'CURRENT VIEW'} · {displayLabel.toUpperCase()}
                    </div>
                    <div style={{ fontSize: 24, color: '#fff', fontWeight: 800 }}>
                      {formatPointOrMeanValue(displayVal)}
                      <span style={{ fontSize: 14, color: '#00d4ff', marginLeft: 4 }}>{displayUnit}</span>
                    </div>
                    <div style={{ fontSize: 10, marginTop: 4 }}>
                      Valid: {getValidTimeIST(model === 'icon' ? (iconMode === 'global' ? forecastHour : lamHour) : (model === 'wrf' ? wrfHour : ensembleHour))}
                    </div>
                  </div>
                  <button onClick={loadFileInfo} style={{ width: '100%', padding: '8px', borderRadius: 6, background: '#060f1e', color: '#00d4ff', border: '1px solid #0a2040', cursor: 'pointer', fontSize: 10 }}>↻ REFRESH FILE INFO</button>
                  {fileInfo && <div style={{ marginTop: 12, fontSize: 10, fontFamily: 'monospace', wordBreak: 'break-all', color: '#6a8fa8' }}>{fileInfo.file?.name}</div>}
                </div>
              );
            })()}
            {rightTab === 'assimilation' && (
              <div>
                <div style={{ background: '#0a204040', padding: 10, borderRadius: 8, border: '1px solid #0a2040', marginBottom: 10 }}>
                  <div style={{ fontSize: 9, color: '#6a8fa8', marginBottom: 4 }}>ASSIMILATION STATUS</div>
                  <div style={{ color: assimStatus?.wrfda?.running ? '#00ff88' : '#ff4488', fontSize: 11, fontWeight: 700 }}>{assimStatus?.wrfda?.running ? '● ACTIVE' : '○ IDLE'}</div>
                </div>
                <div style={{ marginBottom: 16 }}>
                  <div style={{ color: '#6a8fa8', fontSize: 9, marginBottom: 8 }}>METHOD</div>
                  {['3dvar', '4dvar', 'hybrid'].map(m => (
                    <button key={m} onClick={() => setAssimilationMethod(m)} style={{ width: '100%', padding: '8px', borderRadius: 6, border: '1px solid', borderColor: assimilationMethod === m ? '#00d4ff' : '#0a2040', background: assimilationMethod === m ? '#00d4ff15' : '#020d1f', color: assimilationMethod === m ? '#00d4ff' : '#6a8fa8', textAlign: 'left', marginBottom: 4, cursor: 'pointer', fontSize: 10 }}>{m.toUpperCase()}</button>
                  ))}
                </div>
                <button onClick={handleStartAssimilation} disabled={assimStatus?.wrfda?.running} style={{ width: '100%', padding: '12px', borderRadius: 6, border: 'none', background: 'linear-gradient(90deg, #00d4ff, #0088ff)', color: 'white', fontWeight: 700, cursor: 'pointer', opacity: assimStatus?.wrfda?.running ? 0.6 : 1 }}>{assimStatus?.wrfda?.running ? 'RUNNING...' : 'START FORECAST CYCLE'}</button>
                <button onClick={handleScanRadar} style={{ width: '100%', padding: '8px', borderRadius: 6, border: '1px solid #00d4ff40', background: 'transparent', color: '#00d4ff', fontSize: 9, cursor: 'pointer', marginTop: 12 }}>🔄 SCAN RADAR DATA</button>
                {radarStats && <div style={{ marginTop: 12, fontSize: 9, color: '#6a8fa8' }}>Files: {radarStats.total_raw} raw / {radarStats.total_processed} processed</div>}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
