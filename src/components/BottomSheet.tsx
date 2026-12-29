import { useEffect, useRef, type ReactNode } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

export type SheetSnap = 'collapsed' | 'default' | 'expanded';

interface BottomSheetProps {
  children: ReactNode;
  collapsedContent?: ReactNode;
  snap: SheetSnap;
  onSnapChange: (snap: SheetSnap) => void;
  onHeightChange: (heightPx: number) => void;
  expandLabel: string;
  collapseLabel: string;
}

/**
 * Выдвижная нижняя карточка в стиле Яндекс Go с 3 состояниями:
 * - collapsed: компактная полоска (~88px), чтобы свободно смотреть и двигать карту
 * - default: стандартная карточка заказа
 * - expanded: развёрнутая шторка для поиска адреса
 */
export function BottomSheet({
  children,
  collapsedContent,
  snap,
  onSnapChange,
  onHeightChange,
  expandLabel,
  collapseLabel,
}: BottomSheetProps) {
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const startYRef = useRef<number | null>(null);
  const didSwipeRef = useRef<boolean>(false);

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
  }, [onHeightChange, snap]);

  const handleTouchStart = (e: React.TouchEvent) => {
    startYRef.current = e.touches[0].clientY;
    didSwipeRef.current = false;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (startYRef.current === null) return;
    const deltaY = e.changedTouches[0].clientY - startYRef.current;
    startYRef.current = null;

    if (deltaY > 30) {
      didSwipeRef.current = true;
      if (snap === 'expanded') onSnapChange('default');
      else if (snap === 'default') onSnapChange('collapsed');
    } else if (deltaY < -30) {
      didSwipeRef.current = true;
      if (snap === 'collapsed') onSnapChange('default');
      else if (snap === 'default') onSnapChange('expanded');
    }
  };

  const handleTapToggle = () => {
    if (didSwipeRef.current) {
      didSwipeRef.current = false;
      return;
    }
    if (snap === 'collapsed') onSnapChange('default');
    else onSnapChange('collapsed');
  };

  const isCollapsed = snap === 'collapsed';
  const isExpanded = snap === 'expanded';

  return (
    <section
      ref={sheetRef}
      aria-label="Booking sheet"
      className="animate-sheet-up fixed inset-x-0 bottom-0 z-[480] mx-auto w-full max-w-xl rounded-t-[28px] bg-white shadow-[0_-10px_40px_rgba(17,24,39,0.14)] ring-1 ring-black/5 transition-[max-height] duration-300"
      style={{
        maxHeight: isCollapsed ? '104px' : isExpanded ? '84vh' : '72vh',
      }}
    >
      {/* Drag handle (large touch target for mobile) */}
      <div
        id="btn-sheet-handle"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        onClick={handleTapToggle}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleTapToggle();
          }
        }}
        aria-label={isCollapsed ? expandLabel : collapseLabel}
        className="flex cursor-pointer flex-col items-center justify-center pb-1 pt-2.5 select-none"
      >
        <span className="h-1.5 w-11 rounded-full bg-gray-300 transition hover:bg-[#10B981]" />
        <span className="mt-0.5 text-gray-400">
          {isCollapsed ? (
            <ChevronUp className="h-4 w-4 text-[#10B981]" />
          ) : (
            <ChevronDown className="h-4 w-4" />
          )}
        </span>
      </div>

      {/* Body */}
      {isCollapsed && collapsedContent ? (
        <div
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          className="px-4 pb-safe"
        >
          {collapsedContent}
        </div>
      ) : (
        <div
          className="no-scrollbar overflow-y-auto px-4 pb-safe"
          style={{
            maxHeight: isExpanded ? 'calc(84vh - 36px)' : 'calc(72vh - 36px)',
          }}
        >
          {children}
        </div>
      )}
    </section>
  );
}
