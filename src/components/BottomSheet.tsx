import { useEffect, useRef, type ReactNode } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

interface BottomSheetProps {
  children: ReactNode;
  isExpanded: boolean;
  onToggleExpand: () => void;
  onHeightChange: (heightPx: number) => void;
  expandLabel: string;
  collapseLabel: string;
}

/**
 * Выдвижная нижняя карточка в стиле Яндекс Go с мягкими тенями,
 * поддержкой свайпа по ручке и автоизмерением высоты для точной центровки булавки на карте.
 */
export function BottomSheet({
  children,
  isExpanded,
  onToggleExpand,
  onHeightChange,
  expandLabel,
  collapseLabel,
}: BottomSheetProps) {
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const startYRef = useRef<number | null>(null);

  useEffect(() => {
    const el = sheetRef.current;
    if (!el) return;

    const report = () => {
      onHeightChange(Math.round(el.getBoundingClientRect().height));
    };

    report();
    const observer = new ResizeObserver(report);
    observer.observe(el);
    window.addEventListener('resize', report);

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', report);
    };
  }, [onHeightChange]);

  const handleTouchStart = (e: React.TouchEvent) => {
    startYRef.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (startYRef.current === null) return;
    const deltaY = e.changedTouches[0].clientY - startYRef.current;
    startYRef.current = null;

    if (deltaY < -35 && !isExpanded) {
      onToggleExpand();
    } else if (deltaY > 35 && isExpanded) {
      onToggleExpand();
    }
  };

  return (
    <section
      ref={sheetRef}
      aria-label="Booking sheet"
      className="animate-sheet-up fixed inset-x-0 bottom-0 z-[480] mx-auto w-full max-w-xl rounded-t-[28px] bg-white shadow-[0_-10px_40px_rgba(17,24,39,0.14)] ring-1 ring-black/5 transition-[max-height] duration-300"
      style={{
        maxHeight: isExpanded ? '84vh' : '72vh',
      }}
    >
      {/* Drag handle */}
      <div
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        onClick={onToggleExpand}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onToggleExpand();
          }
        }}
        aria-label={isExpanded ? collapseLabel : expandLabel}
        className="flex cursor-pointer flex-col items-center justify-center pb-0.5 pt-2 select-none"
      >
        <span className="h-1 w-10 rounded-full bg-gray-200 transition hover:bg-gray-300" />
        <span className="mt-0.5 text-gray-300">
          {isExpanded ? (
            <ChevronDown className="h-3.5 w-3.5" />
          ) : (
            <ChevronUp className="h-3.5 w-3.5" />
          )}
        </span>
      </div>

      {/* Scrollable sheet body */}
      <div
        className="no-scrollbar overflow-y-auto px-4 pb-safe"
        style={{
          maxHeight: isExpanded ? 'calc(84vh - 30px)' : 'calc(72vh - 30px)',
        }}
      >
        {children}
      </div>
    </section>
  );
}
