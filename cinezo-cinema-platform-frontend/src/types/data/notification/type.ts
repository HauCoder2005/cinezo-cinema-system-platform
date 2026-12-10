export interface IUserNotificationItem {
  id: number;
  type: string;
  title: string;
  message: string;
  actionUrl?: string | null;
  actionLabel?: string | null;
  relatedEntityType?: string | null;
  relatedEntityId?: number | null;
  read: boolean;
  createdAt?: string | null;
  readAt?: string | null;
}

export interface NotificationQueryFilters {
  limit?: number | null;
  unreadOnly?: boolean;
}
