import React from 'react';
import { MinimapEntity, WORLD_HALF_X } from '../game/types';

interface MinimapProps {
  playerX: number;
  playerZ: number;
  playerA: number;
  stormZ: number;
  startZ: number;
  finishZ: number;
  entities: MinimapEntity[];
}

const W = 92;
const H = 148;
const X_SPAN = 340;

export const Minimap: React.FC<MinimapProps> = ({
  playerX,
  playerZ,
  playerA,
  stormZ,
  startZ,
  finishZ,
  entities,
}) => {
  const zMin = finishZ - 50;
  const zMax = startZ + 120;
  const toX = (x: number) => W / 2 + ((x - WORLD_HALF_X) / X_SPAN) * (W / 2 - 8);
  const toY = (z: number) => 12 + ((z - zMin) / Math.max(1, zMax - zMin)) * (H - 24);

  const px = Math.max(8, Math.min(W - 8, toX(playerX)));
  const py = Math.max(10, Math.min(H - 10, toY(playerZ)));
  const stormY = Math.max(0, Math.min(H, toY(stormZ)));
  const headingDeg = (playerA * 180) / Math.PI + 90;

  return (
    <div
      className="relative rounded-lg bg-[#15100b]/85 border border-[#c99b49]/40 overflow-hidden"
      style={{ width: W, height: H }}
      aria-label="خريطة المسار"
    >
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
        {/* Central trail hint */}
        <line
          x1={W / 2}
          y1={toY(finishZ)}
          x2={W / 2}
          y2={toY(startZ)}
          stroke="rgba(212,164,74,0.24)"
          strokeWidth="2"
          strokeDasharray="4 4"
        />

        {/* Course entities */}
        {entities.map((ent, idx) => {
          const ex = toX(ent.x);
          const ey = toY(ent.z);
          if (ent.kind === 'oasis') {
            return <circle key={idx} cx={ex} cy={ey} r={4.2} fill="rgba(45,180,192,0.82)" />;
          }
          if (ent.kind === 'checkpoint') {
            return (
              <rect
                key={idx}
                x={ex - 5}
                y={ey - 1.6}
                width={10}
                height={3.2}
                rx={1}
                fill="#c99b49"
                opacity={0.78}
              />
            );
          }
          if (ent.kind === 'boost') {
            return <circle key={idx} cx={ex} cy={ey} r={2.3} fill="#fde047" />;
          }
          if (ent.kind === 'finish') {
            return (
              <g key={idx}>
                <circle cx={ex} cy={ey} r={6.5} fill="none" stroke="#ffd166" strokeWidth="1.8" />
                <circle cx={ex} cy={ey} r={2.6} fill="#ffd166" />
              </g>
            );
          }
          return null;
        })}

        {/* Advancing sandstorm wall zone from South */}
        <rect
          x={0}
          y={stormY}
          width={W}
          height={Math.max(0, H - stormY)}
          fill="rgba(186, 98, 42, 0.56)"
        />
        <line x1={0} y1={stormY} x2={W} y2={stormY} stroke="#f59e0b" strokeWidth="2" />

        {/* Player heading marker */}
        <g transform={`translate(${px}, ${py}) rotate(${headingDeg})`}>
          <polygon points="0,-6 4,4.5 0,2.2 -4,4.5" fill="#fff5df" stroke="#18120a" strokeWidth="1" />
        </g>

        {/* North label */}
        <text
          x={W / 2}
          y={10}
          textAnchor="middle"
          fill="#e2be76"
          fontSize="8.5"
          fontFamily="Tajawal, sans-serif"
          fontWeight="700"
        >
          النهاية
        </text>
      </svg>
    </div>
  );
};
