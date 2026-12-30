import { useEffect, useRef, useState } from 'react';
import { Lock, MessageCircle, Send, X } from 'lucide-react';
import { TRANSLATIONS } from '../i18n/translations';
import type { ChatSenderRole, Language, OrderMessage, OrderStatus } from '../types/taxi';

interface OrderChatSheetProps {
  isOpen: boolean;
  lang: Language;
  role: ChatSenderRole;
  orderId: string;
  orderStatus: OrderStatus;
  peerName: string;
  messages: OrderMessage[];
  onClose: () => void;
  onSend: (text: string) => Promise<void>;
}

export function OrderChatSheet({
  isOpen,
  lang,
  role,
  orderId,
  orderStatus,
  peerName,
  messages,
  onClose,
  onSend,
}: OrderChatSheetProps) {
  const t = TRANSLATIONS[lang];
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const isClosed = orderStatus === 'completed' || orderStatus === 'cancelled';
  const quickReplies =
    role === 'passenger' ? t.chatQuickPassenger : t.chatQuickDriver;

  useEffect(() => {
    if (isOpen) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [isOpen, messages.length]);

  if (!isOpen) return null;

  const handleSubmit = async (raw?: string) => {
    const content = (raw ?? text).trim();
    if (!content || sending || isClosed) return;
    setSending(true);
    try {
      await onSend(content);
      if (raw === undefined) setText('');
    } finally {
      setSending(false);
    }
  };

  const formatTime = (iso: string) => {
    try {
      return new Date(iso).toLocaleTimeString(lang === 'kk' ? 'kk-KZ' : 'ru-RU', {
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return '';
    }
  };

  return (
    <div
      className="animate-fade-in fixed inset-0 z-[820] flex items-end justify-center bg-[#0F1B24]/45 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="animate-sheet-up flex h-[78vh] w-full max-w-lg flex-col overflow-hidden rounded-t-[28px] bg-white shadow-[0_-14px_40px_rgba(15,27,36,0.26)]"
      >
        {/* Chat header */}
        <div className="flex items-center justify-between border-b border-[#EAEFEA] px-4 py-3.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#EEF8ED] text-[#367532]">
              <MessageCircle className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <div className="truncate text-[15px] font-extrabold text-[#0F1B24]">
                {peerName || t.chatTitle}
              </div>
              <div className="text-[11px] font-semibold text-[#367532]">
                {t.chatTitle} · #{orderId.slice(-4).toUpperCase()}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F0F4F0] text-gray-600 transition hover:bg-[#E2E8E2]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Messages list */}
        <div className="flex-1 space-y-2.5 overflow-y-auto bg-[#F6F9F6] p-4">
          {messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <MessageCircle className="h-10 w-10 text-gray-300" />
              <p className="mt-2 max-w-[240px] text-[13px] font-medium text-gray-400">
                {t.chatEmpty}
              </p>
            </div>
          ) : (
            messages.map((msg) => {
              const isMine = msg.senderRole === role;
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[82%] rounded-2xl px-3.5 py-2 text-[14px] font-medium leading-snug shadow-sm ${
                      isMine
                        ? 'rounded-br-md bg-[#60B45A] text-white'
                        : 'rounded-bl-md bg-white text-[#0F1B24] ring-1 ring-black/5'
                    }`}
                  >
                    <div>{msg.message}</div>
                    <div
                      className={`mt-1 text-right text-[10px] font-semibold ${
                        isMine ? 'text-white/80' : 'text-gray-400'
                      }`}
                    >
                      {formatTime(msg.createdAt)}
                    </div>
                  </div>
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>

        {/* Footer: Quick chips + Input (or locked closed banner) */}
        <div className="border-t border-[#EAEFEA] bg-white p-3 pb-safe">
          {isClosed ? (
            <div className="flex items-center justify-center gap-2 rounded-2xl bg-[#F0F4F0] px-4 py-3 text-[13px] font-bold text-gray-500">
              <Lock className="h-4 w-4 shrink-0" />
              <span>{t.chatClosedBanner}</span>
            </div>
          ) : (
            <div className="space-y-2.5">
              {/* Quick one-tap replies */}
              <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
                {quickReplies.map((reply) => (
                  <button
                    key={reply}
                    type="button"
                    disabled={sending}
                    onClick={() => handleSubmit(reply)}
                    className="shrink-0 rounded-full bg-[#EEF8ED] px-3 py-1.5 text-[12px] font-bold text-[#367532] transition hover:bg-[#DFF2DC] active:scale-95 disabled:opacity-60"
                  >
                    {reply}
                  </button>
                ))}
              </div>

              {/* Message input row */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleSubmit();
                }}
                className="flex items-center gap-2"
              >
                <input
                  id="input-chat-message"
                  type="text"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder={t.chatPlaceholder}
                  autoComplete="off"
                  className="h-11 min-w-0 flex-1 rounded-2xl border border-[#E2E8E2] bg-[#F6F9F6] px-3.5 text-[14px] font-medium text-[#0F1B24] placeholder:text-gray-400 focus:border-[#60B45A] focus:bg-white focus:outline-none"
                />
                <button
                  id="btn-chat-send"
                  type="submit"
                  disabled={!text.trim() || sending}
                  aria-label={t.chatSend}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#60B45A] text-white shadow-sm transition hover:bg-[#367532] active:scale-95 disabled:opacity-45"
                >
                  <Send className="h-4 w-4" />
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
