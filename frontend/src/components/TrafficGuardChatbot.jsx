import { useState } from 'react';
import { MessageSquare, Send, X, Bot, ShieldCheck } from 'lucide-react';
import api from '../services/api';

const QUICK_PROMPTS = [
  'How do I report a traffic violation?',
  'How do I pay my e-challan?',
  'How do I download a PDF receipt?',
  'How do I raise a dispute?',
];

export default function TrafficGuardChatbot() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content:
        'Hello! I am **TrafficGuard Assistant**. Ask me how to report violations, track report status, pay challans, download PDF receipts, or raise disputes.',
    },
  ]);

  const sendMessage = async (textToSend) => {
    const query = (textToSend ?? input).trim();
    if (!query || loading) return;

    const updatedHistory = [...messages, { role: 'user', content: query }];
    setMessages(updatedHistory);
    setInput('');
    setLoading(true);

    try {
      const { data } = await api.post('/ai/chat', {
        message: query,
        history: updatedHistory.slice(-6),
      });
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: data.reply || 'Unable to process query.' },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: 'TrafficGuard Assistant is temporarily unavailable. Please try again.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="no-print fixed bottom-5 right-5 z-50">
      {open ? (
        <div className="w-80 sm:w-96 rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden flex flex-col max-h-[520px]">
          <div className="bg-[#14213D] px-4 py-3 text-white flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#F97316] text-white">
                <Bot className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs font-extrabold">TrafficGuard Assistant</p>
                <p className="text-[10px] text-slate-300 flex items-center gap-1">
                  <ShieldCheck className="h-3 w-3 text-emerald-400" /> Privacy-Protected AI Guide
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-lg p-1 text-slate-300 hover:bg-white/10 hover:text-white"
              aria-label="Close Assistant"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-[#F4F7FB]">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs whitespace-pre-line leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-[#14213D] text-white rounded-br-sm'
                      : 'bg-white text-slate-700 border border-slate-200 rounded-bl-sm shadow-sm'
                  }`}
                >
                  {m.content}
                </div>
              </div>
            ))}
            {loading && (
              <div className="text-[11px] text-slate-500 italic">Assistant is typing...</div>
            )}
          </div>

          <div className="border-t border-slate-100 bg-white px-3 py-2 flex flex-wrap gap-1.5">
            {QUICK_PROMPTS.map((qp) => (
              <button
                key={qp}
                type="button"
                onClick={() => sendMessage(qp)}
                className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[10px] font-semibold text-[#14213D] hover:bg-blue-50 hover:border-blue-300"
              >
                {qp}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="border-t border-slate-200 bg-white p-2.5 flex items-center gap-2"
          >
            <input
              type="text"
              className="input-field text-xs py-2"
              placeholder="Ask TrafficGuard Assistant..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="btn-primary px-3 py-2 text-xs shrink-0"
              aria-label="Send message"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex items-center gap-2 rounded-full bg-[#14213D] px-4 py-3 text-xs font-bold text-white shadow-xl hover:bg-[#1E3A8A] transition"
        >
          <MessageSquare className="h-4 w-4 text-[#F97316]" />
          <span>TrafficGuard AI Help</span>
        </button>
      )}
    </div>
  );
}
