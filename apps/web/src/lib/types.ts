import type {
  Booking,
  Device,
  Latest,
  Notification,
  Session,
  Attendance,
  Attachment,
  Ticket,
  TicketHistory,
  CampusEvent,
  Registration,
} from "@campuscloud/shared";
export interface DeviceState extends Device {
  latest: Latest | null;
  freshness: string;
}
export interface DashboardData {
  rooms: number;
  bookings: number;
  pending: number;
  tickets: number;
  unread: number;
  devices: DeviceState[];
  upcoming: Booking[];
  pendingBookings: Booking[];
  recentNotifications: Notification[];
  scope: string;
  truncated: boolean;
}
export interface TokenResult {
  session: Omit<Session, "nonce">;
  token: string;
  expiresAt: string;
}
export interface RosterRow {
  studentId: string;
  displayName: string;
  record: Attendance | null;
}
export interface TicketData {
  ticket: Ticket;
  history: TicketHistory[];
  attachments: Attachment[];
}
export interface EventData extends CampusEvent {
  registration: Registration | null;
}
