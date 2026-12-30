import React, { useEffect, useRef, useState } from 'react';
import { ControlInput } from '../game/types';

interface TouchGesturePadProps {
  active: boolean;
  /** Shows resting steering anchor & allows mouse press-to-move (for desktop testing or touch mode toggle) */
  allowMouse: boolean;
  /** Called the moment a real touch or pen contact begins so parent can switch HUD to touch mode */
  onTouchDetected?: () => void;
  onUpdate: (partial: Partial<ControlInput>) => void;
  onJump: () => void;
}

interface FloatingIndicator {
  originX: number;
  originY: number;
  knobX: number;
  knobY: number;
  steer: number;
  sprinting: boolean;
}

interface JumpBurst {
  id: number;
  x: number;
  y: number;
}

interface YSample {
  y: number;
  t: number;
}

const MAX_RADIUS = 58;
const DEAD_ZONE = 6;
const SWIPE_WINDOW_MS = 240;
const SWIPE_JUMP_DY = -30; // px moved UP within SWIPE_WINDOW_MS to jump
const JUMP_COOLDOWN_MS = 360;

export const TouchGesturePad: React.FC<TouchGesturePadProps> = ({
  active,
  allowMouse,
  onTouchDetected,
  onUpdate,
  onJump,
}) => {
  const padRef = useRef<HTMLDivElement | null>(null);
  const moveIdRef = useRef<number | null>(null);
  const moveOriginRef = useRef({ x: 0, y: 0, lastJumpAt: 0 });
  const yHistoryRef = useRef<YSample[]>([]);

  const jumpIdRef = useRef<number | null>(null);
  const jumpOriginRef = useRef({ y: 0, t: 0, jumped: false });
  const nextBurstRef = useRef(1);

  const allowMouseRef = useRef(allowMouse);
  allowMouseRef.current = allowMouse;
  const onTouchDetectedRef = useRef(onTouchDetected);
  onTouchDetectedRef.current = onTouchDetected;

  const [indicator, setIndicator] = useState<FloatingIndicator | null>(null);
  const [jumpBurst, setJumpBurst] = useState<JumpBurst | null>(null);

  const triggerJumpFeedback = (x: number, y: number) => {
    const id = nextBurstRef.current++;
    setJumpBurst({ id, x, y });
    onJump();
    window.setTimeout(() => {
      setJumpBurst((prev) => (prev && prev.id === id ? null : prev));
    }, 380);
  };

  useEffect(() => {
    if (!active) {
      moveIdRef.current = null;
      jumpIdRef.current = null;
      yHistoryRef.current = [];
      setIndicator(null);
      onUpdate({
        touchActive: false,
        touchSteer: 0,
        touchThrottle: 0,
      });
    }
  }, [active, onUpdate]);

  useEffect(() => {
    const el = padRef.current;
    if (!el || !active) return;

    const releasePrimary = () => {
      moveIdRef.current = null;
      yHistoryRef.current = [];
      setIndicator(null);
      onUpdate({
        touchMode: true,
        touchActive: false,
        touchSteer: 0,
        touchThrottle: 0,
      });
    };

    const handlePointerDown = (e: PointerEvent) => {
      const isTouchLike = e.pointerType === 'touch' || e.pointerType === 'pen';
      if (!isTouchLike && !allowMouseRef.current) return;
      if (!isTouchLike && e.button !== 0) return;
      // When pass-through mode is active, only react to touch/pen on the 3D canvas (ignore HUD buttons)
      if (!allowMouseRef.current && !(e.target instanceof HTMLCanvasElement)) return;

      e.preventDefault();
      if (isTouchLike) onTouchDetectedRef.current?.();

      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        // ignore if unsupported
      }

      const now = performance.now();

      if (moveIdRef.current === null) {
        moveIdRef.current = e.pointerId;
        moveOriginRef.current = { x: e.clientX, y: e.clientY, lastJumpAt: 0 };
        yHistoryRef.current = [{ y: e.clientY, t: now }];
        setIndicator({
          originX: e.clientX,
          originY: e.clientY,
          knobX: e.clientX,
          knobY: e.clientY,
          steer: 0,
          sprinting: true,
        });
        onUpdate({
          touchMode: true,
          touchActive: true,
          touchSteer: 0,
          touchThrottle: 0.92,
        });
      } else if (jumpIdRef.current === null && e.pointerId !== moveIdRef.current) {
        // Secondary finger: swipe UP anywhere to jump while the primary thumb keeps steering!
        jumpIdRef.current = e.pointerId;
        jumpOriginRef.current = { y: e.clientY, t: now, jumped: false };
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      const isPrimary = e.pointerId === moveIdRef.current;
      const isSecondary = e.pointerId === jumpIdRef.current;
      if (!isPrimary && !isSecondary) return;

      e.preventDefault();
      const now = performance.now();

      if (isPrimary) {
        const orig = moveOriginRef.current;
        const dx = e.clientX - orig.x;
        const dy = e.clientY - orig.y;

        // Sliding 240ms window upward-swipe detector — works on initial flick AND while already holding!
        const hist = yHistoryRef.current;
        hist.push({ y: e.clientY, t: now });
        while (hist.length > 0 && now - hist[0].t > SWIPE_WINDOW_MS) {
          hist.shift();
        }
        let maxRecentY = e.clientY;
        for (let i = 0; i < hist.length; i++) {
          if (hist[i].y > maxRecentY) maxRecentY = hist[i].y;
        }
        const upwardTravel = e.clientY - maxRecentY;
        if (upwardTravel <= SWIPE_JUMP_DY && now - orig.lastJumpAt >= JUMP_COOLDOWN_MS) {
          orig.lastJumpAt = now;
          yHistoryRef.current = [{ y: e.clientY, t: now }];
          triggerJumpFeedback(e.clientX, e.clientY);
        }

        // Clamp knob smoothly inside the floating steering ring
        const dist = Math.hypot(dx, dy);
        const clampDist = Math.min(dist, MAX_RADIUS);
        const ang = Math.atan2(dy, dx);
        const kx = dist > 0.01 ? orig.x + Math.cos(ang) * clampDist : orig.x;
        const ky = dist > 0.01 ? orig.y + Math.sin(ang) * clampDist : orig.y;

        // Proportional analog steering (left = -, right = +)
        const steerRaw =
          Math.abs(dx) < DEAD_ZONE ? 0 : (dx - Math.sign(dx) * DEAD_ZONE) / (MAX_RADIUS - DEAD_ZONE);
        const steer = Math.max(-1, Math.min(1, steerRaw));

        // Neutral hold runs briskly; pushing forward slightly triggers full gallop sprint; pulling down eases speed
        const throttle = dy < -10 ? 1.0 : dy > 34 ? 0.52 : 0.92;
        const sprinting = throttle >= 0.72;

        setIndicator({ originX: orig.x, originY: orig.y, knobX: kx, knobY: ky, steer, sprinting });
        onUpdate({
          touchMode: true,
          touchActive: true,
          touchSteer: steer,
          touchThrottle: throttle,
        });
      } else if (isSecondary) {
        const jo = jumpOriginRef.current;
        if (!jo.jumped && e.clientY - jo.y <= SWIPE_JUMP_DY * 0.85) {
          jo.jumped = true;
          triggerJumpFeedback(e.clientX, e.clientY);
        }
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (e.pointerId === moveIdRef.current) {
        e.preventDefault();
        releasePrimary();
      } else if (e.pointerId === jumpIdRef.current) {
        e.preventDefault();
        jumpIdRef.current = null;
      }
    };

    const handleBlur = () => {
      if (moveIdRef.current !== null) releasePrimary();
      jumpIdRef.current = null;
    };

    const target: HTMLElement | Window = allowMouse ? el : window;
    target.addEventListener('pointerdown', handlePointerDown as EventListener);
    window.addEventListener('pointermove', handlePointerMove, { passive: false });
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    window.addEventListener('blur', handleBlur);

    return () => {
      target.removeEventListener('pointerdown', handlePointerDown as EventListener);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, [active, allowMouse, onUpdate]);

  if (!active) return null;

  return (
    <div
      ref={padRef}
      className={`absolute inset-0 z-[5] touch-none select-none ${
        allowMouse ? 'pointer-events-auto cursor-grab active:cursor-grabbing' : 'pointer-events-none'
      }`}
      aria-label="منطقة التحكم بالضغط واللمس"
    >
      {/* Visible resting joystick anchor while idle in touch/press mode so players see where to press */}
      {allowMouse && !indicator && (
        <div className="pointer-events-none absolute bottom-[max(1.6rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 flex flex-col items-center gap-2">
          <div className="relative w-24 h-24 rounded-full border-2 border-[#f2c464]/55 bg-[#140f0a]/38 flex items-center justify-center">
            <span className="absolute -top-2.5 text-[11px] font-bold text-[#ffe082]">▲</span>
            <span className="absolute left-1.5 text-[10px] font-bold text-[#f2c464]/80">◀</span>
            <span className="absolute right-1.5 text-[10px] font-bold text-[#f2c464]/80">▶</span>
            <div className="w-10 h-10 rounded-full bg-[#f5cb6e]/70 border-2 border-[#fff4d4]/90 shadow-md" />
          </div>
          <div className="px-3.5 py-1 rounded-lg bg-[#140f0a]/84 border border-[#d4a44a]/45 text-[11px] text-[#f6e5c0] whitespace-nowrap">
            اضغط في أي مكان واسحب للتوجيه · اسحب لأعلى للقفز · ارفع يدك للتوقف
          </div>
        </div>
      )}

      {/* Active floating golden steering ring positioned right under the user's finger or cursor */}
      {indicator && (
        <div className="pointer-events-none fixed inset-0">
          <div
            className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 bg-[#140f0a]/30 ${
              indicator.sprinting ? 'border-[#ffe082]/90' : 'border-[#f2c464]/75'
            }`}
            style={{
              left: indicator.originX,
              top: indicator.originY,
              width: MAX_RADIUS * 2,
              height: MAX_RADIUS * 2,
            }}
          >
            <span className="absolute top-1 left-1/2 -translate-x-1/2 text-[10px] text-[#ffe082]/90 font-bold">
              ▲
            </span>
          </div>
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-[#f5cb6e]/92 border-2 border-[#fff8df] shadow-lg"
            style={{
              left: indicator.knobX,
              top: indicator.knobY,
            }}
          />
        </div>
      )}

      {/* Crisp upward jump burst indicator */}
      {jumpBurst && (
        <div
          key={jumpBurst.id}
          className="animate-dmg-float pointer-events-none fixed -translate-x-1/2 -translate-y-1/2 text-[#ffe082] font-display text-2xl font-bold drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]"
          style={{ left: jumpBurst.x, top: jumpBurst.y }}
        >
          ▲ قفز
        </div>
      )}
    </div>
  );
};
