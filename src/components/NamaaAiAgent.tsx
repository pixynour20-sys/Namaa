import React, { useState, useRef, useEffect } from 'react';
import {
  Sparkles,
  Send,
  RotateCcw,
  ArrowUpRight,
  CheckCircle2,
  LifeBuoy,
  Loader2,
  AlertCircle,
  Minimize2,
} from 'lucide-react';
import { useApp, PageRoute } from '../context/AppContext.tsx';
import type {
  AiCardItem,
  AiNavigationDirective,
  AiNeedDraft,
  AiPendingAction,
  AiSurplusDraft,
  AiChatResponse,
  SupportTicket,
} from '../shared/types.ts';

interface ChatThreadMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  cards?: AiCardItem[];
  navigations?: AiNavigationDirective[];
  pendingActions?: AiPendingAction[];
  surplusDraft?: AiSurplusDraft | null;
  needDraft?: AiNeedDraft | null;
  isError?: boolean;
  errorCode?: string;
}

const WELCOME_AR =
  'أهلًا بك في نَماء 🌱 أنا مساعدك الذكي، موجود لمساعدتك في استخدام المنصة، والعثور على فرص الخير، ونشر فائض الطعام، ومتابعة طلباتك. اسألني بأي طريقة تحب، وسأرشدك خطوة بخطوة.';

const WELCOME_EN =
  "Welcome to NAMAA 🌱 I'm your smart AI assistant, here to help you navigate the platform, discover rescue opportunities, publish surplus food, and track your orders. Ask me in your own words and I'll guide you step by step.";

const QUICK_SUGGESTIONS_AR = [
  'كيف أستخدم نَماء؟',
  'أريد التبرع بوجبة.',
  'أريد نشر فائض طعام.',
  'أبحث عن جمعية.',
  'أريد معرفة احتياجات اليوم.',
  'أين وصل طلبي؟',
];

const QUICK_SUGGESTIONS_EN = [
  'How do I use NAMAA?',
  'I want to donate a meal.',
  'I want to publish surplus food.',
  'Find a verified charity.',
  "Show today's charity needs.",
  'Where is my order?',
];

export function NamaaAiAgent() {
  const {
    lang,
    user,
    page,
    navigate,
    apiFetch,
    notifyToast,
    setAiSurplusDraft,
    setAiNeedDraft,
  } = useApp();

  const [isOpen, setIsOpen] = useState(false);
  const [navigatedFromChat, setNavigatedFromChat] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [executingActionId, setExecutingActionId] = useState<string | null>(null);
  const [completedActionIds, setCompletedActionIds] = useState<Record<string, boolean>>({});
  const [dismissedActionIds, setDismissedActionIds] = useState<Record<string, boolean>>({});

  // Support escalation modal/panel inside widget
  const [showSupportForm, setShowSupportForm] = useState(false);
  const [supportSubject, setSupportSubject] = useState('');
  const [supportMessage, setSupportMessage] = useState('');
  const [supportName, setSupportName] = useState('');
  const [supportEmail, setSupportEmail] = useState('');
  const [submittingSupport, setSubmittingSupport] = useState(false);

  const [messages, setMessages] = useState<ChatThreadMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: lang === 'ar' ? WELCOME_AR : WELCOME_EN,
    },
  ]);

  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Keep welcome message aligned with active UI language when thread only has welcome
  useEffect(() => {
    setMessages((prev) => {
      if (prev.length === 1 && prev[0].id === 'welcome') {
        return [{ ...prev[0], text: lang === 'ar' ? WELCOME_AR : WELCOME_EN }];
      }
      return prev;
    });
  }, [lang]);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
    }
  }, [messages, isOpen, sending, showSupportForm]);

  const roleBadgeLabel = (() => {
    if (!user) return lang === 'ar' ? 'زائر' : 'Guest';
    const map: Record<string, { ar: string; en: string }> = {
      donor: { ar: 'جهة مانحة', en: 'Donor' },
      beneficiary: { ar: 'جمعية مستفيدة', en: 'Charity' },
      volunteer: { ar: 'متطوع سفير', en: 'Volunteer' },
      admin: { ar: 'إدارة المنصة', en: 'Admin' },
    };
    return map[user.role]?.[lang] || user.role;
  })();

  const handleNavigateFromChat = (
    route: string,
    param?: string | null,
    surplusDraft?: AiSurplusDraft | null,
    needDraft?: AiNeedDraft | null
  ) => {
    if (surplusDraft && route === 'add-food') {
      setAiSurplusDraft(surplusDraft);
    }
    if (needDraft && route === 'todays-needs') {
      setAiNeedDraft(needDraft);
    }
    setNavigatedFromChat(true);
    setIsOpen(false);
    navigate(route as PageRoute, param || null);
  };

  const resetChat = () => {
    setMessages([
      {
        id: 'welcome',
        role: 'assistant',
        text: lang === 'ar' ? WELCOME_AR : WELCOME_EN,
      },
    ]);
    setCompletedActionIds({});
    setDismissedActionIds({});
    setShowSupportForm(false);
    setNavigatedFromChat(false);
  };

  const sendMessage = async (textToSend?: string) => {
    const trimmed = (textToSend ?? input).trim();
    if (!trimmed || sending) return;

    const userMsg: ChatThreadMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    if (!textToSend) setInput('');
    setSending(true);
    setShowSupportForm(false);

    // Send real conversation history (excluding welcome & error banners)
    const historyPayload = nextMessages
      .filter((m) => m.id !== 'welcome' && !m.isError)
      .map((m) => ({ role: m.role, text: m.text }));

    try {
      const res = await apiFetch<AiChatResponse>('/api/ai/chat', {
        method: 'POST',
        body: JSON.stringify({
          messages: historyPayload,
          lang,
          currentRoute: page,
        }),
      });

      const assistantMsg: ChatThreadMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: res.reply,
        cards: res.cards || [],
        navigations: res.navigations || [],
        pendingActions: res.pendingActions || [],
        surplusDraft: res.surplusDraft || null,
        needDraft: res.needDraft || null,
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err: any) {
      const errText =
        err?.message ||
        (lang === 'ar'
          ? 'حدث خطأ أثناء معالجة الطلب. يمكنك إعادة المحاولة أو فتح تذكرة دعم.'
          : 'Something went wrong while processing your request. You can retry or contact support.');

      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: errText,
          isError: true,
          navigations: [
            {
              route: 'browse',
              label_ar: 'تصفح فائض الطعام',
              label_en: 'Browse Surplus Food',
            },
            {
              route: 'todays-needs',
              label_ar: 'احتياج اليوم',
              label_en: "Today's Needs",
            },
            {
              route: 'donate',
              label_ar: 'تبرّع معنا',
              label_en: 'Donate With Us',
            },
          ],
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleConfirmPendingAction = async (action: AiPendingAction) => {
    if (executingActionId) return;
    setExecutingActionId(action.id);
    try {
      const res = await apiFetch<{
        success: boolean;
        message: string;
        route?: string;
        routeParam?: string | null;
      }>('/api/ai/execute-action', {
        method: 'POST',
        body: JSON.stringify({
          action_type: action.action_type,
          payload: action.payload,
          lang,
        }),
      });

      setCompletedActionIds((prev) => ({ ...prev, [action.id]: true }));
      notifyToast('success', res.message);

      setMessages((prev) => [
        ...prev,
        {
          id: `act-${Date.now()}`,
          role: 'assistant',
          text: res.message,
          navigations: res.route
            ? [
                {
                  route: res.route,
                  param: res.routeParam || null,
                  label_ar: 'عرض النتيجة في المنصة',
                  label_en: 'View Result on Platform',
                },
              ]
            : [],
        },
      ]);
    } catch (err: any) {
      notifyToast('error', err.message);
      setMessages((prev) => [
        ...prev,
        {
          id: `acterr-${Date.now()}`,
          role: 'assistant',
          text: err.message,
          isError: true,
        },
      ]);
    } finally {
      setExecutingActionId(null);
    }
  };

  const handleSupportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supportSubject.trim() || !supportMessage.trim()) return;
    setSubmittingSupport(true);

    const summary = messages
      .filter((m) => m.id !== 'welcome')
      .slice(-6)
      .map((m) => `${m.role === 'user' ? 'User' : 'AI'}: ${m.text}`)
      .join('\n');

    try {
      const res = await apiFetch<{ ticket: SupportTicket }>('/api/support/tickets', {
        method: 'POST',
        body: JSON.stringify({
          contact_name: supportName || user?.name || '',
          contact_email: supportEmail || user?.email || '',
          subject: supportSubject,
          message: supportMessage,
          conversation_summary: summary,
        }),
      });
      notifyToast(
        'success',
        lang === 'ar'
          ? `تم إرسال تذكرة الدعم الفني رقم #${res.ticket.id}`
          : `Support ticket #${res.ticket.id} created`
      );
      setMessages((prev) => [
        ...prev,
        {
          id: `sup-${Date.now()}`,
          role: 'assistant',
          text:
            lang === 'ar'
              ? `تم تحويل استفسارك إلى فريق دعم نَماء بنجاح (تذكرة رقم #${res.ticket.id}). سيتولى الفريق المختص المتابعة قريباً.`
              : `Your inquiry has been escalated to NAMAA support (Ticket #${res.ticket.id}). Our team will follow up shortly.`,
        },
      ]);
      setSupportSubject('');
      setSupportMessage('');
      setShowSupportForm(false);
    } catch (err: any) {
      notifyToast('error', err.message);
    } finally {
      setSubmittingSupport(false);
    }
  };

  const suggestions = lang === 'ar' ? QUICK_SUGGESTIONS_AR : QUICK_SUGGESTIONS_EN;

  return (
    <>
      {/* Floating Launcher Button (Bottom-End, non-intrusive) */}
      {!isOpen && (
        <div className="fixed bottom-4 end-4 z-40 flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setIsOpen(true);
              setNavigatedFromChat(false);
              setTimeout(() => inputRef.current?.focus(), 80);
            }}
            aria-label={lang === 'ar' ? 'فتح مساعد نَماء الذكي' : 'Open NAMAA AI Assistant'}
            className="min-h-[46px] px-4 py-2.5 rounded-full bg-[#166534] hover:bg-[#14532D] text-white shadow-lg border border-emerald-700/40 flex items-center gap-2 text-xs sm:text-sm font-semibold transition-all cursor-pointer"
          >
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>
              {navigatedFromChat
                ? lang === 'ar'
                  ? 'العودة لمساعد نَماء'
                  : 'Back to NAMAA AI'
                : lang === 'ar'
                ? 'مساعد نَماء الذكي'
                : 'NAMAA AI'}
            </span>
          </button>
        </div>
      )}

      {/* Expandable Conversational Widget */}
      {isOpen && (
        <section
          aria-label="NAMAA AI Assistant"
          className="fixed bottom-3 end-3 sm:bottom-5 sm:end-5 z-50 w-[calc(100vw-1.5rem)] sm:w-[410px] max-h-[calc(100dvh-1.5rem)] sm:max-h-[82dvh] h-[min(600px,calc(100dvh-1.5rem))] rounded-2xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] shadow-2xl flex flex-col overflow-hidden"
        >
          {/* Header */}
          <header className="px-4 py-3 bg-[#166534] text-white flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold truncate">
                  {lang === 'ar' ? 'مساعد نَماء الذكي | NAMAA AI' : 'NAMAA AI Assistant'}
                </div>
                <div className="text-[11px] text-emerald-100/90 truncate">
                  {roleBadgeLabel}
                  {user?.city ? ` · ${user.city}` : ''}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setShowSupportForm((v) => !v)}
                title={lang === 'ar' ? 'تحويل للدعم الفني' : 'Contact Support'}
                aria-label={lang === 'ar' ? 'تحويل للدعم الفني' : 'Contact Support'}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center p-1.5 rounded-lg hover:bg-white/15 transition-colors cursor-pointer"
              >
                <LifeBuoy className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={resetChat}
                title={lang === 'ar' ? 'محادثة جديدة' : 'New Chat'}
                aria-label={lang === 'ar' ? 'محادثة جديدة' : 'New Chat'}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center p-1.5 rounded-lg hover:bg-white/15 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                title={lang === 'ar' ? 'تصغير' : 'Minimize'}
                aria-label={lang === 'ar' ? 'تصغير المحادثة' : 'Minimize Chat'}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center p-1.5 rounded-lg hover:bg-white/15 transition-colors cursor-pointer"
              >
                <Minimize2 className="w-4 h-4" />
              </button>
            </div>
          </header>

          {/* Support Ticket Inline View */}
          {showSupportForm ? (
            <form
              onSubmit={handleSupportSubmit}
              className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#F7F8F5] dark:bg-[#0B110D]"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#111812] dark:text-[#F1F5F2]">
                  {lang === 'ar' ? 'فتح تذكرة دعم فني' : 'Contact NAMAA Support'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowSupportForm(false)}
                  className="text-xs font-medium text-[#166534] dark:text-emerald-400 hover:underline cursor-pointer"
                >
                  {lang === 'ar' ? 'العودة للمحادثة' : 'Back to Chat'}
                </button>
              </div>
              <p className="text-xs text-[#4B574E] dark:text-[#B7C4BA]">
                {lang === 'ar'
                  ? 'أرسل طلبك وسيتم تسجيله مباشرة لفريق إدارة نَماء مع ملخص المحادثة.'
                  : 'Submit your inquiry directly to the NAMAA operations team with chat context.'}
              </p>

              {!user && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={supportName}
                    onChange={(e) => setSupportName(e.target.value)}
                    placeholder={lang === 'ar' ? 'الاسم' : 'Your name'}
                    className="px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] text-xs"
                  />
                  <input
                    type="email"
                    value={supportEmail}
                    onChange={(e) => setSupportEmail(e.target.value)}
                    placeholder={lang === 'ar' ? 'البريد الإلكتروني (اختياري)' : 'Email (optional)'}
                    className="px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] text-xs"
                  />
                </div>
              )}

              <input
                type="text"
                required
                value={supportSubject}
                onChange={(e) => setSupportSubject(e.target.value)}
                placeholder={lang === 'ar' ? 'موضوع الطلب أو المشكلة' : 'Subject'}
                className="w-full px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] text-xs"
              />
              <textarea
                rows={4}
                required
                value={supportMessage}
                onChange={(e) => setSupportMessage(e.target.value)}
                placeholder={lang === 'ar' ? 'اشرح تفاصيل استفسارك أو المشكلة...' : 'Describe your question or issue...'}
                className="w-full px-3 py-2 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] text-xs"
              />
              <button
                type="submit"
                disabled={submittingSupport}
                className="w-full py-2.5 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-xs font-semibold cursor-pointer"
              >
                {submittingSupport
                  ? '...'
                  : lang === 'ar'
                  ? 'إرسال تذكرة الدعم'
                  : 'Submit Support Ticket'}
              </button>
            </form>
          ) : (
            <>
              {/* Messages Stream */}
              <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5 bg-[#F7F8F5] dark:bg-[#0B110D]">
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-[13px] leading-relaxed whitespace-pre-line ${
                        msg.role === 'user'
                          ? 'bg-[#166534] text-white rounded-ee-xs'
                          : msg.isError
                          ? 'bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 text-amber-950 dark:text-amber-200 rounded-es-xs'
                          : 'bg-white dark:bg-[#121B15] border border-[#E3E7DF] dark:border-[#223026] text-[#111812] dark:text-[#F1F5F2] rounded-es-xs shadow-2xs'
                      }`}
                    >
                      {msg.isError && (
                        <div className="flex items-center gap-1.5 font-semibold mb-1 text-amber-800 dark:text-amber-300">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>{lang === 'ar' ? 'تنبيه' : 'Notice'}</span>
                        </div>
                      )}
                      {msg.text}
                    </div>

                    {/* Interactive Database Result Cards */}
                    {msg.cards && msg.cards.length > 0 && (
                      <div className="mt-2 w-full max-w-[95%] space-y-2">
                        {msg.cards.map((card, idx) => (
                          <button
                            key={`${msg.id}-c-${idx}`}
                            type="button"
                            onClick={() =>
                              card.route &&
                              handleNavigateFromChat(card.route, card.route_param)
                            }
                            className="w-full text-start p-2.5 rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] hover:border-[#166534] dark:hover:border-emerald-500 transition-colors cursor-pointer group"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-[#111812] dark:text-[#F1F5F2] line-clamp-1 group-hover:text-[#166534] dark:group-hover:text-emerald-400">
                                  {lang === 'ar' ? card.title_ar : card.title_en}
                                </div>
                                {(card.subtitle_ar || card.subtitle_en) && (
                                  <div className="text-[11px] text-[#4B574E] dark:text-[#B7C4BA] mt-0.5 line-clamp-1">
                                    {lang === 'ar' ? card.subtitle_ar : card.subtitle_en}
                                  </div>
                                )}
                                {(card.meta_ar || card.meta_en) && (
                                  <div className="text-[11px] font-mono text-[#166534] dark:text-emerald-400 mt-1">
                                    {lang === 'ar' ? card.meta_ar : card.meta_en}
                                  </div>
                                )}
                              </div>
                              <div className="flex flex-col items-end gap-1 shrink-0">
                                {(card.badge_ar || card.badge_en) && (
                                  <span
                                    className={`text-[10px] font-medium ${
                                      card.is_sample
                                        ? 'text-amber-700 dark:text-amber-300'
                                        : 'text-[#6E7B71] dark:text-[#859489]'
                                    }`}
                                  >
                                    {lang === 'ar' ? card.badge_ar : card.badge_en}
                                  </span>
                                )}
                                {card.route && (
                                  <ArrowUpRight className="w-3.5 h-3.5 text-[#6E7B71] group-hover:text-[#166534]" />
                                )}
                              </div>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Confirmation-Gated Executable Action Cards */}
                    {msg.pendingActions && msg.pendingActions.length > 0 && (
                      <div className="mt-2 w-full max-w-[95%] space-y-2">
                        {msg.pendingActions.map((act) => {
                          const done = completedActionIds[act.id];
                          const dismissed = dismissedActionIds[act.id];
                          const busy = executingActionId === act.id;
                          return (
                            <div
                              key={act.id}
                              className="p-3 rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/20 space-y-2"
                            >
                              <div className="text-xs font-bold text-[#111812] dark:text-[#F1F5F2]">
                                {lang === 'ar' ? act.title_ar : act.title_en}
                              </div>
                              <div className="text-[11px] text-[#4B574E] dark:text-[#B7C4BA] leading-relaxed">
                                {lang === 'ar' ? act.summary_ar : act.summary_en}
                              </div>
                              {done ? (
                                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#166534] dark:text-emerald-400">
                                  <CheckCircle2 className="w-4 h-4" />
                                  <span>{lang === 'ar' ? 'تم التنفيذ بنجاح' : 'Executed'}</span>
                                </div>
                              ) : dismissed ? (
                                <div className="text-[11px] text-[#6E7B71]">
                                  {lang === 'ar' ? 'تم إلغاء التنفيذ' : 'Action cancelled'}
                                </div>
                              ) : (
                                <div className="flex items-center gap-2 pt-1">
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => handleConfirmPendingAction(act)}
                                    className="px-3 py-1.5 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-[11px] font-semibold cursor-pointer disabled:opacity-60"
                                  >
                                    {busy
                                      ? '...'
                                      : lang === 'ar'
                                      ? 'تأكيد التنفيذ'
                                      : 'Confirm Action'}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() =>
                                      setDismissedActionIds((prev) => ({ ...prev, [act.id]: true }))
                                    }
                                    className="px-2.5 py-1.5 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] text-[11px] font-medium cursor-pointer"
                                  >
                                    {lang === 'ar' ? 'إلغاء' : 'Cancel'}
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Direct Navigation Buttons (including prefilled draft forms) */}
                    {msg.navigations && msg.navigations.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5 max-w-[95%]">
                        {msg.navigations.map((nav, idx) => (
                          <button
                            key={`${msg.id}-n-${idx}`}
                            type="button"
                            onClick={() =>
                              handleNavigateFromChat(
                                nav.route,
                                nav.param,
                                msg.surplusDraft,
                                msg.needDraft
                              )
                            }
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#166534]/30 bg-white dark:bg-[#121B15] hover:bg-[#166534] hover:text-white text-[11px] font-semibold text-[#166534] dark:text-emerald-400 dark:hover:text-white transition-colors cursor-pointer"
                          >
                            <span>{lang === 'ar' ? nav.label_ar : nav.label_en}</span>
                            <ArrowUpRight className="w-3 h-3" />
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Error Support Escalation CTA */}
                    {msg.isError && (
                      <button
                        type="button"
                        onClick={() => setShowSupportForm(true)}
                        className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#166534] text-white text-[11px] font-semibold cursor-pointer"
                      >
                        <LifeBuoy className="w-3.5 h-3.5" />
                        <span>{lang === 'ar' ? 'تحويل للدعم الفني' : 'Open Support Ticket'}</span>
                      </button>
                    )}
                  </div>
                ))}

                {/* Initial Quick Prompt Suggestions */}
                {messages.length <= 2 && !sending && (
                  <div className="pt-1 space-y-1.5">
                    <div className="text-[11px] font-medium text-[#6E7B71] dark:text-[#859489]">
                      {lang === 'ar' ? 'اقتراحات سريعة:' : 'Quick suggestions:'}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {suggestions.map((q) => (
                        <button
                          key={q}
                          type="button"
                          onClick={() => sendMessage(q)}
                          className="text-start px-2.5 py-1.5 rounded-lg border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] hover:border-[#166534] text-[11px] font-medium text-[#111812] dark:text-[#F1F5F2] transition-colors cursor-pointer"
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Loading Indicator */}
                {sending && (
                  <div className="flex items-start">
                    <div className="px-3.5 py-2.5 rounded-2xl rounded-es-xs border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] text-xs text-[#4B574E] dark:text-[#B7C4BA] flex items-center gap-2">
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#166534] dark:text-emerald-400" />
                      <span>
                        {lang === 'ar'
                          ? 'جاري الفهم والبحث في منصة نَماء...'
                          : 'Checking live NAMAA platform data...'}
                      </span>
                    </div>
                  </div>
                )}

                <div ref={scrollEndRef} />
              </div>

              {/* Input Footer */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  sendMessage();
                }}
                className="p-2.5 border-t border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] flex items-center gap-2 shrink-0"
              >
                <input
                  ref={inputRef}
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  disabled={sending}
                  placeholder={
                    lang === 'ar'
                      ? 'اكتب سؤالك أو ما تود تنفيذه...'
                      : 'Ask a question or describe what you need...'
                  }
                  className="flex-1 min-w-0 min-h-[40px] px-3.5 py-2 rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-[#F7F8F5] dark:bg-[#0B110D] text-xs sm:text-sm text-[#111812] dark:text-[#F1F5F2] focus:outline-none focus:border-[#166534]"
                />
                <button
                  type="submit"
                  disabled={sending || !input.trim()}
                  aria-label={lang === 'ar' ? 'إرسال' : 'Send'}
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-[#166534] hover:bg-[#14532D] disabled:opacity-45 text-white transition-colors cursor-pointer shrink-0"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </>
          )}
        </section>
      )}
    </>
  );
}
