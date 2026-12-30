import React, { useState } from 'react';
import { Download, WifiOff } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        onClick={install}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#281e12]/90 hover:bg-[#382917] border border-[#d4a44a]/50 text-[#f8d474] text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
      >
        <Download size={14} />
        <span>تثبيت بدون نت</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          onClick={() => setShowIOSGuide(true)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#281e12]/90 hover:bg-[#382917] border border-[#d4a44a]/50 text-[#f8d474] text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
        >
          <Download size={14} />
          <span>تثبيت</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0d0a07]/75 p-4" dir="rtl">
            <div className="w-full max-w-sm rounded-xl bg-[#19130d] border border-[#d4a44a]/55 p-6 text-center shadow-2xl">
              <h3 className="font-display text-xl font-bold text-[#f7e7c0] mb-2">
                تثبيت اللعبة للعمل بدون إنترنت
              </h3>
              <p className="text-sm text-[#e0d0b4] leading-relaxed mb-5">
                1. اضغط على زر <strong>مشاركة (Share)</strong> أسفل Safari.
                <br />
                2. اختر <strong>إضافة إلى الشاشة الرئيسية (Add to Home Screen)</strong>.
              </p>
              <button
                onClick={() => setShowIOSGuide(false)}
                className="w-full py-2.5 rounded-lg bg-[#d4a44a] hover:bg-[#e5ba62] text-[#18120a] font-bold cursor-pointer"
              >
                حسناً
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineBadge: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="pointer-events-none flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#1f1912]/90 border border-[#d4a44a]/45 text-[#f6d682] text-[11px] font-bold whitespace-nowrap">
      <WifiOff size={13} />
      <span>وضع بدون نت</span>
    </div>
  );
};
