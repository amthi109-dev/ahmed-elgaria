import React, { useEffect, useRef, useState } from 'react';
import { ControlInput } from '../game/types';

interface TouchGesturePadProps {
  active: boolean;
  onUpdate: (partial: Partial<ControlInput>) => void;
  onJump: () => void;
}

interface FloatingIndicator {
  originX: number;
  originY: number;
  knobX: number;
  knobY: number;
}

interface JumpBurst {
  id: number;
  x: number;
  y: number;
}

const MAX_RADIUS = 56;
const DEAD_ZONE = 5;
const SWIPE_JUMP_DY = -36; // px upward flick to trigger jump
const SWIPE_MAX_MS = 280;

export const TouchGesturePad: React.FC<TouchGesturePadProps> = ({
  active,
  onUpdate,
  onJump,
}) => {
  const padRef = useRef<HTMLDivElement | null>(null);
  const moveIdRef = useRef<number | null>(null);
  const moveOriginRef = useRef({ x: 0, y: 0, t: 0, lastY: 0, lastT: 0, jumped: false });
  const jumpIdRef = useRef<number | null>(null);
  const jumpOriginRef = useRef({ x: 0, y: 0, t: 0, jumped: false });
  const nextBurstRef = useRef(1);

  const [indicator, setIndicator] = useState<FloatingIndicator | null>(null);
  const [jumpBurst, setJumpBurst] = useState<JumpBurst | null>(null);
  const [hintVisible, setHintVisible] = useState(true);

  const triggerJumpFeedback = (x: number, y: number) => {
    const id = nextBurstRef.current++;
    setJumpBurst({ id, x, y });
    onJump();
    window.setTimeout(() => {
      setJumpBurst((prev) => (prev && prev.id === id ? null : prev));
    }, 320);
  };

  useEffect(() => {
    if (!active) {
      moveIdRef.current = null;
      jumpIdRef.current = null;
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

    const handleTouchStart = (e: TouchEvent) => {
      e.preventDefault();
      setHintVisible(false);
      const now = performance.now();

      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (moveIdRef.current === null) {
          // Primary finger: hold to move + drag to steer + quick flick UP to jump!
          moveIdRef.current = t.identifier;
          moveOriginRef.current = {
            x: t.clientX,
            y: t.clientY,
            t: now,
            lastY: t.clientY,
            lastT: now,
            jumped: false,
          };
          setIndicator({
            originX: t.clientX,
            originY: t.clientY,
            knobX: t.clientX,
            knobY: t.clientY,
          });
          onUpdate({
            touchMode: true,
            touchActive: true,
            touchSteer: 0,
            touchThrottle: 0.9,
          });
        } else if (jumpIdRef.current === null) {
          // Secondary finger: swipe UP anywhere to jump while keeping your first thumb steering!
          jumpIdRef.current = t.identifier;
          jumpOriginRef.current = {
            x: t.clientX,
            y: t.clientY,
            t: now,
            jumped: false,
          };
        }
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      e.preventDefault();
      const now = performance.now();

      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];

        if (t.identifier === moveIdRef.current) {
          const orig = moveOriginRef.current;
          const dx = t.clientX - orig.x;
          const dy = t.clientY - orig.y;

          // Detect quick upward flick/swipe on primary finger for instant jump (allows repeated flicks!)
          const stepDt = Math.max(1, now - orig.lastT);
          const stepVy = (t.clientY - orig.lastY) / stepDt; // px per ms (negative = up)
          const initialSwipe = !orig.jumped && dy <= SWIPE_JUMP_DY && now - orig.t <= SWIPE_MAX_MS;
          const repeatFlick = stepVy < -0.62 && now - orig.t > 380;
          if (initialSwipe || repeatFlick) {
            orig.jumped = true;
            orig.t = now; // start cooldown timer
            triggerJumpFeedback(t.clientX, t.clientY);
          }
          orig.lastY = t.clientY;
          orig.lastT = now;

          // Clamp floating ring knob visually inside radius
          const dist = Math.hypot(dx, dy);
          const clampDist = Math.min(dist, MAX_RADIUS);
          const ang = Math.atan2(dy, dx);
          const kx = dist > 0.01 ? orig.x + Math.cos(ang) * clampDist : orig.x;
          const ky = dist > 0.01 ? orig.y + Math.sin(ang) * clampDist : orig.y;
          setIndicator({ originX: orig.x, originY: orig.y, knobX: kx, knobY: ky });

          // Smooth analog steering from finger drag direction (left = -, right = +)
          const steerRaw = Math.abs(dx) < DEAD_ZONE ? 0 : (dx - Math.sign(dx) * DEAD_ZONE) / (MAX_RADIUS - DEAD_ZONE);
          const steer = Math.max(-1, Math.min(1, steerRaw));

          // Pushing forward/higher gives full gallop sprint; neutral hold runs fast!
          const throttle = dy < -12 ? 1.0 : dy > 28 ? 0.55 : 0.9;

          onUpdate({
            touchMode: true,
            touchActive: true,
            touchSteer: steer,
            touchThrottle: throttle,
          });
        } else if (t.identifier === jumpIdRef.current) {
          const jo = jumpOriginRef.current;
          const dy = t.clientY - jo.y;
          if (!jo.jumped && dy <= SWIPE_JUMP_DY * 0.85) {
            jo.jumped = true;
            triggerJumpFeedback(t.clientX, t.clientY);
          }
        }
      }
    };

    const handleTouchEnd = (e: TouchEvent) => {
      e.preventDefault();
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier === moveIdRef.current) {
          moveIdRef.current = null;
          setIndicator(null);
          // Lift finger -> STOP immediately!
          onUpdate({
            touchMode: true,
            touchActive: false,
            touchSteer: 0,
            touchThrottle: 0,
          });
        } else if (t.identifier === jumpIdRef.current) {
          jumpIdRef.current = null;
        }
      }
    };

    el.addEventListener('touchstart', handleTouchStart, { passive: false });
    el.addEventListener('touchmove', handleTouchMove, { passive: false });
    el.addEventListener('touchend', handleTouchEnd, { passive: false });
    el.addEventListener('touchcancel', handleTouchEnd, { passive: false });

    return () => {
      el.removeEventListener('touchstart', handleTouchStart);
      el.removeEventListener('touchmove', handleTouchMove);
      el.removeEventListener('touchend', handleTouchEnd);
      el.removeEventListener('touchcancel', handleTouchEnd);
    };
  }, [active, onUpdate]);

  if (!active) return null;

  return (
    <div
      ref={padRef}
      className="absolute inset-0 z-[5] touch-none select-none"
      aria-label="منطقة التحكم باللمس"
    >
      {/* Subtle one-time gesture guide before first touch */}
      {hintVisible && (
        <div className="pointer-events-none absolute bottom-[max(2.2rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 px-4 py-2 rounded-lg bg-[#140f0a]/82 border border-[#d4a44a]/45 text-center text-xs text-[#f6e5c0] whitespace-nowrap">
          اضغط وحرّك للتوجيه · اسحب لأعلى للقفز · ارفع إصبعك للتوقف
        </div>
      )}

      {/* Floating translucent golden direction ring (only visible while pressing!) */}
      {indicator && (
        <div className="pointer-events-none fixed inset-0">
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#f2c464]/70 bg-[#140f0a]/25"
            style={{
              left: indicator.originX,
              top: indicator.originY,
              width: MAX_RADIUS * 2,
              height: MAX_RADIUS * 2,
            }}
          />
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-[#f5cb6e]/85 border-2 border-[#fff4d4] shadow-md"
            style={{
              left: indicator.knobX,
              top: indicator.knobY,
            }}
          />
        </div>
      )}

      {/* Crisp upward arrow feedback pulse on swipe-up jump */}
      {jumpBurst && (
        <div
          key={jumpBurst.id}
          className="animate-dmg-float pointer-events-none fixed -translate-x-1/2 -translate-y-1/2 text-[#ffe082] font-display text-2xl font-bold"
          style={{ left: jumpBurst.x, top: jumpBurst.y }}
        >
          ▲ قفز
        </div>
      )}
    </div>
  );
};
