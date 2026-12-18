"use client";

import { useQuery } from "@tanstack/react-query";
import { getSharedHttpClient } from "@/lib/api-client";
import type { IResponse } from "@/types/core/api-types";

interface AppInfo {
  paymentMode: "sandbox" | "live";
}

export default function PaymentSandboxNotice() {
  const { data } = useQuery({
    queryKey: ["public", "app-info"],
    queryFn: async () => {
      const response = await getSharedHttpClient().get<IResponse<AppInfo>>(
        "/public/app-info",
      );
      return response.data.data;
    },
    staleTime: 0,
    retry: false,
  });

  if (data?.paymentMode !== "sandbox") return null;

  return (
    <p role="note" className="mb-4 text-sm leading-relaxed text-[var(--cz-text-muted)]">
      Môi trường thử nghiệm — dùng thẻ test của VNPay, không dùng thẻ hoặc tài khoản ngân hàng thật.
    </p>
  );
}
