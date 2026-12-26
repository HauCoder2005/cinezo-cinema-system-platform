"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Send, X } from "lucide-react";
import { useAssistantChat, type AssistantVariant } from "./useAssistantChat";
import PopoMascot, { type PopoMascotState } from "@/components/ai/PopoMascot";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { buildLoginRedirectUrl, buildRegisterRedirectUrl } from "@/utils/auth-redirect";
import { UserRole } from "@/types/role";

interface VariantConfig {
  launcherLabel: string;
  launcherAriaLabel: string;
  title: string;
  description: string;
  logAriaLabel: string;
  inputLabel: string;
  placeholder: string;
  greeting: string;
  getSuggestions: (_role?: string) => string[];
}

const VARIANT_CONFIG: Record<AssistantVariant, VariantConfig> = {
  customer: {
    launcherLabel: "Trợ lý Popo",
    launcherAriaLabel: "Mở Trợ lý Popo",
    title: "Popo · Trợ lý Cinezo",
    description: "Chỉ tra cứu phim, rạp, suất chiếu và giá vé. Không đặt vé hộ.",
    logAriaLabel: "Tin nhắn với Trợ lý Popo",
    inputLabel: "Câu hỏi cho Trợ lý Popo",
    placeholder: "Hỏi Popo về phim, rạp, suất chiếu...",
    greeting: "Chào bạn! Mình là Popo, trợ lý của Cinezo. Bạn muốn tìm phim hay xem lịch chiếu hôm nay?",
    getSuggestions: () => [
      "Phim nào đang chiếu?",
      "Rạp Quận 7 tối nay chiếu gì?",
      "Phim Bản Đồ Lửa Bạc nội dung gì?",
    ],
  },
  business: {
    launcherLabel: "Popo · Quản lý",
    launcherAriaLabel: "Mở Popo · Trợ lý quản lý",
    title: "Popo · Trợ lý quản lý",
    description: "Tra cứu doanh thu, vé bán và phim theo chi nhánh. Không sửa dữ liệu.",
    logAriaLabel: "Tin nhắn với Popo · Trợ lý quản lý",
    inputLabel: "Câu hỏi cho Popo · Trợ lý quản lý",
    placeholder: "Hỏi Popo về doanh thu, vé bán, hiệu suất phim...",
    greeting: "Chào bạn! Mình là Popo, trợ lý quản lý của Cinezo. Bạn muốn tra cứu doanh thu, lượng vé bán hay hiệu suất phim hôm nay?",
    getSuggestions: (role) =>
      String(role || "").toUpperCase() === UserRole.MANAGER
        ? [
            "Doanh thu chi nhánh tôi tháng này",
            "Hôm qua bán được bao nhiêu vé",
            "Phim nào bán chạy nhất tuần này",
          ]
        : [
            "Doanh thu tháng này của tất cả chi nhánh",
            "So sánh doanh thu 7 ngày qua",
            "Phim nào doanh thu cao nhất tháng này",
          ],
  },
};

const HAPPY_DURATION_MS = 2000;
const focusStyle = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cz-brand-blue)]";

interface AssistantChatProps {
  isGuest?: boolean;
  variant?: AssistantVariant;
  role?: string;
}

export default function AssistantChat({
  isGuest = false,
  variant = "customer",
  role,
}: AssistantChatProps) {
  const config = VARIANT_CONFIG[variant];
  const suggestions = config.getSuggestions(role);
  const [open, setOpen] = useState(false);
  const [hasOpened, setHasOpened] = useState(false);
  const [draft, setDraft] = useState("");
  const [isHappyBurst, setIsHappyBurst] = useState(false);
  const happyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const loginLink = useRef<HTMLAnchorElement>(null);
  const launcher = useRef<HTMLButtonElement>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const dialogId = useId();
  const titleId = useId();
  const descriptionId = useId();
  const inputId = useId();
  const pathname = usePathname();

  const clearHappyBurst = useCallback(() => {
    if (happyTimerRef.current) {
      clearTimeout(happyTimerRef.current);
      happyTimerRef.current = null;
    }
    setIsHappyBurst(false);
  }, []);

  const triggerHappyBurst = useCallback(() => {
    if (happyTimerRef.current) {
      clearTimeout(happyTimerRef.current);
    }
    setIsHappyBurst(true);
    happyTimerRef.current = setTimeout(() => {
      happyTimerRef.current = null;
      setIsHappyBurst(false);
    }, HAPPY_DURATION_MS);
  }, []);

  useEffect(() => {
    return () => {
      if (happyTimerRef.current) {
        clearTimeout(happyTimerRef.current);
      }
    };
  }, []);

  const { messages, isSending, isLongWait, error, send, retry } = useAssistantChat(
    variant,
    triggerHappyBurst,
  );

  const popoState: PopoMascotState = isSending
    ? "think"
    : error
      ? "sorry"
      : isHappyBurst
        ? "happy"
        : "idle";

  const handleOpen = () => {
    setHasOpened(true);
    setOpen(true);
    triggerHappyBurst();
  };

  const handleClose = () => {
    clearHappyBurst();
    setOpen(false);
  };

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open) {
      if (!element.open) element.showModal();
      const frame = requestAnimationFrame(() => (isGuest ? loginLink.current : input.current)?.focus());
      return () => cancelAnimationFrame(frame);
    }
    if (element.open) {
      element.close();
      launcher.current?.focus();
    }
  }, [open, isGuest]);

  useEffect(() => {
    if (open) bottom.current?.scrollIntoView({ block: "end" });
  }, [open, messages, isSending, isLongWait, error]);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previous; };
  }, [open]);

  function submit() {
    clearHappyBurst();
    if (send(draft)) {
      setDraft("");
      input.current?.focus();
    }
  }

  return (
    <>
      <button
        ref={launcher}
        type="button"
        aria-label={config.launcherAriaLabel}
        aria-haspopup="dialog"
        aria-controls={dialogId}
        aria-expanded={open}
        onClick={handleOpen}
        className={`group fixed right-5 bottom-[calc(1.25rem+env(safe-area-inset-bottom))] z-50 flex h-14 items-center gap-2 overflow-visible rounded-full bg-[var(--cz-brand-blue-fill)] px-1.5 font-bold text-white shadow-[var(--cz-shadow-popover)] transition-colors hover:bg-[var(--cz-brand-blue-fill-hover)] sm:pr-5 ${focusStyle}`}
      >
        <PopoMascot state="idle" size={56} decorative className="-my-1" />
        <span className="hidden sm:inline">{config.launcherLabel}</span>
      </button>

      {hasOpened && (
      <dialog
        ref={dialog}
        id={dialogId}
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        onCancel={(event) => { event.preventDefault(); handleClose(); }}
        onClose={handleClose}
        className="fixed inset-0 m-0 hidden h-dvh max-h-none w-screen max-w-none flex-col overflow-hidden border-0 bg-[var(--cz-window)] p-0 text-[var(--cz-text)] shadow-[var(--cz-shadow-popover)] open:flex backdrop:bg-black/20 sm:inset-auto sm:right-6 sm:bottom-6 sm:h-[min(640px,calc(100dvh-3rem))] sm:w-[410px] sm:rounded-[var(--cz-radius-window)] sm:border sm:border-[var(--cz-border)]"
      >
        <header className="flex shrink-0 items-start gap-3 border-b border-[var(--cz-border)] px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-4">
          <PopoMascot state={popoState} size={44} />
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="text-lg font-bold">{config.title}</h2>
            <p id={descriptionId} className="mt-1 text-xs leading-relaxed text-[var(--cz-text-muted)]">
              {config.description}
            </p>
          </div>
          <button type="button" aria-label="Đóng khung chat" onClick={handleClose}
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--cz-text-muted)] hover:bg-[var(--cz-subtle)] ${focusStyle}`}>
            <X size={21} aria-hidden="true" />
          </button>
        </header>

        {isGuest ? (
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5">
            <div className="rounded-xl bg-[var(--cz-elevated)] p-4 text-sm leading-relaxed">
              <PopoMascot state={popoState} size={76} decorative className="mx-auto mb-3 block" />
              <p>Đăng nhập để trò chuyện với Popo nhé! Popo giúp bạn tra phim, rạp, suất chiếu và giá vé.</p>
              <div className="mt-4 flex flex-col gap-2">
                <Link
                  ref={loginLink}
                  href={buildLoginRedirectUrl(pathname)}
                  onClick={handleClose}
                  className={`flex min-h-11 items-center justify-center rounded-lg bg-[var(--cz-brand-blue-fill)] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--cz-brand-blue-fill-hover)] ${focusStyle}`}
                >
                  Đăng nhập
                </Link>
                <Link
                  href={buildRegisterRedirectUrl(pathname)}
                  onClick={handleClose}
                  className={`flex min-h-11 items-center justify-center rounded-[var(--cz-radius-control)] border border-[var(--cz-border)] bg-[var(--cz-window)] px-3 py-2.5 text-xs font-semibold text-[var(--cz-brand-blue)] transition-colors hover:bg-[var(--cz-brand-blue-soft)] ${focusStyle}`}
                >
                  Tạo tài khoản
                </Link>
              </div>
            </div>
          </div>
        ) : (
        <>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5">
          <div role="log" aria-label={config.logAriaLabel} aria-live="polite" aria-relevant="additions text" className="space-y-4">
            <div className="rounded-xl bg-[var(--cz-elevated)] p-4 text-sm leading-relaxed">
              <PopoMascot
                state={messages.length === 0 ? popoState : "idle"}
                size={76}
                decorative
                className="mx-auto mb-3 block"
              />
              <p>{config.greeting}</p>
              {messages.length === 0 && (
                <div className="mt-3 flex flex-col gap-2">
                  {suggestions.map((question) => (
                    <button key={question} type="button" aria-label={question} disabled={isSending}
                      onClick={() => {
                        clearHappyBurst();
                        if (send(question)) input.current?.focus();
                      }}
                      className={`min-h-11 rounded-[var(--cz-radius-control)] border border-[var(--cz-border)] bg-[var(--cz-window)] px-3 py-2.5 text-left text-xs font-semibold text-[var(--cz-brand-blue)] transition-colors hover:bg-[var(--cz-brand-blue-soft)] disabled:opacity-50 ${focusStyle}`}>
                      {question}
                    </button>
                  ))}
                </div>
              )}
            </div>
            {messages.map((message, index) => (
              <div key={index} className={`flex items-start gap-2 ${message.role === "user" ? "justify-end" : "justify-start"}`}>
                {message.role === "assistant" && (
                  <PopoMascot state="idle" size={34} decorative className="mt-1" />
                )}
                <div className={`max-w-[92%] rounded-2xl px-4 py-3 text-sm ${message.role === "user"
                  ? "rounded-br-sm bg-[var(--cz-brand-blue-fill)] text-white"
                  : "rounded-bl-sm bg-[var(--cz-elevated)] text-[var(--cz-text)]"}`}>
                  <p className={`mb-1 text-xs font-bold ${message.role === "user" ? "text-white" : "text-[var(--cz-text-muted)]"}`}>
                    {message.role === "user" ? "Bạn" : "Popo"}
                  </p>
                  <p className="whitespace-pre-line break-words leading-relaxed">{message.content}</p>
                </div>
              </div>
            ))}
          </div>

          {isSending && (
            <div role="status" className="mt-4 text-sm text-[var(--cz-text-muted)]">
              <p className="flex items-center gap-2">
                <PopoMascot state="think" size={36} decorative />
                Popo đang suy nghĩ…
              </p>
              {isLongWait && <p className="mt-2 text-xs leading-relaxed">Popo đang khởi động, lần đầu có thể mất tới 1–2 phút.</p>}
            </div>
          )}
          {error && (
            <div className="mt-4 flex items-start gap-3 rounded-lg border border-[var(--cz-danger)] bg-[var(--cz-danger-soft)] p-3 text-sm">
              <PopoMascot state="sorry" size={40} decorative />
              <div className="min-w-0 flex-1">
                <p role="alert" className="text-[var(--cz-text)]">{error}</p>
                <button
                  type="button"
                  aria-label="Thử lại câu hỏi vừa gửi"
                  onClick={() => {
                    clearHappyBurst();
                    retry();
                    input.current?.focus();
                  }}
                  disabled={isSending}
                  className={`mt-2 min-h-11 rounded px-2 py-1 font-bold text-[var(--cz-text)] underline underline-offset-4 disabled:opacity-50 ${focusStyle}`}
                >
                  Thử lại
                </button>
              </div>
            </div>
          )}
          <div ref={bottom} />
        </div>

        <form onSubmit={(event) => { event.preventDefault(); submit(); }}
          className="shrink-0 border-t border-[var(--cz-border)] px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <label htmlFor={inputId} className="sr-only">{config.inputLabel}</label>
          <div className="flex items-end gap-2 rounded-xl border border-[var(--cz-border-strong)] bg-[var(--cz-canvas)] p-2 focus-within:border-[var(--cz-brand-blue)]">
            <textarea ref={input} id={inputId} value={draft} maxLength={1000} rows={2}
              placeholder={config.placeholder} aria-label="Nhập câu hỏi, tối đa 1000 ký tự"
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                  submit();
                }
              }}
              className="max-h-32 min-h-12 min-w-0 flex-1 resize-none bg-transparent px-2 py-1 text-base leading-relaxed text-[var(--cz-text)] outline-none placeholder:text-[var(--cz-text-muted)] sm:text-sm" />
            <button type="submit" aria-label="Gửi câu hỏi" disabled={isSending || !draft.trim()}
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[var(--cz-brand-blue-fill)] text-white transition-colors hover:bg-[var(--cz-brand-blue-fill-hover)] disabled:cursor-not-allowed disabled:opacity-50 ${focusStyle}`}>
              <Send size={19} aria-hidden="true" />
            </button>
          </div>
          {draft.length > 900 && <p className="mt-1 text-right text-xs text-[var(--cz-text-muted)]">{draft.length}/1000 ký tự</p>}
          <p className="mt-2 hidden text-xs text-[var(--cz-text-muted)] sm:block">Enter để gửi · Shift+Enter để xuống dòng</p>
        </form>
        </>
        )}
      </dialog>
      )}
    </>
  );
}
