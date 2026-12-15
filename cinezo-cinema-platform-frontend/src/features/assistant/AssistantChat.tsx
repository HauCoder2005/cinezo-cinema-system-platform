"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Send, X } from "lucide-react";
import { useAssistantChat } from "./useAssistantChat";
import ZobotAvatar from "./ZobotAvatar";

const suggestions = [
  "Phim nào đang chiếu?",
  "Rạp Quận 7 tối nay chiếu gì?",
  "Phim Bản Đồ Lửa Bạc nội dung gì?",
];

const focusStyle = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cz-brand-blue)]";

export default function AssistantChat() {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const launcher = useRef<HTMLButtonElement>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const dialogId = useId();
  const titleId = useId();
  const descriptionId = useId();
  const inputId = useId();
  const { messages, isSending, isLongWait, error, send, retry } = useAssistantChat();

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open) {
      if (!element.open) element.showModal();
      const frame = requestAnimationFrame(() => input.current?.focus());
      return () => cancelAnimationFrame(frame);
    }
    if (element.open) {
      element.close();
      launcher.current?.focus();
    }
  }, [open]);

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
        aria-label="Mở Trợ lý Cinezo"
        aria-haspopup="dialog"
        aria-controls={dialogId}
        aria-expanded={open}
        onClick={() => setOpen(true)}
        className={`group fixed right-5 bottom-[calc(1.25rem+env(safe-area-inset-bottom))] z-50 flex h-14 items-center gap-2 rounded-full bg-[var(--cz-brand-blue-fill)] px-5 font-bold text-white shadow-[var(--cz-shadow-popover)] transition-colors hover:bg-[var(--cz-brand-blue-fill-hover)] ${focusStyle}`}
      >
        <ZobotAvatar mood="idle" size={32} className="group-hover:hidden group-focus-visible:hidden" />
        <ZobotAvatar mood="happy" size={32} className="hidden group-hover:block group-focus-visible:block" />
        <span className="hidden sm:inline">Trợ lý Cinezo</span>
      </button>

      <dialog
        ref={dialog}
        id={dialogId}
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        onCancel={(event) => { event.preventDefault(); setOpen(false); }}
        onClose={() => setOpen(false)}
        className="fixed inset-0 m-0 hidden h-dvh max-h-none w-screen max-w-none flex-col overflow-hidden border-0 bg-[var(--cz-window)] p-0 text-[var(--cz-text)] shadow-[var(--cz-shadow-popover)] open:flex backdrop:bg-black/20 sm:inset-auto sm:right-6 sm:bottom-6 sm:h-[min(640px,calc(100dvh-3rem))] sm:w-[410px] sm:rounded-[var(--cz-radius-window)] sm:border sm:border-[var(--cz-border)]"
      >
        <header className="flex shrink-0 items-start gap-3 border-b border-[var(--cz-border)] px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-4">
          <ZobotAvatar size={40} mood={isSending ? "think" : messages.length === 0 ? "happy" : "idle"} />
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="text-lg font-bold">Zobot · Trợ lý Cinezo</h2>
            <p id={descriptionId} className="mt-1 text-xs leading-relaxed text-[var(--cz-text-muted)]">
              Chỉ tra cứu phim, rạp, suất chiếu và giá vé. Không đặt vé hộ.
            </p>
          </div>
          <button type="button" aria-label="Đóng khung chat" onClick={() => setOpen(false)}
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--cz-text-muted)] hover:bg-[var(--cz-subtle)] ${focusStyle}`}>
            <X size={21} aria-hidden="true" />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5">
          <div role="log" aria-label="Tin nhắn với Trợ lý Cinezo" aria-live="polite" aria-relevant="additions text" className="space-y-4">
            <div className="rounded-xl bg-[var(--cz-elevated)] p-4 text-sm leading-relaxed">
              <ZobotAvatar mood="happy" size={72} className="mx-auto mb-3" />
              <p>Chào bạn! Mình là Zobot, trợ lý của Cinezo. Bạn muốn tìm phim hay xem lịch chiếu hôm nay?</p>
              {messages.length === 0 && (
                <div className="mt-3 flex flex-col gap-2">
                  {suggestions.map((question) => (
                    <button key={question} type="button" aria-label={question} disabled={isSending}
                      onClick={() => { if (send(question)) input.current?.focus(); }}
                      className={`min-h-11 rounded-[var(--cz-radius-control)] border border-[var(--cz-border)] bg-[var(--cz-window)] px-3 py-2.5 text-left text-xs font-semibold text-[var(--cz-brand-blue)] transition-colors hover:bg-[var(--cz-brand-blue-soft)] disabled:opacity-50 ${focusStyle}`}>
                      {question}
                    </button>
                  ))}
                </div>
              )}
            </div>
            {messages.map((message, index) => (
              <div key={index} className={`flex items-start gap-2 ${message.role === "user" ? "justify-end" : "justify-start"}`}>
                {message.role === "assistant" && <ZobotAvatar mood="idle" size={28} className="mt-1" />}
                <div className={`max-w-[92%] rounded-2xl px-4 py-3 text-sm ${message.role === "user"
                  ? "rounded-br-sm bg-[var(--cz-brand-blue-fill)] text-white"
                  : "rounded-bl-sm bg-[var(--cz-elevated)] text-[var(--cz-text)]"}`}>
                  <p className={`mb-1 text-xs font-bold ${message.role === "user" ? "text-white" : "text-[var(--cz-text-muted)]"}`}>
                    {message.role === "user" ? "Bạn" : "Zobot"}
                  </p>
                  <p className="whitespace-pre-line break-words leading-relaxed">{message.content}</p>
                </div>
              </div>
            ))}
          </div>

          {isSending && (
            <div role="status" className="mt-4 text-sm text-[var(--cz-text-muted)]">
              <p className="flex items-center gap-2">
                <ZobotAvatar mood="think" size={28} className="motion-safe:animate-pulse" />
                Đang trả lời…
              </p>
              {isLongWait && <p className="mt-2 text-xs leading-relaxed">Câu này cần tra nhiều dữ liệu, bạn đợi thêm chút nhé.</p>}
            </div>
          )}
          {error && (
            <div className="mt-4 rounded-lg border border-[var(--cz-danger)] bg-[var(--cz-danger-soft)] p-3 text-sm">
              <p role="alert" className="text-[var(--cz-text)]">{error}</p>
              <button type="button" aria-label="Thử lại câu hỏi vừa gửi" onClick={() => { retry(); input.current?.focus(); }} disabled={isSending}
                className={`mt-2 min-h-11 rounded px-2 py-1 font-bold text-[var(--cz-text)] underline underline-offset-4 disabled:opacity-50 ${focusStyle}`}>
                Thử lại
              </button>
            </div>
          )}
          <div ref={bottom} />
        </div>

        <form onSubmit={(event) => { event.preventDefault(); submit(); }}
          className="shrink-0 border-t border-[var(--cz-border)] px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <label htmlFor={inputId} className="sr-only">Câu hỏi cho Trợ lý Cinezo</label>
          <div className="flex items-end gap-2 rounded-xl border border-[var(--cz-border-strong)] bg-[var(--cz-canvas)] p-2 focus-within:border-[var(--cz-brand-blue)]">
            <textarea ref={input} id={inputId} value={draft} maxLength={1000} rows={2}
              placeholder="Bạn muốn tra cứu điều gì?" aria-label="Nhập câu hỏi, tối đa 1000 ký tự"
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
      </dialog>
    </>
  );
}
