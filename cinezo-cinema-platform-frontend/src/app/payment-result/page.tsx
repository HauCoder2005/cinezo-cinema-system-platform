import PaymentResult from "@/features/payment/PaymentResult";

interface PaymentResultPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function firstParam(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

export default async function PaymentResultPage({
  searchParams,
}: PaymentResultPageProps) {
  const resolved = await searchParams;
  const status =
    firstParam(resolved.status) ||
    firstParam(resolved.vnp_ResponseCode) ||
    firstParam(resolved.resultCode);
  const bookingCode = firstParam(resolved.bookingCode);

  return <PaymentResult status={status} bookingCode={bookingCode} />;
}
