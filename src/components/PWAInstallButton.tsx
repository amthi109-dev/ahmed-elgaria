import React, { useState } from 'react';
import { Download, WifiOff } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (isInstallable) {
      const ok = await install();
      if (!ok) setShowGuide(true);
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        onClick={handleClick}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#281e12]/90 hover:bg-[#382917] border border-[#d4a44a]/50 text-[#f8d474] text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
      >
        <Download size={14} />
        <span>تثبيت بدون نت</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0d0a07]/78 p-4"
          dir="rtl"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-xl bg-[#19130d] border border-[#d4a44a]/55 p-6 text-center shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display text-xl font-bold text-[#f7e7c0] mb-2">
              تشغيل اللعبة بدون إنترنت
            </h3>
            <p className="text-xs text-[#cbb896] mb-4 leading-relaxed">
              لا يعمل التثبيت أو وضع عدم الاتصال داخل إطار المعاينة؛ افتح رابط اللعبة المباشر في المتصفح ثم:
            </p>
            {isIOS ? (
              <p className="text-sm text-[#e8d9be] leading-relaxed mb-5 text-right bg-[#120e0a] border border-[#c99b49]/25 rounded-lg p-3.5">
                1. افتح رابط اللعبة في <strong>Safari</strong>.
                <br />
                2. اضغط زر <strong>مشاركة (Share)</strong> أسفل الشاشة.
                <br />
                3. اختر <strong>إضافة إلى الشاشة الرئيسية</strong>.
              </p>
            ) : (
              <p className="text-sm text-[#e8d9be] leading-relaxed mb-5 text-right bg-[#120e0a] border border-[#c99b49]/25 rounded-lg p-3.5">
                1. افتح رابط اللعبة في <strong>Chrome</strong> في صفحة مستقلة.
                <br />
                2. اضغط القائمة <strong>⋮</strong> ثم اختر <strong>تثبيت التطبيق</strong> أو <strong>إضافة إلى الشاشة الرئيسية</strong>.
                <br />
                3. بعد فتحها مرة واحدة بالنت ستعمل لاحقاً بدون إنترنت.
              </p>
            )}
            <button
              onClick={() => setShowGuide(false)}
              className="w-full py-2.5 rounded-lg bg-[#d4a44a] hover:bg-[#e5ba62] text-[#18120a] font-bold cursor-pointer"
            >
              فهمت
            </button>
          </div>
        </div>
      )}
    </>
  );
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
