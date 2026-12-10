import AdminTicketDetail from "@/features/admin/tickets/AdminTicketDetail";

interface AdminTicketDetailPageProps {
  params: Promise<{ code: string }>;
}

export default async function AdminTicketDetailPage({
  params,
}: AdminTicketDetailPageProps) {
  const { code } = await params;
  return <AdminTicketDetail code={code} />;
}
