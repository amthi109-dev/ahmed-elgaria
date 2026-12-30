import React, { useState } from 'react';
import { Check, Coins, Lock, Shield, User, X } from 'lucide-react';
import {
  HORSE_CATALOG,
  RIDER_CATALOG,
} from '../game/types';

interface GarageModalProps {
  coins: number;
  ownedRiders: string[];
  ownedHorses: string[];
  selectedRiderId: string;
  selectedHorseId: string;
  onPreviewRider: (id: string) => void;
  onPreviewHorse: (id: string) => void;
  onBuyRider: (id: string) => void;
  onBuyHorse: (id: string) => void;
  onClose: () => void;
}

const StatBar: React.FC<{ label: string; value: number; color: string }> = ({
  label,
  value,
  color,
}) => (
  <div className="flex items-center gap-2 text-[11px]">
    <span className="w-16 text-[#cbb896] shrink-0">{label}</span>
    <div className="flex-1 h-1.5 rounded bg-[#2c2219] overflow-hidden">
      <div
        className="h-full transition-all duration-200"
        style={{ width: `${Math.min(100, value)}%`, backgroundColor: color }}
      />
    </div>
    <span className="w-7 text-left font-mono-num text-[#efe0c2]">{value}</span>
  </div>
);

export const GarageModal: React.FC<GarageModalProps> = ({
  coins,
  ownedRiders,
  ownedHorses,
  selectedRiderId,
  selectedHorseId,
  onPreviewRider,
  onPreviewHorse,
  onBuyRider,
  onBuyHorse,
  onClose,
}) => {
  const [tab, setTab] = useState<'horses' | 'riders'>('horses');
  const [focusedHorse, setFocusedHorse] = useState<string>(selectedHorseId);
  const [focusedRider, setFocusedRider] = useState<string>(selectedRiderId);

  const handleSelectHorseCard = (id: string) => {
    setFocusedHorse(id);
    onPreviewHorse(id);
  };

  const handleSelectRiderCard = (id: string) => {
    setFocusedRider(id);
    onPreviewRider(id);
  };

  return (
    <div
      className="absolute inset-x-2 bottom-[max(0.5rem,env(safe-area-inset-bottom))] h-[54dvh] md:h-auto md:inset-x-auto md:inset-y-4 md:right-4 z-30 md:w-[min(390px,calc(100vw-2rem))] flex flex-col rounded-xl bg-[#140f0a]/92 border border-[#c99b49]/45 overflow-hidden shadow-2xl"
      dir="rtl"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-[#c99b49]/25">
        <div>
          <h2 className="font-display text-xl font-bold text-[#f7e7c0]">الإسطبل والشخصيات</h2>
          <p className="text-[11px] text-[#cbb896]">الأغلى يمنحك قدرات أعلى في السباق</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#261c10] border border-[#d4a44a]/40 text-[#f8d474] font-mono-num text-sm font-bold">
            <Coins size={14} />
            <span>{coins}</span>
          </div>
          <button
            onClick={onClose}
            aria-label="إغلاق المتجر"
            className="w-8 h-8 flex items-center justify-center rounded-md bg-[#241b13] hover:bg-[#33261b] text-[#f0dec0] cursor-pointer transition-colors"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="grid grid-cols-2 gap-1.5 p-2.5 bg-[#0f0b07]/70 border-b border-[#c99b49]/20">
        <button
          onClick={() => setTab('horses')}
          className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-sm font-bold transition-colors cursor-pointer ${
            tab === 'horses'
              ? 'bg-[#d4a44a] text-[#18120a]'
              : 'bg-[#211911] text-[#e5d3b5] hover:bg-[#2e2318]'
          }`}
        >
          <Shield size={15} />
          <span>الخيول ({HORSE_CATALOG.length})</span>
        </button>
        <button
          onClick={() => setTab('riders')}
          className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-sm font-bold transition-colors cursor-pointer ${
            tab === 'riders'
              ? 'bg-[#d4a44a] text-[#18120a]'
              : 'bg-[#211911] text-[#e5d3b5] hover:bg-[#2e2318]'
          }`}
        >
          <User size={15} />
          <span>الشخصيات ({RIDER_CATALOG.length})</span>
        </button>
      </div>

      {/* Items list */}
      <div className="scrollable-panel flex-1 overflow-y-auto p-2.5 md:p-3 space-y-2 md:space-y-2.5">
        {tab === 'horses' &&
          HORSE_CATALOG.map((horse) => {
            const owned = ownedHorses.includes(horse.id);
            const equipped = selectedHorseId === horse.id;
            const focused = focusedHorse === horse.id;
            const canAfford = coins >= horse.price;

            return (
              <div
                key={horse.id}
                onClick={() => handleSelectHorseCard(horse.id)}
                className={`rounded-lg p-3 border transition-colors cursor-pointer ${
                  focused
                    ? 'bg-[#261c12] border-[#e8bc62]'
                    : 'bg-[#1a130d]/90 border-[#c99b49]/25 hover:border-[#c99b49]/50'
                }`}
              >
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2.5">
                    <div
                      className="w-9 h-9 rounded-md border-2 shrink-0"
                      style={{
                        backgroundColor: horse.swatchPrimary,
                        borderColor: horse.swatchAccent,
                      }}
                    />
                    <div>
                      <div className="font-display font-bold text-sm text-[#f7ecd2] leading-tight">
                        {horse.name}
                      </div>
                      <div className="text-[11px] text-[#cbb896]">{horse.breed}</div>
                    </div>
                  </div>

                  {equipped ? (
                    <span className="flex items-center gap-1 text-[11px] font-bold text-[#86efac] shrink-0">
                      <Check size={13} /> مُجهّز
                    </span>
                  ) : owned ? (
                    <span className="text-[11px] text-[#e2c68c] shrink-0">مملوك</span>
                  ) : (
                    <span className="flex items-center gap-1 text-xs font-mono-num font-bold text-[#f8d474] shrink-0">
                      <Coins size={12} /> {horse.price}
                    </span>
                  )}
                </div>

                <div className="space-y-1 mb-2.5">
                  <StatBar label="السرعة" value={horse.statSpeed} color="#eab308" />
                  <StatBar label="التسارع" value={horse.statAccel} color="#f97316" />
                  <StatBar label="الطاقة" value={horse.statStamina} color="#22c55e" />
                  <StatBar label="القفز" value={horse.statJump} color="#38bdf8" />
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#c99b49]/15">
                  <span className="text-[11px] text-[#dfd0b6]">
                    طاقة قصوى {horse.maxStamina} · +{horse.speedBonus} سرعة
                  </span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onBuyHorse(horse.id);
                    }}
                    disabled={!owned && !canAfford}
                    className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      equipped
                        ? 'bg-[#1f3b28] text-[#86efac]'
                        : owned
                          ? 'bg-[#d4a44a] hover:bg-[#e5ba62] text-[#18120a]'
                          : canAfford
                            ? 'bg-[#d4a44a] hover:bg-[#e5ba62] text-[#18120a]'
                            : 'bg-[#2a2119] text-[#8c7d65] cursor-not-allowed'
                    }`}
                  >
                    {equipped ? (
                      'مُفعّل'
                    ) : owned ? (
                      'تجهيز'
                    ) : canAfford ? (
                      `شراء · ${horse.price}`
                    ) : (
                      <span className="flex items-center gap-1">
                        <Lock size={11} /> {horse.price}
                      </span>
                    )}
                  </button>
                </div>
              </div>
            );
          })}

        {tab === 'riders' &&
          RIDER_CATALOG.map((rider) => {
            const owned = ownedRiders.includes(rider.id);
            const equipped = selectedRiderId === rider.id;
            const focused = focusedRider === rider.id;
            const canAfford = coins >= rider.price;

            return (
              <div
                key={rider.id}
                onClick={() => handleSelectRiderCard(rider.id)}
                className={`rounded-lg p-3 border transition-colors cursor-pointer ${
                  focused
                    ? 'bg-[#261c12] border-[#e8bc62]'
                    : 'bg-[#1a130d]/90 border-[#c99b49]/25 hover:border-[#c99b49]/50'
                }`}
              >
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2.5">
                    <div
                      className="w-9 h-9 rounded-md border-2 shrink-0"
                      style={{
                        backgroundColor: rider.swatchPrimary,
                        borderColor: rider.swatchAccent,
                      }}
                    />
                    <div>
                      <div className="font-display font-bold text-sm text-[#f7ecd2] leading-tight">
                        {rider.name}
                      </div>
                      <div className="text-[11px] text-[#cbb896]">{rider.title}</div>
                    </div>
                  </div>

                  {equipped ? (
                    <span className="flex items-center gap-1 text-[11px] font-bold text-[#86efac] shrink-0">
                      <Check size={13} /> مُجهّز
                    </span>
                  ) : owned ? (
                    <span className="text-[11px] text-[#e2c68c] shrink-0">مملوك</span>
                  ) : (
                    <span className="flex items-center gap-1 text-xs font-mono-num font-bold text-[#f8d474] shrink-0">
                      <Coins size={12} /> {rider.price}
                    </span>
                  )}
                </div>

                <div className="space-y-1 mb-2.5">
                  <StatBar label="التحمّل" value={rider.statEndurance} color="#22c55e" />
                  <StatBar label="التحكم" value={rider.statControl} color="#38bdf8" />
                  <StatBar label="العملات" value={rider.statLuck} color="#eab308" />
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#c99b49]/15">
                  <span className="text-[11px] text-[#dfd0b6]">
                    عملات ×{rider.coinMult.toFixed(2)} · قفز +{rider.jumpBonus.toFixed(1)}
                  </span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onBuyRider(rider.id);
                    }}
                    disabled={!owned && !canAfford}
                    className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      equipped
                        ? 'bg-[#1f3b28] text-[#86efac]'
                        : owned
                          ? 'bg-[#d4a44a] hover:bg-[#e5ba62] text-[#18120a]'
                          : canAfford
                            ? 'bg-[#d4a44a] hover:bg-[#e5ba62] text-[#18120a]'
                            : 'bg-[#2a2119] text-[#8c7d65] cursor-not-allowed'
                    }`}
                  >
                    {equipped ? (
                      'مُفعّل'
                    ) : owned ? (
                      'تجهيز'
                    ) : canAfford ? (
                      `شراء · ${rider.price}`
                    ) : (
                      <span className="flex items-center gap-1">
                        <Lock size={11} /> {rider.price}
                      </span>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
      </div>

      {/* Footer note */}
      <div className="px-4 py-2.5 bg-[#0f0b07]/85 border-t border-[#c99b49]/20 text-[11px] text-[#d5c3a4] text-center">
        اضغط على أي جواد أو فارس لمعاينته مباشرة على أرض الصحراء
      </div>
    </div>
  );
};
