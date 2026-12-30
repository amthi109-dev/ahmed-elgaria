import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Coins,
  Eye,
  Hand,
  Keyboard,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { GarageModal } from './components/GarageModal';
import { Minimap } from './components/Minimap';
import { OfflineBadge, PWAInstallButton } from './components/PWAInstallButton';
import { TouchGesturePad } from './components/TouchGesturePad';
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
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [touchModeEnabled, setTouchModeEnabled] = useState(false);
  const [fsNotice, setFsNotice] = useState<string | null>(null);
  const fsNoticeTimerRef = useRef<number | null>(null);

  const showFsNotice = useCallback((msg: string) => {
    setFsNotice(msg);
    if (fsNoticeTimerRef.current !== null) window.clearTimeout(fsNoticeTimerRef.current);
    fsNoticeTimerRef.current = window.setTimeout(() => {
      setFsNotice(null);
      fsNoticeTimerRef.current = null;
    }, 5200);
  }, []);

  const tryEnterFullscreen = useCallback(
    async (notifyIfBlocked = false) => {
      const doc = document as Document & { webkitFullscreenElement?: Element | null };
      if (doc.fullscreenElement || doc.webkitFullscreenElement) return;

      const el = document.documentElement as HTMLElement & {
        webkitRequestFullscreen?: () => Promise<void> | void;
      };
      const isIOS = /iPhone|iPad|iPod/i.test(navigator.userAgent || '');
      const inIframe = (() => {
        try {
          return window.self !== window.top;
        } catch {
          return true;
        }
      })();

      try {
        if (el.requestFullscreen) {
          try {
            await el.requestFullscreen({ navigationUI: 'hide' } as FullscreenOptions);
          } catch {
            await el.requestFullscreen();
          }
          return;
        }
        if (el.webkitRequestFullscreen) {
          await el.webkitRequestFullscreen();
          return;
        }
        if (notifyIfBlocked) {
          showFsNotice(
            isIOS
              ? 'على آيفون: افتح الرابط المباشر في Safari واضغط «إضافة إلى الشاشة الرئيسية» لملء الشاشة الكامل.'
              : 'متصفحك لا يدعم ملء الشاشة التلقائي هنا — افتح الرابط المباشر للعبة.'
          );
        }
      } catch {
        if (notifyIfBlocked) {
          showFsNotice(
            inIframe
              ? 'نافذة المعاينة تمنع ملء الشاشة — افتح الرابط المباشر للعبة في المتصفح.'
              : isIOS
                ? 'على آيفون: اختر «إضافة إلى الشاشة الرئيسية» من Safari لملء الشاشة الكامل.'
                : 'تعذّر تفعيل ملء الشاشة تلقائياً — جرّب فتح الرابط المباشر في المتصفح.'
          );
        }
      }
    },
    [showFsNotice]
  );

  const toggleFullscreen = useCallback(() => {
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void> | void;
    };
    if (doc.fullscreenElement || doc.webkitFullscreenElement) {
      try {
        if (doc.exitFullscreen) doc.exitFullscreen().catch(() => {});
        else if (doc.webkitExitFullscreen) doc.webkitExitFullscreen();
      } catch {
        // ignore
      }
    } else {
      void tryEnterFullscreen(true);
    }
  }, [tryEnterFullscreen]);

  const toggleTouchMode = useCallback(() => {
    setTouchModeEnabled((prev) => {
      const next = !prev;
      engineRef.current?.setTouchInput({
        touchMode: next,
        touchActive: false,
        touchSteer: 0,
        touchThrottle: 0,
      });
      return next;
    });
  }, []);

  const handleTouchDetected = useCallback(() => {
    setIsTouchDevice(true);
    setTouchModeEnabled(true);
    engineRef.current?.setTouchInput({ touchMode: true });
  }, []);

  const handleStartStage = useCallback(
    (idx: number) => {
      if (isTouchDevice || touchModeEnabled) {
        void tryEnterFullscreen(false);
        engineRef.current?.setTouchInput({
          touchMode: true,
          touchActive: false,
          touchSteer: 0,
          touchThrottle: 0,
        });
      }
      engineRef.current?.startGame(idx);
    },
    [isTouchDevice, touchModeEnabled, tryEnterFullscreen]
  );

  const handleTouchUpdate = useCallback((partial: Parameters<KiroDesertEngine['setTouchInput']>[0]) => {
    engineRef.current?.setTouchInput(partial);
  }, []);

  const handleTouchJump = useCallback(() => {
    engineRef.current?.setTouchInput({ jump: true });
    engineRef.current?.setTouchInput({ jump: false });
  }, []);

  useEffect(() => {
    const touch =
      typeof window !== 'undefined' &&
      (window.matchMedia('(pointer: coarse)').matches ||
        'ontouchstart' in window ||
        navigator.maxTouchPoints > 0);
    setIsTouchDevice(touch);
    setTouchModeEnabled(touch);

    const onFirstTouch = () => {
      setIsTouchDevice(true);
      setTouchModeEnabled(true);
    };
    window.addEventListener('touchstart', onFirstTouch, { passive: true, once: true });

    const onFsChange = () => {
      const doc = document as Document & { webkitFullscreenElement?: Element | null };
      setIsFullscreen(Boolean(doc.fullscreenElement || doc.webkitFullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange);
    return () => {
      window.removeEventListener('touchstart', onFirstTouch);
      document.removeEventListener('fullscreenchange', onFsChange);
      document.removeEventListener('webkitfullscreenchange', onFsChange);
      if (fsNoticeTimerRef.current !== null) window.clearTimeout(fsNoticeTimerRef.current);
    };
  }, []);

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
    const onBlur = () => {
      engine.setTouchInput({
        forward: false,
        backward: false,
        left: false,
        right: false,
        sprint: false,
        jump: false,
        lookBack: false,
        touchActive: false,
        touchSteer: 0,
        touchThrottle: 0,
      });
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('blur', onBlur);

    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('blur', onBlur);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (hud.mode !== 'playing') {
      engineRef.current?.setTouchInput({
        left: false,
        right: false,
        backward: false,
        jump: false,
        lookBack: false,
      });
    }
  }, [hud.mode]);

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
        <div className="scrollable-panel safe-hud-pad absolute inset-0 z-20 flex flex-col items-center justify-between gap-3 overflow-y-auto pointer-events-none">
          {/* Top bar with coins + offline/install + fullscreen + sound */}
          <div className="w-full max-w-5xl flex items-center justify-between gap-2 shrink-0 pointer-events-auto">
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#140f0a]/84 border border-[#d4a44a]/40 text-[#f8d474] font-mono-num font-bold text-xs sm:text-sm whitespace-nowrap">
                <Coins size={15} />
                <span>{hud.coins} عملة</span>
              </div>
              <OfflineBadge />
            </div>
            <div className="flex items-center gap-1.5 flex-wrap justify-end">
              <PWAInstallButton />
              <button
                onClick={toggleFullscreen}
                aria-label={isFullscreen ? 'إنهاء ملء الشاشة' : 'ملء الشاشة'}
                title={isFullscreen ? 'إنهاء ملء الشاشة' : 'ملء الشاشة'}
                className="h-9 px-2.5 sm:px-3 flex items-center justify-center gap-1.5 rounded-lg bg-[#140f0a]/88 border border-[#d4a44a]/45 text-[#f7e7c4] hover:bg-[#2a2016] text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
              >
                {isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
                <span>{isFullscreen ? 'تصغير' : 'ملء الشاشة'}</span>
              </button>
              <button
                onClick={() => engineRef.current?.toggleMute()}
                aria-label={hud.muted ? 'تشغيل الصوت' : 'كتم الصوت'}
                className="w-9 h-9 flex items-center justify-center rounded-lg bg-[#140f0a]/84 border border-[#c99b49]/35 text-[#f2e2c4] hover:bg-[#2a2016] transition-colors cursor-pointer"
              >
                {hud.muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
              </button>
            </div>
          </div>

          {/* Center Title */}
          <div className="text-center max-w-xl bg-[#120e0a]/72 border border-[#d4a44a]/35 rounded-xl px-5 sm:px-7 py-3.5 sm:py-5 shrink-0">
            <p className="text-[11px] sm:text-xs tracking-wide text-[#e8be6c] mb-1">
              سباق النجاة عبر هضاب الصحراء
            </p>
            <h1 className="font-display text-2xl sm:text-5xl font-bold text-[#fbf2de] tracking-tight mb-1.5">
              كيرو · سباق العاصفة
            </h1>
            <p className="text-[11px] sm:text-sm text-[#dcccb1] leading-relaxed">
              تجاوز الهضاب المتتالية، اقفز فوق الحواجز، واجمع العملات لترقية فارسك وجوادك.
            </p>
          </div>

          {/* Bottom Stage Selector + Garage + Start CTA */}
          <div className="w-full max-w-2xl flex flex-col items-center gap-2.5 shrink-0 pointer-events-auto">
            <div className="w-full grid grid-cols-1 sm:grid-cols-3 gap-1.5 sm:gap-2">
              {STAGES.map((st) => {
                const active = hud.stageIndex === st.id;
                const best = hud.bestTimes[st.id];
                return (
                  <button
                    key={st.id}
                    onClick={() => engineRef.current?.selectStage(st.id)}
                    className={`text-right rounded-lg p-2.5 sm:p-3 border transition-all cursor-pointer ${
                      active
                        ? 'bg-[#281e12]/94 border-[#f2c464]'
                        : 'bg-[#140f0a]/82 border-[#c99b49]/30 hover:border-[#c99b49]/65'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-0.5">
                      <span className="font-display font-bold text-xs sm:text-sm text-[#fbf0d6]">
                        {st.number}. {st.name}
                      </span>
                      <span className="flex items-center gap-1 text-[11px] font-mono-num text-[#f8d474]">
                        <Coins size={11} /> {st.rewardCoins}
                      </span>
                    </div>
                    <p className="text-[10px] sm:text-[11px] text-[#cfbda0] leading-snug mb-1">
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

            <div className="w-full flex flex-wrap items-center justify-center gap-2">
              <button
                onClick={() => handleStartStage(hud.stageIndex)}
                className="flex-1 sm:flex-none px-7 sm:px-9 py-2.5 sm:py-3 rounded-lg bg-[#d4a44a] hover:bg-[#e4b862] active:scale-[0.98] text-[#18120a] font-display text-base sm:text-lg font-bold shadow-lg transition-all cursor-pointer whitespace-nowrap"
              >
                ابدأ المرحلة {hud.stageNumber}
              </button>
              <button
                onClick={() => engineRef.current?.setGarageOpen(true)}
                className="flex items-center justify-center gap-1.5 px-4 sm:px-5 py-2.5 sm:py-3 rounded-lg bg-[#1d160f]/92 hover:bg-[#2c2116] text-[#f5e3ba] border border-[#d4a44a]/50 font-display text-sm sm:text-base font-bold transition-colors cursor-pointer whitespace-nowrap"
              >
                <Sparkles size={16} className="text-[#f5c64f]" />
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
            onClick={() => handleStartStage(hud.stageIndex)}
            className="flex items-center gap-2 absolute top-[max(0.75rem,env(safe-area-inset-top))] left-[max(0.75rem,env(safe-area-inset-left))] sm:top-auto sm:bottom-6 sm:left-6 z-20 px-4 sm:px-7 py-2 sm:py-3 rounded-lg bg-[#d4a44a] hover:bg-[#e4b862] text-[#18120a] font-display text-sm sm:text-lg font-bold shadow-lg cursor-pointer"
          >
            انطلق للمرحلة {hud.stageNumber}
          </button>
        </>
      )}

      {/* ============ ACTIVE GAME HUD ============ */}
      {hud.mode !== 'title' && !contextLost && (
        <>
          {/* Mobile Ultra-Slim Top Race Progress Strip */}
          <div className="sm:hidden absolute top-[max(0.4rem,env(safe-area-inset-top))] left-3 right-3 z-10 pointer-events-none">
            <div className="flex items-center justify-between text-[10px] text-[#efe0c4] mb-0.5 px-1">
              <span>المرحلة {hud.stageNumber}: {hud.stageName}</span>
              <span className="font-mono-num text-[#f6cf78] font-bold">{hud.distanceLeftM} م</span>
            </div>
            <div className="relative w-full h-1.5 rounded-full bg-[#2a2118]/90 overflow-visible">
              <div
                className="absolute top-0 bottom-0 right-0 rounded-r-full bg-[#c25b28]/88"
                style={{ width: `${stormPct}%` }}
              />
              <div
                className="absolute top-0 bottom-0 right-0 rounded-r-full bg-[#d4a44a]/55"
                style={{ width: `${hud.progressPct}%` }}
              />
              <div
                className="absolute top-1/2 -translate-y-1/2 translate-x-1/2 w-2.5 h-2.5 rounded-full bg-[#fff3d1] border border-[#1b140d]"
                style={{ right: `${hud.progressPct}%` }}
              />
            </div>
          </div>

          {/* Top-Center Race Progress Bar (Desktop / Tablet) */}
          <div className="hidden sm:flex flex-col items-center absolute top-[max(1rem,env(safe-area-inset-top))] left-1/2 -translate-x-1/2 z-10 w-[310px] md:w-[360px] bg-[#140f0a]/82 border border-[#c99b49]/35 rounded-lg px-4 py-2.5 pointer-events-none">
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
          <div className="absolute top-[max(2.1rem,calc(env(safe-area-inset-top)+1.7rem))] sm:top-[max(1rem,env(safe-area-inset-top))] right-[max(0.75rem,env(safe-area-inset-right))] z-10 w-[162px] sm:w-[220px] bg-[#140f0a]/82 border border-[#c99b49]/35 rounded-lg p-2.5 sm:p-3.5 pointer-events-none">
            <div className="flex items-baseline justify-between mb-1.5 sm:mb-2">
              <span className="font-display font-bold text-base sm:text-lg text-[#f7ecd2] leading-none font-mono-num">
                {hud.speedKmh} <span className="text-[10px] sm:text-xs font-normal text-[#d8c49e]">كم/س</span>
              </span>
              <span className={`text-[10px] sm:text-xs font-medium ${hud.boosting ? 'text-[#fde047]' : 'text-[#d8b772]'}`}>
                {hud.gaitLabel}
              </span>
            </div>

            {/* Stamina bar */}
            <div className="mb-1.5 sm:mb-2.5">
              <div className="flex justify-between text-[10px] sm:text-[11px] text-[#e3d4ba] mb-0.5 sm:mb-1">
                <span>طاقة الجواد</span>
                <span className="font-mono-num">
                  {hud.stamina}/{hud.maxStamina}
                </span>
              </div>
              <div className="h-1.5 sm:h-2 rounded bg-[#2d241b] overflow-hidden">
                <div
                  className="h-full transition-all duration-100"
                  style={{
                    width: `${staminaPct}%`,
                    backgroundColor: hud.boosting ? '#facc15' : '#e08e2d',
                  }}
                />
              </div>
            </div>

            <div className="flex items-center justify-between text-[11px] sm:text-xs pt-1.5 sm:pt-2 border-t border-[#c99b49]/20">
              <span className="text-[#dfd0b6]">بُعد العاصفة</span>
              <span
                className={`font-mono-num font-bold ${
                  hud.stormDanger > 0.55 ? 'text-[#f87171]' : 'text-[#f5b041]'
                }`}
              >
                {hud.stormGapM} م
              </span>
            </div>

            <div className="hidden sm:flex items-center justify-between text-[11px] text-[#d5c3a4] mt-1">
              <span>التضاريس</span>
              <span className={hud.slopeLabel === 'نزول سريع' ? 'text-[#86efac]' : hud.slopeLabel === 'صعود هضبة' ? 'text-[#fdba74]' : 'text-[#e8d9be]'}>
                {hud.slopeLabel}
              </span>
            </div>

            <div className="flex items-center justify-between text-[10px] sm:text-[11px] text-[#d5c3a4] mt-0.5 sm:mt-1">
              <span>الوقت</span>
              <span className="font-mono-num">{formatTime(hud.elapsedSec)}</span>
            </div>

            <div className="flex items-center justify-between text-[10px] sm:text-[11px] text-[#f8d474] mt-0.5 sm:mt-1 font-bold">
              <span className="flex items-center gap-1">
                <Coins size={11} /> العملات
              </span>
              <span className="font-mono-num">{hud.coins}</span>
            </div>

            {hud.inOasis && (
              <div className="mt-1 text-[10px] sm:text-[11px] text-[#5eead4]">واحة: تتجدد طاقة الجواد</div>
            )}
          </div>

          {/* Top-Left Minimap & Controls */}
          <div className="absolute top-[max(2.1rem,calc(env(safe-area-inset-top)+1.7rem))] sm:top-[max(1rem,env(safe-area-inset-top))] left-[max(0.75rem,env(safe-area-inset-left))] z-10 flex flex-col items-start gap-1.5 sm:gap-2">
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => engineRef.current?.togglePause()}
                title="إيقاف مؤقت (Esc)"
                aria-label="إيقاف مؤقت"
                className="w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center rounded-md bg-[#140f0a]/82 border border-[#c99b49]/35 text-[#f2e2c4] hover:bg-[#2a2016] transition-colors cursor-pointer"
              >
                {hud.mode === 'paused' ? <Play size={15} /> : <Pause size={15} />}
              </button>
              <button
                onClick={() => engineRef.current?.toggleMute()}
                title="الصوت (M)"
                aria-label={hud.muted ? 'تشغيل الصوت' : 'كتم الصوت'}
                className="w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center rounded-md bg-[#140f0a]/82 border border-[#c99b49]/35 text-[#f2e2c4] hover:bg-[#2a2016] transition-colors cursor-pointer"
              >
                {hud.muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
              </button>
              <button
                onClick={toggleFullscreen}
                title={isFullscreen ? 'إنهاء ملء الشاشة' : 'ملء الشاشة'}
                aria-label={isFullscreen ? 'إنهاء ملء الشاشة' : 'ملء الشاشة'}
                className="h-8 sm:h-9 px-2 sm:px-2.5 flex items-center justify-center gap-1 rounded-md bg-[#140f0a]/86 border border-[#d4a44a]/45 text-[#f7e7c4] hover:bg-[#2a2016] text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap"
              >
                {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
                <span className="hidden sm:inline">{isFullscreen ? 'تصغير' : 'ملء الشاشة'}</span>
              </button>
              <button
                onClick={toggleTouchMode}
                title={touchModeEnabled ? 'وضع اللمس / الضغط مفعّل' : 'تفعيل التحرك بالضغط على الشاشة'}
                aria-label={touchModeEnabled ? 'إيقاف وضع اللمس' : 'تفعيل وضع اللمس'}
                className={`h-8 sm:h-9 px-2 sm:px-2.5 flex items-center justify-center gap-1 rounded-md border text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  touchModeEnabled
                    ? 'bg-[#d4a44a]/90 border-[#ffe082] text-[#18120a]'
                    : 'bg-[#140f0a]/82 border-[#c99b49]/35 text-[#f2e2c4] hover:bg-[#2a2016]'
                }`}
              >
                {touchModeEnabled ? <Hand size={14} /> : <Keyboard size={14} />}
                <span className="hidden sm:inline">{touchModeEnabled ? 'تحكم باللمس' : 'كيبورد'}</span>
              </button>
              {(isTouchDevice || touchModeEnabled) && (
                <button
                  onPointerDown={(e) => {
                    e.preventDefault();
                    engineRef.current?.setTouchInput({ lookBack: true });
                  }}
                  onPointerUp={() => engineRef.current?.setTouchInput({ lookBack: false })}
                  onPointerLeave={() => engineRef.current?.setTouchInput({ lookBack: false })}
                  onPointerCancel={() => engineRef.current?.setTouchInput({ lookBack: false })}
                  aria-label="انظر للعاصفة"
                  title="انظر للعاصفة"
                  className={`w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center rounded-md border transition-colors cursor-pointer ${
                    hud.lookingBack
                      ? 'bg-[#b45309] border-[#fde047] text-[#fef3c7]'
                      : 'bg-[#140f0a]/82 border-[#c99b49]/35 text-[#f2e2c4]'
                  }`}
                >
                  <Eye size={15} />
                </button>
              )}
            </div>

            <div className="origin-top-left scale-90 sm:scale-100">
              <Minimap
                playerX={hud.playerX}
                playerZ={hud.playerZ}
                playerA={hud.playerA}
                stormZ={hud.stormZ}
                startZ={hud.startZ}
                finishZ={hud.finishZ}
                entities={hud.minimapEntities}
              />
            </div>

            <div className="hidden sm:block text-[11px] text-[#e4d5ba] bg-[#140f0a]/78 px-2.5 py-1 rounded border border-[#c99b49]/25 whitespace-nowrap">
              {hud.timeLabel} · {hud.checkpointReached}/{hud.checkpointTotal} بوابات
            </div>
          </div>

          {/* Toast Banner (positioned cleanly above touch controls on phones) */}
          {hud.toast && (
            <div
              key={hud.toast.id}
              className={`animate-toast-in pointer-events-none absolute top-[max(10.5rem,calc(env(safe-area-inset-top)+9.8rem))] sm:top-auto sm:bottom-28 left-1/2 -translate-x-1/2 z-20 px-4 sm:px-5 py-1.5 sm:py-2 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap border ${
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

          {/* Collapsible Bottom Control Dock (desktop keyboard mode only) */}
          <div className={`${touchModeEnabled ? 'hidden' : 'hidden md:flex'} flex-col items-center absolute bottom-4 left-1/2 -translate-x-1/2 z-10`}>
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

          {/* Full-Screen Direct Press/Touch Gesture Controls: always active for touch/pen, plus mouse when touchModeEnabled */}
          <TouchGesturePad
            active={hud.mode === 'playing'}
            allowMouse={touchModeEnabled}
            onTouchDetected={handleTouchDetected}
            onUpdate={handleTouchUpdate}
            onJump={handleTouchJump}
          />
        </>
      )}

      {/* Honest Fullscreen Notice (shown only when browser/iOS/iframe blocks requestFullscreen) */}
      {fsNotice && (
        <div
          onClick={() => setFsNotice(null)}
          className="fixed top-[max(4rem,calc(env(safe-area-inset-top)+3.5rem))] left-1/2 -translate-x-1/2 z-50 max-w-[92vw] sm:max-w-md px-4 py-2.5 rounded-lg bg-[#261b0c]/96 border border-[#f2c464]/65 text-[#fde8ad] text-xs sm:text-sm text-center leading-relaxed shadow-xl cursor-pointer"
        >
          {fsNotice}
        </div>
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
