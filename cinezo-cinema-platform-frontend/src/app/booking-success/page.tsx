import BookingSuccess from "@/features/booking/BookingSuccess";

interface BookingSuccessPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function BookingSuccessPage({
  searchParams,
}: BookingSuccessPageProps) {
  const resolved = await searchParams;
  const bookingId = Array.isArray(resolved.bookingId)
    ? resolved.bookingId[0]
    : resolved.bookingId;

  return <BookingSuccess bookingId={bookingId} />;
}
