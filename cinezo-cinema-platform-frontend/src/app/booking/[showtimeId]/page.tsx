import BookingFlow from "@/features/booking/BookingFlow";

interface BookingPageProps {
  params: Promise<{ showtimeId: string }>;
}

export default async function BookingPage({ params }: BookingPageProps) {
  const { showtimeId } = await params;
  return <BookingFlow showtimeId={showtimeId || null} />;
}
