import { useEffect, useRef, useState } from 'react';
import { Bot, Loader2, Send, Sparkles, X } from 'lucide-react';
import { getErrorMessage } from '@/src/services/api';
import { dashboardService } from '@/src/services/dashboard.service';
import type { AssistantMessage } from '@/src/types';

const SUGGESTED_QUESTIONS = [
  'Phòng nào chưa đóng tiền?',
  'Phòng nào điện tăng >30%?',
  'Hợp đồng nào sắp hết hạn?',
  'Lợi nhuận 6 tháng gần nhất?',
];

function createMessage(role: AssistantMessage['role'], content: string): AssistantMessage {
  return {
    id: `${role}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    role,
    content,
    timestamp: new Date().toISOString(),
  };
}

export function AiChatWidget() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const [input, setInput] = useState('');
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [open, messages, asking]);

  const handleAsk = async (rawQuestion?: string) => {
    const trimmed = (rawQuestion ?? input).trim();
    if (!trimmed || asking) return;

    setError(null);
    setMessages((prev) => [...prev, createMessage('user', trimmed)]);
    setInput('');
    setAsking(true);

    try {
      const response = await dashboardService.askAssistant({ question: trimmed });
      setMessages((prev) => [...prev, createMessage('assistant', response.answer)]);
    } catch (err) {
      setError(getErrorMessage(err, 'Không thể gửi câu hỏi tới trợ lý AI.'));
    } finally {
      setAsking(false);
    }
  };

  return (
    <div className="print:hidden">
      {open && (
        <section
          aria-label="Trợ lý AI"
          className="fixed bottom-24 left-4 right-4 z-50 flex h-[min(560px,calc(100dvh-8rem))] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl sm:left-auto sm:right-6 sm:w-[380px]"
        >
          <header className="flex items-center justify-between gap-3 border-b border-slate-200 bg-gradient-to-r from-emerald-600 to-teal-600 px-4 py-3 text-white">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/15">
                <Bot className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h2 className="truncate text-sm font-semibold">Trợ lý AI</h2>
                <p className="truncate text-[11px] text-emerald-50/90">
                  Phân tích dữ liệu thật từ hệ thống
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-full p-1.5 text-white/90 transition-colors hover:bg-white/15 hover:text-white"
              aria-label="Đóng trợ lý AI"
            >
              <X className="h-4 w-4" />
            </button>
          </header>

          <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto bg-slate-50 px-4 py-4">
            {messages.length === 0 ? (
              <div className="space-y-3">
                <div className="flex items-start gap-2.5">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                    <Sparkles className="h-4 w-4" />
                  </div>
                  <div className="rounded-2xl rounded-tl-sm border border-slate-200 bg-white px-3.5 py-2.5 text-sm leading-relaxed text-slate-700 shadow-sm">
                    Xin chào! Tôi có thể hỗ trợ bạn về doanh thu, công nợ, phòng trống, hợp đồng
                    sắp hết hạn và cảnh báo điện nước.
                  </div>
                </div>
                <div>
                  <p className="mb-2 text-xs font-medium text-slate-500">Gợi ý câu hỏi nhanh:</p>
                  <div className="flex flex-wrap gap-2">
                    {SUGGESTED_QUESTIONS.map((item) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() => void handleAsk(item)}
                        disabled={asking}
                        className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-left text-xs text-slate-700 transition-colors hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800 disabled:opacity-50"
                      >
                        {item}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] whitespace-pre-line rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed shadow-sm ${
                      msg.role === 'user'
                        ? 'rounded-br-sm bg-emerald-600 text-white'
                        : 'rounded-tl-sm border border-slate-200 bg-white text-slate-800'
                    }`}
                  >
                    {msg.content}
                  </div>
                </div>
              ))
            )}

            {asking && (
              <div className="flex justify-start">
                <div className="flex items-center gap-2 rounded-2xl rounded-tl-sm border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-500 shadow-sm">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-600" />
                  Đang suy nghĩ...
                </div>
              </div>
            )}
          </div>

          {error && (
            <div className="border-t border-red-100 bg-red-50 px-4 py-2 text-xs text-red-700">
              {error}
            </div>
          )}

          <form
            onSubmit={(event) => {
              event.preventDefault();
              void handleAsk();
            }}
            className="flex items-center gap-2 border-t border-slate-200 bg-white px-3 py-3"
          >
            <input
              type="text"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Nhập câu hỏi..."
              aria-label="Nhập câu hỏi cho trợ lý AI"
              className="min-w-0 flex-1 rounded-full border border-slate-300 bg-slate-50 px-4 py-2 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-500/15"
            />
            <button
              type="submit"
              disabled={asking || !input.trim()}
              aria-label="Gửi câu hỏi"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {asking ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            </button>
          </form>
        </section>
      )}

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={open ? 'Đóng trợ lý AI' : 'Mở trợ lý AI'}
        aria-expanded={open}
        className="fixed bottom-6 right-6 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-600 text-white shadow-lg shadow-emerald-600/30 transition-all duration-200 hover:-translate-y-0.5 hover:bg-emerald-700 hover:shadow-xl focus:outline-none focus:ring-4 focus:ring-emerald-500/30"
      >
        {open ? <X className="h-6 w-6" /> : <Bot className="h-6 w-6" />}
        {!open && (
          <span className="absolute right-0.5 top-0.5 flex h-3 w-3">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-300 opacity-70" />
            <span className="relative inline-flex h-3 w-3 rounded-full border-2 border-emerald-600 bg-amber-300" />
          </span>
        )}
      </button>
    </div>
  );
}
