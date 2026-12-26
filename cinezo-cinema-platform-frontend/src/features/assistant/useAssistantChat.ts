"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { sendAssistantChat, type AssistantMessage } from "./assistant.api";

export type AssistantVariant = "customer" | "business";

interface ChatError {
  status?: number;
  statusCode?: number;
  code?: string;
  message?: string;
  response?: { status?: number; data?: { message?: string } };
}

export function assistantErrorMessage(
  error: unknown,
  variant: AssistantVariant = "customer",
): string {
  const detail = (error ?? {}) as ChatError;
  const status = detail.status ?? detail.statusCode ?? detail.response?.status;
  const message = detail.response?.data?.message ?? detail.message;
  if (
    status === 504 ||
    (status == null &&
      (/ECONNABORTED|ETIMEDOUT|timeout/i.test(detail.code ?? "") ||
        /timeout|timed out/i.test(message ?? "")))
  ) {
    return "Trợ lý mất nhiều thời gian hơn dự kiến, bạn thử lại nhé.";
  }
  if (status === 503) return "Trợ lý hiện chưa sẵn sàng.";
  if (status === 429 || status === 400) {
    return message?.trim() || "Không thể gửi câu hỏi, bạn thử lại nhé.";
  }
  if (status === 403) {
    return variant === "business"
      ? "Tài khoản này chưa được dùng trợ lý quản lý."
      : "Trợ lý hiện chỉ dành cho tài khoản khách hàng.";
  }
  if (status === 401) return "Phiên đăng nhập đã hết, bạn đăng nhập lại nhé.";
  if (status == null) return "Không kết nối được, bạn kiểm tra mạng và thử lại nhé.";
  return "Trợ lý hiện chưa sẵn sàng.";
}

export function useAssistantChat(
  variant: AssistantVariant = "customer",
  onReplySuccess?: () => void,
) {
  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const [isSending, setIsSending] = useState(false);
  const [isLongWait, setIsLongWait] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const history = useRef<AssistantMessage[]>([]);
  const sending = useRef(false);
  const failedAttempt = useRef<AssistantMessage[] | null>(null);
  const mounted = useRef(true);
  const waitTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onReplySuccessRef = useRef(onReplySuccess);

  useEffect(() => {
    onReplySuccessRef.current = onReplySuccess;
  }, [onReplySuccess]);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (waitTimer.current) clearTimeout(waitTimer.current);
    };
  }, []);

  const request = useCallback(async (payload: AssistantMessage[]) => {
    if (sending.current) return;
    sending.current = true;
    failedAttempt.current = null;
    setIsSending(true);
    setIsLongWait(false);
    setError(null);
    waitTimer.current = setTimeout(() => {
      if (mounted.current) setIsLongWait(true);
    }, 8000);
    try {
      const answer = await sendAssistantChat(payload);
      if (!mounted.current) return;
      history.current = [...history.current, { role: "assistant", content: answer.reply }];
      setMessages(history.current);
      onReplySuccessRef.current?.();
    } catch (cause: unknown) {
      if (!mounted.current) return;
      failedAttempt.current = payload;
      setError(assistantErrorMessage(cause, variant));
    } finally {
      if (waitTimer.current) clearTimeout(waitTimer.current);
      waitTimer.current = null;
      sending.current = false;
      if (mounted.current) {
        setIsSending(false);
        setIsLongWait(false);
      }
    }
  }, [variant]);

  const send = useCallback((value: string): boolean => {
    const content = value.trim();
    if (sending.current || !content || content.length > 1000) return false;
    history.current = [...history.current, { role: "user", content }];
    setMessages(history.current);
    // Long replies remain intact on screen; history sent back must obey the backend's per-message limit.
    const payload = history.current.slice(-10).map((message) => ({
      role: message.role,
      content: message.content.slice(0, 1000),
    }));
    void request(payload);
    return true;
  }, [request]);

  const retry = useCallback(() => {
    if (!sending.current && failedAttempt.current) void request(failedAttempt.current);
  }, [request]);

  return { messages, isSending, isLongWait, error, send, retry };
}
