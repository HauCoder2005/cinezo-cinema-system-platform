import { getSharedHttpClient } from "@/lib/api-client";
import type { IResponse } from "@/types/core/api-types";

export interface AssistantMessage {
  role: "user" | "assistant";
  content: string;
}

export interface AssistantReply {
  reply: string;
  behavior: string;
  traceId: string;
}

export async function sendAssistantChat(
  messages: AssistantMessage[],
): Promise<AssistantReply> {
  const response = await getSharedHttpClient().post<IResponse<AssistantReply>>(
    "/assistant/chat",
    { messages },
    { timeout: 130000 },
  );
  return response.data.data;
}
