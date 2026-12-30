import { useState } from 'react';
import { Star, X } from 'lucide-react';
import type { Language, TripOrder } from '../types/taxi';

interface DriverRatingModalProps {
  isOpen: boolean;
  lang: Language;
  order: TripOrder | null;
  onSubmit: (orderId: string, rating: number, comment: string) => void;
  onClose: () => void;
}

const RATING_TAGS = {
  kk: [
    'Таза көлік',
    'Жылы шырайлы жүргізуші',
    'Жылдам жеттік',
    'Қауіпсіз жүргізу',
  ],
  ru: [
    'Чистая машина',
    'Вежливый водитель',
    'Быстро доехали',
    'Аккуратная езда',
  ],
};

export function DriverRatingModal({
  isOpen,
  lang,
  order,
  onSubmit,
  onClose,
}: DriverRatingModalProps) {
  const [rating, setRating] = useState(5);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [comment, setComment] = useState('');

  if (!isOpen || !order) return null;

  const isKk = lang === 'kk';
  const tags = RATING_TAGS[lang];

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleSubmit = () => {
    const combinedComment = [selectedTags.join(', '), comment.trim()]
      .filter(Boolean)
      .join(' · ');
    onSubmit(order.id, rating, combinedComment);
    setRating(5);
    setSelectedTags([]);
    setComment('');
  };

  return (
    <div
      className="animate-fade-in fixed inset-0 z-[720] flex items-end justify-center bg-[#0F1B24]/50 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="animate-slide-up w-full max-w-[420px] rounded-t-3xl bg-white p-5 pb-safe shadow-[0_-12px_40px_rgba(15,27,36,0.2)] sm:rounded-3xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-[19px] font-extrabold text-[#0F1B24]">
              {isKk ? 'Жүргізушіні бағалаңыз' : 'Оцените водителя'}
            </h2>
            <p className="mt-0.5 text-[13px] font-medium text-gray-500">
              {order.driver?.name
                ? `${order.driver.name}${order.driver.carModel ? ` · ${order.driver.carModel}` : ''}`
                : isKk
                  ? 'Сауран таксиді пайдаланғаныңызға рақмет!'
                  : 'Спасибо, что используете Сауран такси!'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isKk ? 'Жабу' : 'Закрыть'}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F0F4F0] text-gray-500 transition hover:bg-[#E2E8E2] hover:text-[#0F1B24]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 5-star selector */}
        <div className="mt-5 flex items-center justify-center gap-2">
          {[1, 2, 3, 4, 5].map((star) => {
            const active = star <= rating;
            return (
              <button
                key={star}
                type="button"
                onClick={() => setRating(star)}
                aria-label={`${star}`}
                className="p-1 transition active:scale-90"
              >
                <Star
                  className={`h-10 w-10 transition ${
                    active
                      ? 'fill-[#60B45A] text-[#60B45A]'
                      : 'fill-gray-100 text-gray-300'
                  }`}
                  strokeWidth={1.8}
                />
              </button>
            );
          })}
        </div>

        <div className="mt-2 text-center text-[13px] font-bold text-[#367532]">
          {rating === 5
            ? isKk
              ? 'Өте жақсы!'
              : 'Отлично!'
            : rating === 4
              ? isKk
                ? 'Жақсы'
                : 'Хорошо'
              : rating === 3
                ? isKk
                  ? 'Орташа'
                  : 'Нормально'
                : rating === 2
                  ? isKk
                    ? 'Нашар'
                    : 'Плохо'
                  : isKk
                    ? 'Өте нашар'
                    : 'Очень плохо'}
        </div>

        {/* Quick praise chips */}
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {tags.map((tag) => {
            const isSelected = selectedTags.includes(tag);
            return (
              <button
                key={tag}
                type="button"
                onClick={() => toggleTag(tag)}
                className={`rounded-full border px-3 py-1.5 text-[12px] font-semibold transition ${
                  isSelected
                    ? 'border-[#60B45A] bg-[#EEF8ED] text-[#367532]'
                    : 'border-[#E2E8E2] bg-white text-gray-600 hover:bg-[#F6F9F6]'
                }`}
              >
                {tag}
              </button>
            );
          })}
        </div>

        {/* Optional comment */}
        <textarea
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          rows={2}
          placeholder={
            isKk ? 'Пікір қалдыру (міндетті емес)...' : 'Оставить комментарий (необязательно)...'
          }
          className="mt-4 w-full resize-none rounded-2xl border border-[#E2E8E2] bg-[#F6F9F6] px-3.5 py-2.5 text-[14px] text-[#0F1B24] placeholder:text-gray-400 focus:border-[#60B45A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#60B45A]/20"
        />

        <div className="mt-4 flex gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-2xl bg-[#F0F4F0] py-3.5 text-[14px] font-bold text-gray-600 transition hover:bg-[#E2E8E2] active:scale-[0.98]"
          >
            {isKk ? 'Өткізіп жіберу' : 'Пропустить'}
          </button>
          <button
            id="btn-submit-rating"
            type="button"
            onClick={handleSubmit}
            className="flex-[1.6] rounded-2xl bg-[#60B45A] py-3.5 text-[14px] font-extrabold text-white shadow-[0_8px_20px_rgba(96,180,90,0.28)] transition hover:bg-[#367532] active:scale-[0.98]"
          >
            {isKk ? 'Жіберу' : 'Отправить'}
          </button>
        </div>
      </div>
    </div>
  );
}
