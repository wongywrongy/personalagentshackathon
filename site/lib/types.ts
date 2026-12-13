export type BookingStatus = "Inquiry" | "Confirmed" | "Staffed" | "Done" | "Cancelled";
export const BOOKING_STATUSES: BookingStatus[] = ["Inquiry", "Confirmed", "Staffed", "Done", "Cancelled"];

export type PackageId = "classic" | "ceremonial" | "iced-bar";
export const PACKAGES: { value: PackageId; label: string; perGuest: number }[] = [
  { value: "classic", label: "Classic matcha bar", perGuest: 9 },
  { value: "ceremonial", label: "Ceremonial whisking", perGuest: 14 },
  { value: "iced-bar", label: "Iced bar", perGuest: 11 },
];
export const ADD_ONS = [
  { value: "cup-stamps", label: "Custom cup stamps" },
  { value: "oat-upgrade", label: "Oat milk only" },
  { value: "second-barista", label: "Second barista" },
];

export type InboxMessage = {
  id: string;
  from: string;
  fromName: string;
  to: string;
  subject: string;
  body: string;
  receivedAt: string;
  read: boolean;
  bookingId?: string;
};

export type ItineraryRow = { id: string; time: string; activity: string; durationMin: number; notes: string };
export type ChecklistItem = { id: string; label: string; done: boolean };
export type ActivityEntry = { at: string; text: string };

export type Booking = {
  id: string;
  client: string;
  contactName: string;
  contactEmail: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:MM
  endTime: string;
  address: string;
  headcount: number;
  package: PackageId;
  addOns: string[];
  status: BookingStatus;
  notes: string;
  itinerary: ItineraryRow[];
  checklist: ChecklistItem[];
  activity: ActivityEntry[];
  createdAt: string;
};

export type InventoryItem = {
  sku: string;
  item: string;
  unit: string;
  onHand: number;
  par: number;
  /** Units consumed per guest. */
  perGuest: number;
  supplierSku: string;
};

export type Rules = {
  spendCap: number;
  approvedPayees: string[];
  approvalEmail: string;
  requireReceipt: boolean;
};

export type Payment = {
  id: string;
  receipt: string;
  invoiceId: string;
  invoiceNumber: string;
  payee: string;
  amount: number;
  method: string;
  paidAt: string;
};

export type CatalogItem = { sku: string; name: string; packSize: string; price: number; category: string };
export type CartLine = { sku: string; qty: number };
export type Order = {
  id: string;
  lines: { sku: string; name: string; qty: number; price: number }[];
  total: number;
  shipDate: string;
  invoiceId: string;
  placedAt: string;
  poNumber: string;
};
export type Invoice = {
  id: string;
  number: string;
  payee: string;
  remitTo: string;
  description: string;
  amount: number;
  issued: string;
  due: string;
  status: "Open" | "Paid";
  paymentId?: string;
  orderId?: string;
};

export type Barista = {
  id: string;
  name: string;
  handle: string;
  role: string;
  skills: string[];
  rate: number;
  unavailable: string[]; // YYYY-MM-DD
  reply: "accept" | "decline";
};
export type Shift = {
  id: string;
  date: string;
  start: string;
  end: string;
  role: string;
  location: string;
  pay: number;
  bookingRef: string;
  assignee?: string; // barista id
  status: "Open" | "Offered" | "Filled";
  postedAt: string;
};
export type Channel = { id: string; name: string; kind: "channel" | "dm"; memberId?: string };
export type ChatMessage = { id: string; channelId: string; author: string; text: string; at: string };
export type PendingReply = { channelId: string; baristaId: string; dueAt: string; text: string; fillShiftId?: string; releaseShiftId?: string };

export type SandboxState = {
  scenario: string;
  seededAt: string;
  seq: number;
  inbox: InboxMessage[];
  bookings: Booking[];
  inventory: InventoryItem[];
  rules: Rules;
  payments: Payment[];
  leafline: { catalog: CatalogItem[]; cart: CartLine[]; orders: Order[]; invoices: Invoice[]; savedCard: { brand: string; last4: string; exp: string; name: string } };
  shiftboard: { team: Barista[]; shifts: Shift[]; channels: Channel[]; messages: ChatMessage[]; pending: PendingReply[] };
};
