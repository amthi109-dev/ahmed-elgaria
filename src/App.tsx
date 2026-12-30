import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Coins,
  Eye,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { GarageModal } from './components/GarageModal';
import { Minimap } from './components/Minimap';
import { KiroDesertEngine } from './game/engine';
import {
  CameraMode,
  HudSnapshot,
  STAGES,
  TimePreset,
  WORLD_HALF_X,
} from './game/types';

const DEFAULT_START_Z = 320 + STAGES[0].length;

const INITIAL_HUD: HudSnapshot = {
  mode: 'title',
  stageIndex: 0,
  stageNumber: STAGES[0].number,
  stageName: STAGES[0].name,
  stageLength: STAGES[0].length,
  stamina: 100,
  maxStamina: 100,
  speedKmh: 0,
  gaitLabel: 'توقف',
  progressPct: 0,
  distanceLeftM: STAGES[0].length,
  stormGapM: STAGES[0].stormStartGap,
  stormDanger: 0,
  timeLabel: 'فجر ذهبي',
  timePreset: 'auto',
  cameraMode: 'chase',
  muted: false,
  inOasis: false,
  boosting: false,
  lookingBack: false,
  airborne: false,
  slopeLabel: 'مستوٍ',
  playerX: WORLD_HALF_X,
  playerZ: DEFAULT_START_Z,
  playerA: -Math.PI / 2,
  stormZ: DEFAULT_START_Z + STAGES[0].stormStartGap,
  startZ: DEFAULT_START_Z,
  finishZ: 320,
  minimapEntities: [],
  toast: null,
  elapsedSec: 0,
  bestTimes: {},
  coins: 200,
  runCoins: 0,
  ownedRiders: ['nomad'],
  ownedHorses: ['bay'],
  selectedRiderId: 'nomad',
  selectedHorseId: 'bay',
  garageOpen: false,
  speedLineAlpha: 0,
  stormEdgeAlpha: 0,
  hitShakeFlash: 0,
  lightningFlash: 0,
  checkpointReached: 0,
  checkpointTotal: STAGES[0].checkpointCount,
};

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<KiroDesertEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [dockOpen, setDockOpen] = useState(true);
  const [contextLost, setContextLost] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new KiroDesertEngine(
      container,
      (snapshot) => setHud(snapshot),
      () => setContextLost(true)
    );
    engineRef.current = engine;

    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyH') setDockOpen((prev) => !prev);
    };
    window.addEventListener('keydown', onKey);

    return () => {
      window.removeEventListener('keydown', onKey);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const cameraModes: Array<{ id: CameraMode; label: string }> = [
    { id: 'chase', label: 'مطاردة' },
    { id: 'wide', label: 'واسعة' },
    { id: 'close', label: 'قريبة' },
  ];

  const timePresets: Array<{ id: TimePreset; label: string }> = [
    { id: 'auto', label: 'تلقائي' },
    { id: 'dawn', label: 'فجر' },
    { id: 'noon', label: 'ظهيرة' },
    { id: 'sunset', label: 'غروب' },
    { id: 'night', label: 'ليل' },
  ];

  const stormPct = Math.max(
    0,
    Math.min(100, ((hud.startZ - hud.stormZ) / Math.max(1, hud.stageLength)) * 100)
  );
  const staminaPct = Math.max(
    0,
    Math.min(100, (hud.stamina / Math.max(1, hud.maxStamina)) * 100)
  );
  const stageBest = hud.bestTimes[hud.stageIndex];

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#120e0a] text-[#f5ead6]" dir="rtl">
      {/* Isolated WebGL canvas mount */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Gallop speed rush edge vignette */}
      {hud.speedLineAlpha > 0.02 && (
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            opacity: hud.speedLineAlpha * 0.65,
            background:
              'radial-gradient(circle at center, transparent 52%, rgba(248, 212, 140, 0.28) 100%)',
          }}
        />
      )}

      {/* Chasing sandstorm closing-in edge dust vignette */}
      {hud.stormEdgeAlpha > 0.04 && (
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            opacity: hud.stormEdgeAlpha,
            background:
              'radial-gradient(circle at center, transparent 36%, rgba(168, 86, 36, 0.68) 100%)',
          }}
        />
      )}

      {/* Storm lightning flash overlay */}
      {hud.lightningFlash > 0.01 && (
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            opacity: hud.lightningFlash,
            backgroundColor: '#ffe7b3',
          }}
        />
      )}

      {/* Hurdle stumble impact flash */}
      {hud.hitShakeFlash > 0.01 && (
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            opacity: hud.hitShakeFlash * 0.55,
            background:
              'radial-gradient(circle at center, transparent 42%, rgba(180, 62, 24, 0.6) 100%)',
          }}
        />
      )}

      {/* WebGL Context Lost fallback */}
      {contextLost && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-[#120e0a] p-6 text-center">
          <h2 className="font-display text-2xl font-bold text-[#e6bd6b] mb-3">
            تعذّر تشغيل الرسوميات ثلاثية الأبعاد
          </h2>
          <p className="text-sm text-[#d9c8ae] mb-6 max-w-md">
            انقطع اتصال WebGL في المتصفح. أعد تحميل الصفحة للمتابعة.
          </p>
          <button
            onClick={() => window.location.reload()}
            className="px-6 py-2.5 rounded-lg bg-[#d4a44a] text-[#1a130b] font-bold hover:bg-[#e5b962] transition-colors cursor-pointer"
          >
            إعادة التحميل
          </button>
        </div>
      )}

      {/* ============ TITLE OVERLAY ============ */}
      {hud.mode === 'title' && !contextLost && !hud.garageOpen && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-between py-6 sm:py-9 px-4 sm:px-6 pointer-events-none">
          {/* Top bar with coins + sound */}
          <div className="w-full max-w-5xl flex items-center justify-between pointer-events-auto">
            <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-[#140f0a]/84 border border-[#d4a44a]/40 text-[#f8d474] font-mono-num font-bold text-sm">
              <Coins size={16} />
              <span>{hud.coins} عملة</span>
            </div>
            <button
              onClick={() => engineRef.current?.toggleMute()}
              aria-label={hud.muted ? 'تشغيل الصوت' : 'كتم الصوت'}
              className="w-9 h-9 flex items-center justify-center rounded-lg bg-[#140f0a]/84 border border-[#c99b49]/35 text-[#f2e2c4] hover:bg-[#2a2016] transition-colors cursor-pointer"
            >
              {hud.muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
            </button>
          </div>

          {/* Center Title */}
          <div className="text-center max-w-xl bg-[#120e0a]/72 border border-[#d4a44a]/35 rounded-xl px-7 py-5">
            <p className="text-xs tracking-wide text-[#e8be6c] mb-1.5">
              سباق النجاة عبر هضاب الصحراء
            </p>
            <h1 className="font-display text-3xl sm:text-5xl font-bold text-[#fbf2de] tracking-tight mb-2">
              كيرو · سباق العاصفة
            </h1>
            <p className="text-xs sm:text-sm text-[#dcccb1] leading-relaxed">
              تجاوز الهضاب المتتالية، اقفز فوق الحواجز، وجمع العملات لترقية فارسك وجوادك بقدرات أقوى.
            </p>
          </div>

          {/* Bottom Stage Selector + Garage + Start CTA */}
          <div className="w-full max-w-2xl flex flex-col items-center gap-3 pointer-events-auto">
            <div className="w-full grid grid-cols-1 sm:grid-cols-3 gap-2">
              {STAGES.map((st) => {
                const active = hud.stageIndex === st.id;
                const best = hud.bestTimes[st.id];
                return (
                  <button
                    key={st.id}
                    onClick={() => engineRef.current?.selectStage(st.id)}
                    className={`text-right rounded-lg p-3 border transition-all cursor-pointer ${
                      active
                        ? 'bg-[#281e12]/94 border-[#f2c464]'
                        : 'bg-[#140f0a]/82 border-[#c99b49]/30 hover:border-[#c99b49]/65'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-0.5">
                      <span className="font-display font-bold text-sm text-[#fbf0d6]">
                        {st.number}. {st.name}
                      </span>
                      <span className="flex items-center gap-1 text-[11px] font-mono-num text-[#f8d474]">
                        <Coins size={11} /> {st.rewardCoins}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#cfbda0] leading-snug mb-1.5">
                      {st.subtitle}
                    </p>
                    <div className="flex items-center justify-between text-[10px] text-[#bba787]">
                      <span>{st.length} م</span>
                      {best !== undefined ? (
                        <span className="font-mono-num text-[#f2c86e]">
                          أفضل وقت {formatTime(best)}
                        </span>
                      ) : (
                        <span>لم تُحسم بعد</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                onClick={() => engineRef.current?.startGame(hud.stageIndex)}
                className="px-9 py-3 rounded-lg bg-[#d4a44a] hover:bg-[#e4b862] active:scale-[0.98] text-[#18120a] font-display text-lg font-bold shadow-lg transition-all cursor-pointer whitespace-nowrap"
              >
                ابدأ المرحلة {hud.stageNumber}
              </button>
              <button
                onClick={() => engineRef.current?.setGarageOpen(true)}
                className="flex items-center gap-2 px-5 py-3 rounded-lg bg-[#1d160f]/92 hover:bg-[#2c2116] text-[#f5e3ba] border border-[#d4a44a]/50 font-display text-base font-bold transition-colors cursor-pointer whitespace-nowrap"
              >
                <Sparkles size={17} className="text-[#f5c64f]" />
                <span>الإسطبل والشخصيات</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============ LIVE 3D GARAGE / CHARACTER & HORSE SHOP ============ */}
      {hud.mode === 'title' && hud.garageOpen && !contextLost && (
        <>
          <GarageModal
            coins={hud.coins}
            ownedRiders={hud.ownedRiders}
            ownedHorses={hud.ownedHorses}
            selectedRiderId={hud.selectedRiderId}
            selectedHorseId={hud.selectedHorseId}
            onPreviewRider={(id) => engineRef.current?.previewRider(id)}
            onPreviewHorse={(id) => engineRef.current?.previewHorse(id)}
            onBuyRider={(id) => engineRef.current?.buyRider(id)}
            onBuyHorse={(id) => engineRef.current?.buyHorse(id)}
            onClose={() => engineRef.current?.setGarageOpen(false)}
          />
          <button
            onClick={() => engineRef.current?.startGame(hud.stageIndex)}
            className="hidden sm:flex items-center gap-2 absolute bottom-6 left-6 z-20 px-7 py-3 rounded-lg bg-[#d4a44a] hover:bg-[#e4b862] text-[#18120a] font-display text-lg font-bold shadow-lg cursor-pointer"
          >
            انطلق للمرحلة {hud.stageNumber}
          </button>
        </>
      )}

      {/* ============ ACTIVE GAME HUD ============ */}
      {hud.mode !== 'title' && !contextLost && (
        <>
          {/* Top-Center Race Progress Bar */}
          <div className="hidden sm:flex flex-col items-center absolute top-4 left-1/2 -translate-x-1/2 z-10 w-[310px] md:w-[360px] bg-[#140f0a]/82 border border-[#c99b49]/35 rounded-lg px-4 py-2.5 pointer-events-none">
            <div className="w-full flex items-center justify-between text-[11px] text-[#e6d5b8] mb-1.5">
              <span>
                المرحلة {hud.stageNumber}: {hud.stageName}
              </span>
              <span className="font-mono-num font-semibold text-[#f6cf78]">
                {hud.distanceLeftM} م
              </span>
            </div>
            <div className="relative w-full h-2.5 rounded-full bg-[#2a2118] overflow-visible">
              <div
                className="absolute top-0 bottom-0 right-0 rounded-r-full bg-[#c25b28]/82"
                style={{ width: `${stormPct}%` }}
              />
              <div
                className="absolute top-0 bottom-0 right-0 rounded-r-full bg-[#d4a44a]/48"
                style={{ width: `${hud.progressPct}%` }}
              />
              <div
                className="absolute top-1/2 -translate-y-1/2 translate-x-1/2 w-3.5 h-3.5 rounded-full bg-[#fff3d1] border-2 border-[#1b140d]"
                style={{ right: `${hud.progressPct}%` }}
              />
            </div>
          </div>

          {/* Top-Right Rider Metrics */}
          <div className="absolute top-4 right-4 z-10 w-[220px] max-w-[calc(100vw-130px)] bg-[#140f0a]/82 border border-[#c99b49]/35 rounded-lg p-3.5 pointer-events-none">
            <div className="flex items-baseline justify-between mb-2">
              <span className="font-display font-bold text-lg text-[#f7ecd2] leading-none font-mono-num">
                {hud.speedKmh} <span className="text-xs font-normal text-[#d8c49e]">كم/س</span>
              </span>
              <span className={`text-xs font-medium ${hud.boosting ? 'text-[#fde047]' : 'text-[#d8b772]'}`}>
                {hud.gaitLabel}
              </span>
            </div>

            {/* Stamina bar */}
            <div className="mb-2.5">
              <div className="flex justify-between text-[11px] text-[#e3d4ba] mb-1">
                <span>طاقة الجواد</span>
                <span className="font-mono-num">
                  {hud.stamina}/{hud.maxStamina}
                </span>
              </div>
              <div className="h-2 rounded bg-[#2d241b] overflow-hidden">
                <div
                  className="h-full transition-all duration-100"
                  style={{
                    width: `${staminaPct}%`,
                    backgroundColor: hud.boosting ? '#facc15' : '#e08e2d',
                  }}
                />
              </div>
            </div>

            <div className="flex items-center justify-between text-xs pt-2 border-t border-[#c99b49]/20">
              <span className="text-[#dfd0b6]">بُعد العاصفة</span>
              <span
                className={`font-mono-num font-bold ${
                  hud.stormDanger > 0.55 ? 'text-[#f87171]' : 'text-[#f5b041]'
                }`}
              >
                {hud.stormGapM} م
              </span>
            </div>

            <div className="flex items-center justify-between text-[11px] text-[#d5c3a4] mt-1">
              <span>التضاريس</span>
              <span className={hud.slopeLabel === 'نزول سريع' ? 'text-[#86efac]' : hud.slopeLabel === 'صعود هضبة' ? 'text-[#fdba74]' : 'text-[#e8d9be]'}>
                {hud.slopeLabel}
              </span>
            </div>

            <div className="flex items-center justify-between text-[11px] text-[#d5c3a4] mt-1">
              <span>الوقت</span>
              <span className="font-mono-num">{formatTime(hud.elapsedSec)}</span>
            </div>

            <div className="flex items-center justify-between text-[11px] text-[#f8d474] mt-1 font-bold">
              <span className="flex items-center gap-1">
                <Coins size={11} /> العملات
              </span>
              <span className="font-mono-num">{hud.coins}</span>
            </div>

            {hud.inOasis && (
              <div className="mt-1.5 text-[11px] text-[#5eead4]">واحة: تتجدد طاقة الجواد</div>
            )}
          </div>

          {/* Top-Left Minimap & Controls */}
          <div className="absolute top-4 left-4 z-10 flex flex-col items-start gap-2">
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => engineRef.current?.togglePause()}
                title="إيقاف مؤقت (Esc)"
                aria-label="إيقاف مؤقت"
                className="w-9 h-9 flex items-center justify-center rounded-md bg-[#140f0a]/82 border border-[#c99b49]/35 text-[#f2e2c4] hover:bg-[#2a2016] transition-colors cursor-pointer"
              >
                {hud.mode === 'paused' ? <Play size={16} /> : <Pause size={16} />}
              </button>
              <button
                onClick={() => engineRef.current?.toggleMute()}
                title="الصوت (M)"
                aria-label={hud.muted ? 'تشغيل الصوت' : 'كتم الصوت'}
                className="w-9 h-9 flex items-center justify-center rounded-md bg-[#140f0a]/82 border border-[#c99b49]/35 text-[#f2e2c4] hover:bg-[#2a2016] transition-colors cursor-pointer"
              >
                {hud.muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
              </button>
            </div>

            <Minimap
              playerX={hud.playerX}
              playerZ={hud.playerZ}
              playerA={hud.playerA}
              stormZ={hud.stormZ}
              startZ={hud.startZ}
              finishZ={hud.finishZ}
              entities={hud.minimapEntities}
            />

            <div className="text-[11px] text-[#e4d5ba] bg-[#140f0a]/78 px-2.5 py-1 rounded border border-[#c99b49]/25 whitespace-nowrap">
              {hud.timeLabel} · {hud.checkpointReached}/{hud.checkpointTotal} بوابات
            </div>
          </div>

          {/* Toast Banner */}
          {hud.toast && (
            <div
              key={hud.toast.id}
              className={`animate-toast-in pointer-events-none absolute bottom-24 sm:bottom-28 left-1/2 -translate-x-1/2 z-20 px-5 py-2 rounded-lg text-sm font-medium whitespace-nowrap border ${
                hud.toast.tone === 'gold'
                  ? 'bg-[#261b0c]/92 border-[#e0b454]/60 text-[#fde6a2]'
                  : hud.toast.tone === 'warn'
                    ? 'bg-[#2b140e]/92 border-[#dc5838]/60 text-[#fecaca]'
                    : 'bg-[#140f0a]/90 border-[#c99b49]/40 text-[#f3e6cc]'
              }`}
            >
              {hud.toast.text}
            </div>
          )}

          {/* Collapsible Bottom Control Dock */}
          <div className="hidden md:flex flex-col items-center absolute bottom-4 left-1/2 -translate-x-1/2 z-10">
            <button
              onClick={() => setDockOpen((v) => !v)}
              className="flex items-center gap-1.5 px-3 py-1 rounded-t-md bg-[#140f0a]/85 border border-b-0 border-[#c99b49]/35 text-[11px] text-[#e2c68c] hover:text-[#f8e6ba] transition-colors cursor-pointer whitespace-nowrap"
            >
              {dockOpen ? <ChevronDown size={13} /> : <ChevronUp size={13} />}
              <span>{dockOpen ? 'إخفاء الأدوات' : 'إظهار الأدوات'}</span>
            </button>

            {dockOpen && (
              <div className="flex items-center gap-3 px-4 py-2 rounded-lg bg-[#140f0a]/86 border border-[#c99b49]/35 text-xs">
                <div className="flex items-center gap-1">
                  <span className="text-[11px] text-[#c2b296] ml-1 whitespace-nowrap">الكاميرا</span>
                  {cameraModes.map((cm) => (
                    <button
                      key={cm.id}
                      onClick={() => engineRef.current?.setCameraMode(cm.id)}
                      className={`px-2.5 py-1 rounded text-[11px] transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        hud.cameraMode === cm.id
                          ? 'bg-[#d4a44a] text-[#18120a] font-bold'
                          : 'text-[#e0d1b8] hover:bg-[#2a2016]'
                      }`}
                    >
                      {cm.label}
                    </button>
                  ))}
                </div>

                <div className="w-px h-5 bg-[#c99b49]/25" />

                <div className="flex items-center gap-1">
                  <span className="text-[11px] text-[#c2b296] ml-1 whitespace-nowrap">الوقت</span>
                  {timePresets.map((tp) => (
                    <button
                      key={tp.id}
                      onClick={() => engineRef.current?.setTimePreset(tp.id)}
                      className={`px-2.5 py-1 rounded text-[11px] transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        hud.timePreset === tp.id
                          ? 'bg-[#d4a44a] text-[#18120a] font-bold'
                          : 'text-[#e0d1b8] hover:bg-[#2a2016]'
                      }`}
                    >
                      {tp.label}
                    </button>
                  ))}
                </div>

                <div className="w-px h-5 bg-[#c99b49]/25" />

                <button
                  onPointerDown={() => engineRef.current?.setTouchInput({ lookBack: true })}
                  onPointerUp={() => engineRef.current?.setTouchInput({ lookBack: false })}
                  onPointerLeave={() => engineRef.current?.setTouchInput({ lookBack: false })}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded text-[11px] transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    hud.lookingBack
                      ? 'bg-[#b45309] text-[#fef3c7] font-semibold'
                      : 'text-[#e0d1b8] hover:bg-[#2a2016]'
                  }`}
                >
                  <Eye size={13} />
                  <span>خلفك (B)</span>
                </button>
                <button
                  onClick={() => engineRef.current?.restartGame()}
                  className="flex items-center gap-1 px-2.5 py-1 rounded text-[11px] text-[#e0d1b8] hover:bg-[#2a2016] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <RotateCcw size={13} />
                  <span>إعادة</span>
                </button>
              </div>
            )}

            <div className="mt-1.5 text-[11px] text-[#e8d9bd]/75 whitespace-nowrap pointer-events-none">
              WASD / الأسهم: جري وتوجيه · Shift: عدو سريع · مسافة / E: قفز · B: انظر للعاصفة · H: الأدوات
            </div>
          </div>

          {/* Mobile Touch Controls */}
          <div className="md:hidden absolute bottom-4 left-4 right-4 z-10 flex items-end justify-between pointer-events-none">
            <div className="flex items-center gap-2 pointer-events-auto">
              <button
                onPointerDown={() => engineRef.current?.setTouchInput({ lookBack: true })}
                onPointerUp={() => engineRef.current?.setTouchInput({ lookBack: false })}
                onPointerCancel={() => engineRef.current?.setTouchInput({ lookBack: false })}
                className="w-12 h-12 rounded-full bg-[#140f0a]/85 border border-[#c99b49]/50 flex items-center justify-center text-[#f5e3be]"
                aria-label="انظر للعاصفة"
              >
                <Eye size={18} />
              </button>
              <button
                onPointerDown={() => engineRef.current?.setTouchInput({ jump: true })}
                onPointerUp={() => engineRef.current?.setTouchInput({ jump: false })}
                className="w-14 h-14 rounded-full bg-[#d4a44a] border border-[#f5d58c] text-sm font-bold text-[#18120a]"
                aria-label="قفز"
              >
                قفز
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1 pointer-events-auto">
              <div />
              <button
                onPointerDown={() => engineRef.current?.setTouchInput({ forward: true, sprint: true })}
                onPointerUp={() => engineRef.current?.setTouchInput({ forward: false, sprint: false })}
                onPointerCancel={() => engineRef.current?.setTouchInput({ forward: false, sprint: false })}
                className="w-11 h-11 rounded-md bg-[#140f0a]/85 border border-[#c99b49]/40 text-lg"
                aria-label="انطلاق"
              >
                ↑
              </button>
              <div />
              <button
                onPointerDown={() => engineRef.current?.setTouchInput({ right: true })}
                onPointerUp={() => engineRef.current?.setTouchInput({ right: false })}
                onPointerCancel={() => engineRef.current?.setTouchInput({ right: false })}
                className="w-11 h-11 rounded-md bg-[#140f0a]/85 border border-[#c99b49]/40 text-lg"
                aria-label="يمين"
              >
                →
              </button>
              <button
                onPointerDown={() => engineRef.current?.setTouchInput({ backward: true })}
                onPointerUp={() => engineRef.current?.setTouchInput({ backward: false })}
                onPointerCancel={() => engineRef.current?.setTouchInput({ backward: false })}
                className="w-11 h-11 rounded-md bg-[#140f0a]/85 border border-[#c99b49]/40 text-lg"
                aria-label="إبطاء"
              >
                ↓
              </button>
              <button
                onPointerDown={() => engineRef.current?.setTouchInput({ left: true })}
                onPointerUp={() => engineRef.current?.setTouchInput({ left: false })}
                onPointerCancel={() => engineRef.current?.setTouchInput({ left: false })}
                className="w-11 h-11 rounded-md bg-[#140f0a]/85 border border-[#c99b49]/40 text-lg"
                aria-label="يسار"
              >
                ←
              </button>
            </div>
          </div>
        </>
      )}

      {/* ============ PAUSE OVERLAY ============ */}
      {hud.mode === 'paused' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#0d0a07]/65 p-4">
          <div className="w-full max-w-sm rounded-xl bg-[#19130d] border border-[#c99b49]/45 p-7 text-center">
            <h2 className="font-display text-3xl font-bold text-[#f7ecd2] mb-2">إيقاف مؤقت</h2>
            <p className="text-sm text-[#d4c4a8] mb-6">
              المرحلة {hud.stageNumber}: {hud.stageName} — متبقٍ {hud.distanceLeftM} م
            </p>
            <div className="flex flex-col gap-2.5">
              <button
                onClick={() => engineRef.current?.togglePause()}
                className="w-full py-2.5 rounded-lg bg-[#d4a44a] hover:bg-[#e5b962] text-[#18120a] font-bold transition-colors cursor-pointer"
              >
                متابعة الجري
              </button>
              <button
                onClick={() => engineRef.current?.restartGame()}
                className="w-full py-2.5 rounded-lg bg-[#2a2016] hover:bg-[#382b1e] text-[#f2e2c4] border border-[#c99b49]/30 transition-colors cursor-pointer"
              >
                إعادة المرحلة
              </button>
              <button
                onClick={() => engineRef.current?.goToTitle()}
                className="w-full py-2.5 rounded-lg bg-[#1d160f] hover:bg-[#2a2016] text-[#e2c68c] border border-[#c99b49]/25 transition-colors cursor-pointer"
              >
                اختيار مرحلة / الإسطبل
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============ VICTORY OVERLAY ============ */}
      {hud.mode === 'victory' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#0d0a07]/70 p-4">
          <div className="w-full max-w-md rounded-xl bg-[#19130d] border border-[#e0b454]/60 p-8 text-center">
            <h2 className="font-display text-3xl font-bold text-[#f7d989] mb-2">
              نجوت وأتممت المرحلة {hud.stageNumber}!
            </h2>
            <p className="text-sm text-[#dfd0b6] mb-6 leading-relaxed">
              سبقت العاصفة الرملية عبر {hud.stageName} ووصلت إلى بوابة المعبد بسلام.
            </p>
            <div className="grid grid-cols-3 gap-3 text-sm text-[#efe2c6] mb-7 py-3 border-y border-[#c99b49]/25">
              <div>
                <div className="text-xs text-[#cbb896]">زمنك</div>
                <div className="font-mono-num text-xl font-bold text-[#f3cb74]">
                  {formatTime(hud.elapsedSec)}
                </div>
              </div>
              <div>
                <div className="text-xs text-[#cbb896]">أفضل رقم</div>
                <div className="font-mono-num text-xl font-bold text-[#f3cb74]">
                  {stageBest !== undefined ? formatTime(stageBest) : formatTime(hud.elapsedSec)}
                </div>
              </div>
              <div>
                <div className="text-xs text-[#cbb896]">العملات</div>
                <div className="font-mono-num text-xl font-bold text-[#fde047]">
                  +{hud.runCoins}
                </div>
              </div>
            </div>
            <div className="flex flex-col gap-2.5">
              <button
                onClick={() => engineRef.current?.nextStage()}
                className="w-full py-2.5 rounded-lg bg-[#d4a44a] hover:bg-[#e5b962] text-[#18120a] font-bold transition-colors cursor-pointer"
              >
                {hud.stageIndex < STAGES.length - 1 ? 'المرحلة التالية' : 'العودة للمرحلة الأولى'}
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => engineRef.current?.restartGame()}
                  className="py-2 rounded-lg bg-[#2a2016] hover:bg-[#382b1e] text-[#f2e2c4] border border-[#c99b49]/30 text-sm transition-colors cursor-pointer"
                >
                  إعادة المرحلة
                </button>
                <button
                  onClick={() => {
                    engineRef.current?.goToTitle();
                    engineRef.current?.setGarageOpen(true);
                  }}
                  className="py-2 rounded-lg bg-[#2a2016] hover:bg-[#382b1e] text-[#f8d474] border border-[#d4a44a]/40 text-sm font-bold transition-colors cursor-pointer"
                >
                  الإسطبل والشخصيات
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============ GAME OVER OVERLAY ============ */}
      {hud.mode === 'gameover' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#0d0a07]/72 p-4">
          <div className="w-full max-w-sm rounded-xl bg-[#1a110e] border border-[#b9382c]/55 p-8 text-center">
            <h2 className="font-display text-3xl font-bold text-[#f5b4a4] mb-2">
              ابتلعتك العاصفة
            </h2>
            <p className="text-sm text-[#d8c4b2] mb-6">
              تبقّى لك {hud.distanceLeftM} م فقط للنجاة في {hud.stageName}.
            </p>
            <div className="grid grid-cols-3 gap-2 text-sm mb-6 py-3 border-y border-[#b9382c]/25">
              <div>
                <div className="text-xs text-[#cbb896]">التقدّم</div>
                <div className="font-mono-num text-lg font-bold text-[#f3cb74]">
                  {Math.round(hud.progressPct)}%
                </div>
              </div>
              <div>
                <div className="text-xs text-[#cbb896]">الوقت</div>
                <div className="font-mono-num text-lg font-bold text-[#f3cb74]">
                  {formatTime(hud.elapsedSec)}
                </div>
              </div>
              <div>
                <div className="text-xs text-[#cbb896]">العملات</div>
                <div className="font-mono-num text-lg font-bold text-[#fde047]">
                  +{hud.runCoins}
                </div>
              </div>
            </div>
            <div className="flex flex-col gap-2.5">
              <button
                onClick={() => engineRef.current?.restartGame()}
                className="w-full py-2.5 rounded-lg bg-[#d4a44a] hover:bg-[#e5b962] text-[#18120a] font-bold transition-colors cursor-pointer"
              >
                حاول مجدداً
              </button>
              <button
                onClick={() => engineRef.current?.goToTitle()}
                className="w-full py-2 rounded-lg bg-[#2a2016] hover:bg-[#382b1e] text-[#e8d5b2] border border-[#c99b49]/30 text-sm transition-colors cursor-pointer"
              >
                اختيار مرحلة / الإسطبل
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
