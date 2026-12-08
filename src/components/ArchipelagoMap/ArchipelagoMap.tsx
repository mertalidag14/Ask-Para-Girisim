import { lazy, Suspense, useCallback, useEffect, useRef, useState, type PointerEvent, type WheelEvent } from 'react';
import {
  Box,
  MapPin,
  Compass,
  Shield,
  TrendingUp,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Maximize2,
  Minimize2,
  Move,
  X,
} from 'lucide-react';
import { MAP_LOCATIONS, type MapLocation, type ScenarioStage } from '../../data/gameData';
import './ArchipelagoMap.css';
import './Map3D/IslandMap3D.css';

const IslandMap3D = lazy(() => import('./Map3D/IslandMap3D'));

type ViewMode = '3d' | '2d';

interface ArchipelagoMapProps {
  activeStage: ScenarioStage;
}

type CountryFilter = 'Tümü' | 'Lonerise' | 'İnovanya' | 'Tarafsız Bölge';

const MIN_SCALE = 1;
const MAX_SCALE = 3;
const ZOOM_STEP = 0.35;

export function ArchipelagoMap({ activeStage }: ArchipelagoMapProps) {
  const [selectedId, setSelectedId] = useState<string>(MAP_LOCATIONS[0].id);
  const [filter, setFilter] = useState<CountryFilter>('Tümü');
  const [scale, setScale] = useState<number>(1);
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [viewMode, setViewMode] = useState<ViewMode>('3d');
  const [focusRequest, setFocusRequest] = useState<{ id: string; n: number } | null>(null);
  const [cursorCoords, setCursorCoords] = useState<{ lat: string; lon: string }>({
    lat: '40.98°K',
    lon: '29.03°D',
  });

  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragStartRef = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);

  const visibleLocations =
    filter === 'Tümü' ? MAP_LOCATIONS : MAP_LOCATIONS.filter((loc) => loc.country === filter);

  const selected: MapLocation =
    MAP_LOCATIONS.find((loc) => loc.id === selectedId) ?? MAP_LOCATIONS[0];

  const tensionRatio = activeStage.tensionLevel / 100;
  const activeMultiplier =
    selected.peaceMultiplier * (1 - tensionRatio) + selected.warMultiplier * tensionRatio;
  const currentValuation = Math.round(selected.baseValue * activeMultiplier);
  const deltaPct = ((currentValuation - selected.baseValue) / selected.baseValue) * 100;

  const clampOffset = useCallback((x: number, y: number, nextScale: number) => {
    const el = stageRef.current;
    if (!el || nextScale <= 1) return { x: 0, y: 0 };
    const maxX = ((nextScale - 1) * el.clientWidth) / 2;
    const maxY = ((nextScale - 1) * el.clientHeight) / 2;
    return {
      x: Math.max(-maxX, Math.min(maxX, x)),
      y: Math.max(-maxY, Math.min(maxY, y)),
    };
  }, []);

  const applyZoom = useCallback(
    (delta: number) => {
      setScale((prev) => {
        const next = Math.max(MIN_SCALE, Math.min(MAX_SCALE, Number((prev + delta).toFixed(2))));
        setOffset((curr) => clampOffset(curr.x, curr.y, next));
        return next;
      });
    },
    [clampOffset]
  );

  const resetView = useCallback(() => {
    setScale(1);
    setOffset({ x: 0, y: 0 });
  }, []);

  const focusLocation = useCallback(
    (loc: MapLocation, targetScale?: number) => {
      setSelectedId(loc.id);
      if (viewMode === '3d') {
        setFocusRequest((prev) => ({ id: loc.id, n: (prev?.n ?? 0) + 1 }));
        return;
      }
      const el = stageRef.current;
      const nextScale = targetScale ?? Math.max(scale, 1.75);
      setScale(nextScale);
      if (!el) return;
      // Translate so the clicked location moves near the center
      const dx = (0.5 - loc.x / 100) * el.clientWidth * nextScale;
      const dy = (0.5 - loc.y / 100) * el.clientHeight * nextScale;
      setOffset(clampOffset(dx, dy, nextScale));
    },
    [clampOffset, scale, viewMode]
  );

  const switchTo2D = useCallback(() => setViewMode('2d'), []);
  const toggleFullscreen = useCallback(() => setIsFullscreen((prev) => !prev), []);

  // Escape key & scroll lock for Fullscreen Strategic Mode
  useEffect(() => {
    if (!isFullscreen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsFullscreen(false);
      if (viewMode !== '2d') return;
      if (e.key === '+' || e.key === '=') applyZoom(ZOOM_STEP);
      if (e.key === '-') applyZoom(-ZOOM_STEP);
      if (e.key === '0') resetView();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isFullscreen, applyZoom, resetView, viewMode]);

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    if (scale <= 1) return;
    setIsDragging(true);
    dragStartRef.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const el = stageRef.current;
    if (el) {
      const rect = el.getBoundingClientRect();
      const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
      setCursorCoords({
        lat: `${(41.2 - ny * 0.45).toFixed(2)}°K`,
        lon: `${(28.8 + nx * 0.55).toFixed(2)}°D`,
      });
    }

    if (!isDragging || !dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    setOffset(clampOffset(dragStartRef.current.ox + dx, dragStartRef.current.oy + dy, scale));
  };

  const handlePointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    setIsDragging(false);
    dragStartRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleWheel = (e: WheelEvent<HTMLDivElement>) => {
    // Direct wheel zoom in fullscreen; require Ctrl+Wheel in normal scroll flow
    if (!isFullscreen && !e.ctrlKey) return;
    e.preventDefault();
    applyZoom(e.deltaY < 0 ? 0.25 : -0.25);
  };

  const handleDoubleClick = () => {
    if (scale < 2) {
      applyZoom(0.75);
    } else {
      resetView();
    }
  };

  const renderControls = () => (
    <div className="map-toolbar" role="toolbar" aria-label="Harita yakınlaştırma ve görünüm kontrolleri">
      <button
        type="button"
        className="map-tool-btn"
        onClick={() => applyZoom(ZOOM_STEP)}
        disabled={scale >= MAX_SCALE}
        aria-label="Haritayı yakınlaştır"
        title="Yakınlaştır (+)"
      >
        <ZoomIn size={16} aria-hidden="true" />
      </button>
      <span className="map-zoom-readout" aria-live="polite">
        {Math.round(scale * 100)}%
      </span>
      <button
        type="button"
        className="map-tool-btn"
        onClick={() => applyZoom(-ZOOM_STEP)}
        disabled={scale <= MIN_SCALE}
        aria-label="Haritayı uzaklaştır"
        title="Uzaklaştır (-)"
      >
        <ZoomOut size={16} aria-hidden="true" />
      </button>
      <button
        type="button"
        className="map-tool-btn"
        onClick={resetView}
        disabled={scale === 1 && offset.x === 0 && offset.y === 0}
        aria-label="Harita görünümünü sıfırla"
        title="Görünümü Sıfırla (0)"
      >
        <RotateCcw size={15} aria-hidden="true" />
      </button>
      <span className="map-toolbar__sep" aria-hidden="true" />
      <button
        type="button"
        className="map-tool-btn map-tool-btn--mode"
        onClick={() => setViewMode('3d')}
        title="3D Haritaya Geç"
      >
        <Box size={15} aria-hidden="true" />
        <span>3D</span>
      </button>
      <button
        type="button"
        className={`map-tool-btn map-tool-btn--fs ${isFullscreen ? 'is-active' : ''}`}
        onClick={() => setIsFullscreen((prev) => !prev)}
        aria-label={isFullscreen ? 'Tam ekrandan çık' : 'Tam ekran stratejik harita'}
        title={isFullscreen ? 'Tam Ekrandan Çık (ESC)' : 'Tam Ekran Stratejik Mod'}
      >
        {isFullscreen ? <Minimize2 size={16} aria-hidden="true" /> : <Maximize2 size={16} aria-hidden="true" />}
        <span>{isFullscreen ? 'Çıkış' : 'Tam Ekran'}</span>
      </button>
    </div>
  );

  const renderMapStage = () =>
    viewMode === '3d' ? (
      <Suspense
        fallback={
          <div className={`map-stage is-3d ${isFullscreen ? 'is-fullscreen' : ''}`}>
            <div className="map3d-loading">
              <span className="map3d-loading__spinner" aria-hidden="true" />
              <span>3D motor yükleniyor…</span>
            </div>
          </div>
        }
      >
        <IslandMap3D
          locations={visibleLocations}
          allLocations={MAP_LOCATIONS}
          selectedId={selected.id}
          onSelect={setSelectedId}
          focusRequest={focusRequest}
          tension={activeStage.tensionLevel}
          isFullscreen={isFullscreen}
          onToggleFullscreen={toggleFullscreen}
          onSwitch2D={switchTo2D}
        />
      </Suspense>
    ) : (
    <div
      ref={stageRef}
      className={`map-stage ${scale > 1 ? 'is-zoomed' : ''} ${isDragging ? 'is-dragging' : ''} ${
        isFullscreen ? 'is-fullscreen' : ''
      }`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onWheel={handleWheel}
      onDoubleClick={handleDoubleClick}
      role="application"
      aria-label="Yakınlaştırılabilir APG stratejik ada haritası"
    >
      <div
        className="map-canvas"
        style={{
          transform: `translate3d(${offset.x}px, ${offset.y}px, 0) scale(${scale})`,
        }}
      >
        <img
          src="/assets/map.jpg"
          alt="Aşk, Para, Girişim — Lonerise ve İnovanya ada ve şehir stratejik haritası"
          className="map-stage__img"
          draggable={false}
        />

        {visibleLocations.map((loc) => {
          const isSelected = loc.id === selected.id;
          const isInovanya = loc.country === 'İnovanya';
          return (
            <button
              key={loc.id}
              type="button"
              className={`map-pin ${isSelected ? 'is-selected' : ''} ${isInovanya ? 'is-crimson' : ''}`}
              style={{
                left: `${loc.x}%`,
                top: `${loc.y}%`,
                transform: `translate(-50%, -50%) scale(${1 / Math.sqrt(scale)})`,
              }}
              onClick={() => setSelectedId(loc.id)}
              onDoubleClick={(e) => {
                e.stopPropagation();
                focusLocation(loc, 2.1);
              }}
              aria-label={`${loc.name} — ${loc.country}`}
              aria-pressed={isSelected}
            >
              <span className="map-pin__pulse" aria-hidden="true" />
              <span className="map-pin__core">
                <MapPin size={14} aria-hidden="true" />
              </span>
              <span className="map-pin__label">{loc.name}</span>
            </button>
          );
        })}
      </div>

      <div className="map-stage__vignette" aria-hidden="true" />
      <div className="map-stage__hud-top">{renderControls()}</div>

      <div className="map-stage__hud-bottom">
        <div className="map-stage__legend">
          <span>
            <i className="legend-dot is-gold" /> Lonerise / Tarafsız
          </span>
          <span>
            <i className="legend-dot is-crimson" /> İnovanya
          </span>
        </div>

        <div className="map-stage__telemetry">
          <span className="map-hint">
            <Move size={12} aria-hidden="true" />
            {scale > 1
              ? 'Sürükleyerek gezin'
              : isFullscreen
              ? 'Fare tekerleği ile yakınlaştır'
              : 'Çift tıkla veya + ile yakınlaştır'}
          </span>
          <span className="map-coords" aria-hidden="true">
            {cursorCoords.lat} · {cursorCoords.lon}
          </span>
        </div>
      </div>
    </div>
  );

  const renderDossier = () => (
    <aside className={`map-dossier ${isFullscreen ? 'is-fullscreen' : ''}`} aria-live="polite">
      <div className="map-dossier__head">
        <span className="map-dossier__country">{selected.country}</span>
        <span className="map-dossier__cat">{selected.category}</span>
      </div>

      <h3 className="map-dossier__title">{selected.name}</h3>
      <p className="map-dossier__desc">{selected.description}</p>

      <div className="map-dossier__valuation">
        <div className="valuation-box">
          <span>Baz Değer</span>
          <strong>{selected.baseValue}M APG</strong>
        </div>
        <div className="valuation-box is-live">
          <span>{activeStage.phaseLabel} Değeri</span>
          <strong>
            {currentValuation}M APG
            <em className={deltaPct >= 0 ? 'is-up' : 'is-down'}>
              {deltaPct >= 0 ? '+' : ''}
              {deltaPct.toFixed(0)}%
            </em>
          </strong>
        </div>
      </div>

      <div className="map-dossier__bonus">
        <div className="bonus-title">
          <Shield size={15} aria-hidden="true" />
          <span>Stratejik Lokasyon Bonusu</span>
        </div>
        <p>{selected.strategicBonus}</p>
      </div>

      <div className="map-dossier__multipliers">
        <div className="mult-item">
          <Compass size={14} aria-hidden="true" />
          <span>
            Barış Çarpanı: <strong>{selected.peaceMultiplier.toFixed(2)}x</strong>
          </span>
        </div>
        <div className="mult-item">
          <TrendingUp size={14} aria-hidden="true" />
          <span>
            Savaş Çarpanı: <strong>{selected.warMultiplier.toFixed(2)}x</strong>
          </span>
        </div>
      </div>

      <div className="map-dossier__quicklist">
        {MAP_LOCATIONS.map((loc) => (
          <button
            key={loc.id}
            type="button"
            className={`quick-loc ${loc.id === selected.id ? 'is-active' : ''}`}
            onClick={() => focusLocation(loc)}
          >
            {loc.name}
          </button>
        ))}
      </div>
    </aside>
  );

  return (
    <section id="harita" className="section map-section">
      <div className="container">
        <div className="map-section__top">
          <div>
            <span className="section-eyebrow">Emlak Masası &amp; Stratejik Lokasyonlar</span>
            <h2 className="section-title">
              Ada ve Şehir <span className="gold-text">Haritası</span>
            </h2>
            <p className="section-subtitle">
              Adalar artık 3D! Gemiler, sandallar, uçaklar ve köprülerden geçen arabalar canlı
              trafikte; haritayı sürükleyerek döndürün, tam ekran komuta moduna geçin ve gerilim
              yükseldikçe değişen deniz, kara ve hava trafiğini izleyin.
            </p>
          </div>

          <div className="map-filters" role="group" aria-label="Bölge filtresi">
            {(['Tümü', 'Lonerise', 'İnovanya', 'Tarafsız Bölge'] as CountryFilter[]).map((item) => (
              <button
                key={item}
                type="button"
                className={`map-filter-btn ${filter === item ? 'is-active' : ''}`}
                onClick={() => setFilter(item)}
              >
                {item}
              </button>
            ))}
          </div>
        </div>

        {!isFullscreen && (
          <div className="map-layout">
            {renderMapStage()}
            {renderDossier()}
          </div>
        )}
      </div>

      {/* Fullscreen Strategic Command Overlay */}
      {isFullscreen && (
        <div
          className="map-fs-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Tam ekran stratejik ada haritası"
        >
          <div className="map-fs-header">
            <div className="map-fs-header__left">
              <span className="map-fs-badge">{activeStage.phaseLabel}</span>
              <strong>APG Stratejik Ada Komuta Haritası</strong>
              <span className="map-fs-sep">·</span>
              <span className="map-fs-tension">Gerilim: {activeStage.tensionLevel}%</span>
            </div>

            <div className="map-fs-header__right">
              <div className="map-filters" role="group" aria-label="Tam ekran bölge filtresi">
                {(['Tümü', 'Lonerise', 'İnovanya', 'Tarafsız Bölge'] as CountryFilter[]).map((item) => (
                  <button
                    key={item}
                    type="button"
                    className={`map-filter-btn ${filter === item ? 'is-active' : ''}`}
                    onClick={() => setFilter(item)}
                  >
                    {item}
                  </button>
                ))}
              </div>
              <button
                type="button"
                className="map-fs-close"
                onClick={() => setIsFullscreen(false)}
                aria-label="Tam ekran modunu kapat"
              >
                <X size={18} />
                <span>ESC</span>
              </button>
            </div>
          </div>

          <div className="map-fs-body">
            {renderMapStage()}
            {renderDossier()}
          </div>
        </div>
      )}
    </section>
  );
}
