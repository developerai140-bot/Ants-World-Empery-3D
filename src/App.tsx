import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Flag,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AntWorldEngine } from './game/engine';
import { canAfford } from './game/rules';
import {
  BUILDING_BLUEPRINTS,
  BUILDING_ORDER,
  SOLDIER_COST,
  WEATHER_ORDER,
  WEATHER_PRESETS,
  WORKER_COST,
  type HudSnapshot,
} from './game/types';
import { AntGlyph, BuildingGlyph, ResourceIcon, TitleCrestSvg, WeatherGlyph } from './components/GameIcons';
import { Minimap } from './components/Minimap';

type DockTab = 'build' | 'colony' | 'weather';

function formatCost(cost: Partial<Record<'food' | 'leaf' | 'resin' | 'clay' | 'water', number>>): string {
  const labels: Record<string, string> = {
    food: 'Еда',
    leaf: 'Лист',
    resin: 'Смола',
    clay: 'Глина',
    water: 'Вода',
  };
  return Object.entries(cost)
    .filter(([, v]) => (v ?? 0) > 0)
    .map(([k, v]) => `${labels[k]} ${v}`)
    .join(' · ');
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export default function App(): React.ReactElement {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<AntWorldEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [dockOpen, setDockOpen] = useState(true);
  const [dockTab, setDockTab] = useState<DockTab>('build');

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    const params = new URLSearchParams(window.location.search);
    const autostart = params.get('autostart') === '1';

    const engine = new AntWorldEngine(mount, (snapshot) => {
      setHud(snapshot);
    }, autostart);
    engineRef.current = engine;

    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyH') {
        setDockOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);

    return () => {
      window.removeEventListener('keydown', onKey);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const isTitle = !hud || hud.phase === 'title';
  const isPlaying = hud?.phase === 'playing';
  const isPaused = hud?.phase === 'paused';
  const isVictory = hud?.phase === 'victory';
  const isDefeat = hud?.phase === 'defeat';

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#14110e]">
      {/* Isolated Full-Viewport WebGL Mount */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* TITLE SCREEN OVERLAY */}
      {isTitle && (
        <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-6 sm:p-10">
          {/* Calm scrim gradient for title legibility */}
          <div
            className="pointer-events-none fixed inset-0 -z-10"
            style={{
              background:
                'radial-gradient(circle at 24% 30%, rgba(16,12,8,0.62) 0%, rgba(16,12,8,0.22) 45%, rgba(16,12,8,0.08) 100%)',
            }}
          />

          <div className="flex flex-col items-start max-w-md pt-4 sm:pt-8">
            <TitleCrestSvg />
            <div className="pointer-events-auto mt-6 ml-3 sm:ml-6 flex items-center gap-3">
              <button
                type="button"
                data-start="true"
                onClick={() => engineRef.current?.startGame()}
                className="inline-flex items-center gap-2.5 px-7 py-3 rounded-lg bg-[#d99136] hover:bg-[#e8a449] active:scale-95 text-[#1a1109] font-semibold text-base tracking-wide shadow-[0_8px_24px_rgba(0,0,0,0.45)] transition-all cursor-pointer whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-current" />
                Начать игру
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.toggleMute()}
                aria-label={hud?.muted ? 'Включить звук' : 'Выключить звук'}
                className="hud-button w-11 h-11 rounded-lg flex items-center justify-center text-[#f4ece0] cursor-pointer"
              >
                {hud?.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="w-full text-center text-xs sm:text-sm text-[#f4ece0]/85 hud-text-shadow tracking-wide">
            WASD Движение · Shift Бег · Space Сбор и атака · Клик Маяк · 1–5 Строительство · Колесо Зум · Esc Пауза
          </div>
        </div>
      )}

      {/* ACTIVE GAMEPLAY HUD */}
      {isPlaying && hud && (
        <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-3 sm:p-4">
          {/* Top Perimeter Row */}
          <div className="flex items-start justify-between gap-3">
            {/* Top-Left: Resources & Colony Count */}
            <div className="hud-surface rounded-lg px-3 py-2 flex flex-wrap items-center gap-x-3.5 gap-y-1.5 max-w-[430px]">
              <div className="flex items-center gap-1.5" title="Еда">
                <ResourceIcon type="food" />
                <span className="font-mono-num text-sm font-semibold text-[#f4ece0]">{hud.resources.food}</span>
              </div>
              <div className="flex items-center gap-1.5" title="Листья">
                <ResourceIcon type="leaf" />
                <span className="font-mono-num text-sm font-semibold text-[#f4ece0]">{hud.resources.leaf}</span>
              </div>
              <div className="flex items-center gap-1.5" title="Смола">
                <ResourceIcon type="resin" />
                <span className="font-mono-num text-sm font-semibold text-[#f4ece0]">{hud.resources.resin}</span>
              </div>
              <div className="flex items-center gap-1.5" title="Глина">
                <ResourceIcon type="clay" />
                <span className="font-mono-num text-sm font-semibold text-[#f4ece0]">{hud.resources.clay}</span>
              </div>
              <div className="flex items-center gap-1.5" title="Вода">
                <ResourceIcon type="water" />
                <span className="font-mono-num text-sm font-semibold text-[#f4ece0]">{hud.resources.water}</span>
              </div>
              <span className="text-[#e0b478]/35">|</span>
              <div className="flex items-center gap-1.5" title="Численность колонии">
                <AntGlyph />
                <span className="font-mono-num text-sm font-semibold text-[#f0b654]">
                  {hud.workers + hud.soldiers}/{hud.popCap}
                </span>
              </div>
            </div>

            {/* Top-Center: Day, Weather & Empire Tier */}
            <div className="hidden md:flex hud-surface rounded-lg px-3.5 py-2 items-center gap-3 text-xs text-[#f4ece0]">
              <div className="flex items-center gap-1.5 whitespace-nowrap">
                <WeatherGlyph type={hud.weather} className="w-4 h-4" />
                <span className="font-medium">{hud.weatherLabel}</span>
                <span className="font-mono-num text-[#d8c4a6]">{hud.temperatureC}°C</span>
              </div>
              <span className="text-[#e0b478]/35">·</span>
              <div className="whitespace-nowrap font-mono-num">
                День {hud.dayNumber} · {hud.dayTimeLabel}
              </div>
              <span className="text-[#e0b478]/35">·</span>
              <div className="whitespace-nowrap flex items-center gap-2">
                <span className="text-[#f0b654] font-semibold">Ур. {hud.tierLevel}: {hud.tierName}</span>
                <div className="w-16 h-1.5 rounded-full bg-black/50 overflow-hidden">
                  <div
                    className="h-full bg-[#e09f3e]"
                    style={{ width: `${Math.round(hud.nextTierProgress * 100)}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Top-Right: Compact Square Utility Buttons */}
            <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  engineRef.current?.summonBeaconAtPlayer();
                }}
                aria-label="Поставить феромоновый маяк"
                title="Маяк [F]"
                className="hud-button w-9 h-9 rounded-lg flex items-center justify-center text-[#f0b654] cursor-pointer"
              >
                <Flag className="w-4 h-4" />
              </button>
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  engineRef.current?.cycleCameraPreset();
                }}
                aria-label="Сменить режим камеры"
                title="Камера [C]"
                className="hud-button w-9 h-9 rounded-lg flex items-center justify-center text-[#f4ece0] cursor-pointer"
              >
                <Camera className="w-4 h-4" />
              </button>
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  engineRef.current?.toggleMute();
                }}
                aria-label={hud.muted ? 'Включить звук' : 'Выключить звук'}
                title="Звук [M]"
                className="hud-button w-9 h-9 rounded-lg flex items-center justify-center text-[#f4ece0] cursor-pointer"
              >
                {hud.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  engineRef.current?.pauseGame();
                }}
                aria-label="Пауза"
                title="Пауза [Esc]"
                className="hud-button w-9 h-9 rounded-lg flex items-center justify-center text-[#f4ece0] cursor-pointer"
              >
                <Pause className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Center-Top Subtle Toast & Contextual Prompt */}
          <div className="flex flex-col items-center gap-2 mt-auto mb-3">
            {hud.toast && (
              <div className="hud-surface rounded-md px-3.5 py-1.5 text-xs font-medium text-[#f5d292]">
                {hud.toast}
              </div>
            )}
            {hud.selectedBuild && (
              <div className="hud-surface rounded-md px-3 py-1 text-xs font-medium" style={{ color: hud.buildValid ? '#8ae09c' : '#f28278' }}>
                {hud.buildReason}
              </div>
            )}
            {hud.nearbyPrompt && (
              <div className="pointer-events-auto">
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    engineRef.current?.triggerPrimaryAction();
                  }}
                  className="hud-surface rounded-md px-3.5 py-1.5 text-xs font-semibold text-[#fcf6e8] hover:border-[#e09f3e] cursor-pointer"
                >
                  {hud.nearbyPrompt}
                </button>
              </div>
            )}
          </div>

          {/* Bottom Row: Health Left · Collapsible Dock Center · Minimap Right */}
          <div className="flex items-end justify-between gap-3">
            {/* Bottom-Left: Queen Vitality & Stamina */}
            <div className="hud-surface rounded-lg px-3 py-2 w-[154px] shrink-0 hidden sm:flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#d8c4a6]">Здоровье</span>
                <span className="font-mono-num font-semibold">{hud.playerHp}</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-black/55 overflow-hidden">
                <div className="h-full bg-[#cf5a46]" style={{ width: `${(hud.playerHp / hud.playerMaxHp) * 100}%` }} />
              </div>
              <div className="flex items-center justify-between text-[11px] pt-0.5">
                <span className="text-[#d8c4a6]">Муравейник</span>
                <span className="font-mono-num font-semibold">{hud.nestHp}%</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-black/55 overflow-hidden">
                <div className="h-full bg-[#d99136]" style={{ width: `${(hud.nestHp / hud.nestMaxHp) * 100}%` }} />
              </div>
            </div>

            {/* Bottom-Center: Collapsible Unified Command Dock */}
            <div className="pointer-events-auto mx-auto flex flex-col items-center max-w-[96vw] sm:max-w-[980px]">
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  setDockOpen((o) => !o);
                }}
                aria-expanded={dockOpen}
                className="hud-button rounded-t-md border-b-0 px-3 py-0.5 text-[11px] text-[#e0c8a4] flex items-center gap-1 cursor-pointer"
              >
                {dockOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
                <span>{dockOpen ? 'Скрыть панель [H]' : 'Показать панель [H]'}</span>
              </button>

              {dockOpen && (
                <div className="hud-surface rounded-lg p-2 flex flex-col gap-2 w-full">
                  {/* Tab Switcher */}
                  <div className="flex items-center justify-between gap-2 border-b border-[#e0b478]/15 pb-1.5">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        tabIndex={-1}
                        onClick={() => setDockTab('build')}
                        className={`px-3 py-1 rounded text-xs font-semibold cursor-pointer whitespace-nowrap ${
                          dockTab === 'build' ? 'bg-[#d99136] text-[#1a1109]' : 'text-[#e0c8a4] hover:bg-white/5'
                        }`}
                      >
                        Строить
                      </button>
                      <button
                        type="button"
                        tabIndex={-1}
                        onClick={() => setDockTab('colony')}
                        className={`px-3 py-1 rounded text-xs font-semibold cursor-pointer whitespace-nowrap ${
                          dockTab === 'colony' ? 'bg-[#d99136] text-[#1a1109]' : 'text-[#e0c8a4] hover:bg-white/5'
                        }`}
                      >
                        Колония
                      </button>
                      <button
                        type="button"
                        tabIndex={-1}
                        onClick={() => setDockTab('weather')}
                        className={`px-3 py-1 rounded text-xs font-semibold cursor-pointer whitespace-nowrap ${
                          dockTab === 'weather' ? 'bg-[#d99136] text-[#1a1109]' : 'text-[#e0c8a4] hover:bg-white/5'
                        }`}
                      >
                        Погода
                      </button>
                    </div>
                    <div className="text-[11px] font-mono-num text-[#c9b393] whitespace-nowrap pr-1">
                      Счёт {hud.score}
                    </div>
                  </div>

                  {/* Build Tab */}
                  {dockTab === 'build' && (
                    <div className="flex items-center gap-1.5 overflow-x-auto">
                      {BUILDING_ORDER.map((type) => {
                        const bp = BUILDING_BLUEPRINTS[type];
                        const active = hud.selectedBuild === type;
                        const affordable = canAfford(hud.resources, bp.cost);
                        return (
                          <button
                            key={type}
                            type="button"
                            tabIndex={-1}
                            onClick={(e) => {
                              e.currentTarget.blur();
                              engineRef.current?.selectBuild(type);
                            }}
                            title={`${bp.name} — ${bp.shortRole} (${formatCost(bp.cost)})`}
                            className={`flex items-center gap-2 px-2.5 py-1.5 rounded-md border text-left transition-colors shrink-0 cursor-pointer ${
                              active
                                ? 'bg-[#d99136]/25 border-[#f0b654] text-[#fcf6e8]'
                                : affordable
                                  ? 'bg-[#2a2118] border-[#e0b478]/20 text-[#f4ece0] hover:border-[#e0b478]/50'
                                  : 'bg-[#1d1712] border-white/10 text-[#9c8c78]'
                            }`}
                          >
                            <BuildingGlyph type={type} className="w-5 h-5 shrink-0" />
                            <div className="leading-tight">
                              <div className="text-[11px] font-semibold whitespace-nowrap">
                                [{bp.key}] {bp.name}
                              </div>
                              <div className="flex items-center gap-2 mt-0.5 text-[10px] text-[#d8c4a6] font-mono-num">
                                {Object.entries(bp.cost)
                                  .filter(([, v]) => (v ?? 0) > 0)
                                  .map(([k, v]) => (
                                    <span key={k} className="inline-flex items-center gap-0.5 whitespace-nowrap">
                                      <ResourceIcon type={k as 'food' | 'leaf' | 'resin' | 'clay' | 'water'} className="w-3 h-3" />
                                      {v}
                                    </span>
                                  ))}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Colony Tab */}
                  {dockTab === 'colony' && (
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          tabIndex={-1}
                          onClick={(e) => {
                            e.currentTarget.blur();
                            engineRef.current?.recruitAnt('worker');
                          }}
                          className={`hud-button px-3 py-1.5 rounded-md text-xs flex items-center gap-2 cursor-pointer whitespace-nowrap ${
                            canAfford(hud.resources, WORKER_COST) ? 'text-[#fcf6e8]' : 'text-[#8c7b67]'
                          }`}
                        >
                          <AntGlyph />
                          <span>Рабочий ({formatCost(WORKER_COST)})</span>
                        </button>
                        <button
                          type="button"
                          tabIndex={-1}
                          onClick={(e) => {
                            e.currentTarget.blur();
                            engineRef.current?.recruitAnt('soldier');
                          }}
                          className={`hud-button px-3 py-1.5 rounded-md text-xs flex items-center gap-2 cursor-pointer whitespace-nowrap ${
                            canAfford(hud.resources, SOLDIER_COST) ? 'text-[#fcf6e8]' : 'text-[#8c7b67]'
                          }`}
                        >
                          <AntGlyph />
                          <span>Солдат ({formatCost(SOLDIER_COST)})</span>
                        </button>
                      </div>
                      <div className="text-xs font-mono-num text-[#d8c4a6] whitespace-nowrap">
                        Рабочие: {hud.workers} · Солдаты: {hud.soldiers} · Постройки: {hud.buildings}
                      </div>
                    </div>
                  )}

                  {/* Weather Tab */}
                  {dockTab === 'weather' && (
                    <div className="flex items-center gap-1.5 overflow-x-auto">
                      <button
                        type="button"
                        tabIndex={-1}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          engineRef.current?.setWeather('auto');
                        }}
                        className={`px-2.5 py-1.5 rounded-md border text-xs font-medium whitespace-nowrap cursor-pointer ${
                          hud.weatherAuto
                            ? 'bg-[#d99136]/25 border-[#f0b654] text-[#fcf6e8]'
                            : 'bg-[#2a2118] border-[#e0b478]/20 text-[#d8c4a6] hover:border-[#e0b478]/50'
                        }`}
                      >
                        Авто
                      </button>
                      {WEATHER_ORDER.map((w) => {
                        const preset = WEATHER_PRESETS[w];
                        const active = !hud.weatherAuto && hud.weather === w;
                        return (
                          <button
                            key={w}
                            type="button"
                            tabIndex={-1}
                            onClick={(e) => {
                              e.currentTarget.blur();
                              engineRef.current?.setWeather(w);
                            }}
                            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-medium whitespace-nowrap cursor-pointer ${
                              active
                                ? 'bg-[#d99136]/25 border-[#f0b654] text-[#fcf6e8]'
                                : 'bg-[#2a2118] border-[#e0b478]/20 text-[#e6d6be] hover:border-[#e0b478]/50'
                            }`}
                          >
                            <WeatherGlyph type={w} className="w-3.5 h-3.5" />
                            <span>{preset.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Bottom-Right: Compact Terrain Minimap */}
            <div className="hidden sm:block shrink-0">
              <Minimap playerPos={hud.playerPos} entities={hud.minimapEntities} />
            </div>
          </div>
        </div>
      )}

      {/* PAUSE MODAL */}
      {isPaused && hud && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/55 p-4">
          <div className="hud-surface rounded-xl p-6 w-full max-w-sm text-center">
            <h2 className="font-display text-2xl font-bold text-[#fcf6e8]">Пауза</h2>
            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              <div className="bg-black/30 rounded-md py-2">
                <div className="text-[11px] text-[#cbb696]">Муравьи</div>
                <div className="font-mono-num text-lg font-semibold text-[#f0b654]">
                  {hud.workers + hud.soldiers}
                </div>
              </div>
              <div className="bg-black/30 rounded-md py-2">
                <div className="text-[11px] text-[#cbb696]">Постройки</div>
                <div className="font-mono-num text-lg font-semibold text-[#fcf6e8]">{hud.buildings}</div>
              </div>
              <div className="bg-black/30 rounded-md py-2">
                <div className="text-[11px] text-[#cbb696]">День</div>
                <div className="font-mono-num text-lg font-semibold text-[#fcf6e8]">{hud.dayNumber}</div>
              </div>
            </div>
            <div className="mt-5 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => engineRef.current?.resumeGame()}
                className="w-full py-2.5 rounded-lg bg-[#d99136] hover:bg-[#e8a449] text-[#1a1109] font-semibold cursor-pointer"
              >
                Продолжить
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.restartGame()}
                className="w-full py-2.5 rounded-lg hud-button text-[#f4ece0] font-medium flex items-center justify-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Начать заново
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.returnToTitle()}
                className="w-full py-2 rounded-lg text-xs text-[#cbb696] hover:text-[#fcf6e8] cursor-pointer"
              >
                В главное меню
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VICTORY / DEFEAT MODAL */}
      {(isVictory || isDefeat) && hud && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/62 p-4">
          <div className="hud-surface rounded-xl p-7 w-full max-w-md text-center">
            <h2 className="font-display text-3xl font-bold text-[#f0b654]">
              {isVictory ? 'Империя воздвигнута' : 'Колония пала'}
            </h2>
            <p className="mt-1.5 text-sm text-[#d8c4a6]">
              {isVictory
                ? 'Ваш муравейник достиг высшего уровня процветания.'
                : 'Хищники одолели защиту муравейника. Попробуйте новую стратегию.'}
            </p>
            <div className="mt-5 grid grid-cols-3 gap-2.5">
              <div className="bg-black/30 rounded-md py-2.5">
                <div className="text-[11px] text-[#cbb696]">Счёт</div>
                <div className="font-mono-num text-xl font-semibold text-[#f0b654]">{hud.score}</div>
              </div>
              <div className="bg-black/30 rounded-md py-2.5">
                <div className="text-[11px] text-[#cbb696]">Рекорд</div>
                <div className="font-mono-num text-xl font-semibold text-[#fcf6e8]">{hud.bestScore}</div>
              </div>
              <div className="bg-black/30 rounded-md py-2.5">
                <div className="text-[11px] text-[#cbb696]">Время</div>
                <div className="font-mono-num text-xl font-semibold text-[#fcf6e8]">
                  {formatTime(hud.playTimeSec)}
                </div>
              </div>
            </div>
            <div className="mt-5 flex flex-col gap-2">
              {isVictory && (
                <button
                  type="button"
                  onClick={() => engineRef.current?.continueEndless()}
                  className="w-full py-2.5 rounded-lg bg-[#6fa843] hover:bg-[#7ebd4e] text-[#111c09] font-semibold cursor-pointer"
                >
                  Продолжить свободно
                </button>
              )}
              <button
                type="button"
                data-start="true"
                onClick={() => engineRef.current?.restartGame()}
                className="w-full py-2.5 rounded-lg bg-[#d99136] hover:bg-[#e8a449] text-[#1a1109] font-semibold cursor-pointer"
              >
                Играть снова
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
