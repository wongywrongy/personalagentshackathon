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
  assignee?: string; // barista id: who it is offered to, else the first on the crew
  needed?: number; // baristas this shift needs (default 2)
  assignees?: string[]; // baristas who accepted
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
  primitive: { catalog: CatalogItem[]; cart: CartLine[]; orders: Order[]; invoices: Invoice[]; savedCard: { brand: string; last4: string; exp: string; name: string } };
  smol: { team: Barista[]; shifts: Shift[]; channels: Channel[]; messages: ChatMessage[]; pending: PendingReply[] };
  requests: RequestRecord[];
  clientInvoices: ClientInvoice[];
};

/** The bill MatchaNotté sends the client after the job is staffed. Paid on /pay/<id> (simulated). */
export type ClientInvoice = {
  id: string;
  threadId?: string;
  clientName: string;
  company?: string;
  contactEmail: string;
  bookingId?: string;
  lines: { label: string; qty: number; unit: number; amount: number }[];
  total: number;
  status: "sent" | "paid";
  sentAt: string;
  paidAt?: string;
};

/** A short form the agent sends a client, holding only the facts their email left out. */
export type FieldType = "date" | "time" | "text" | "number" | "choice" | "toggle";
export type RequestField = { id: string; label: string; type: FieldType; options?: { value: string; label: string }[]; required?: boolean };
export type RequestRecord = {
  id: string;
  status: "open" | "submitted";
  clientName: string;
  company: string;
  contactEmail: string;
  known: { label: string; value: string }[];
  fields: RequestField[];
  answers: Record<string, string | boolean>;
  /** The agent's own notes (original email, extracted details) so a run can resume later. */
  context?: Record<string, unknown>;
  createdAt: string;
  submittedAt?: string;
};

/** The live agent run shown on the run view at /. */
export type StepKey = "email" | "form_sent" | "form_submitted" | "booking" | "itinerary" | "supplies" | "staffing" | "invoice";
export type StepState = "waiting" | "running" | "done" | "failed";
export const RUN_STEPS: { key: StepKey; label: string; via: string }[] = [
  { key: "email", label: "Email in", via: "Primitive" },
  { key: "form_sent", label: "Form sent", via: "Primitive reply" },
  { key: "form_submitted", label: "Form back", via: "Client" },
  { key: "booking", label: "Booking", via: "Notte · Trace HQ" },
  { key: "itinerary", label: "Itinerary", via: "OpenAI" },
  { key: "supplies", label: "Money out", via: "supplier bill ≤ $50" },
  { key: "staffing", label: "Staffing", via: "Notte · Smol Teams" },
  { key: "invoice", label: "Money in", via: "client invoice" },
];
export type LogRow = { at: string; kind: string; text: string; tone?: "paid" | "refused" | "skipped" };
export type GuardVerdict = { label: string; verdict: "allowed" | "refused"; reason: string; amount: number; at: string; invoice?: string; receipt?: string };
export type RunStatus = "queued" | "running" | "waiting on form" | "waiting on payment" | "stopped" | "done";
/** One client thread: keyed by threadId (the inbound email id). */
export type Run = {
  threadId: string;
  clientName?: string;
  company?: string;
  subject?: string;
  requestId?: string;
  bookingId?: string;
  itineraryUrl?: string;
  invoice?: { id: string; total: number; status: "sent" | "paid"; url?: string };
  status: RunStatus;
  stoppedReason?: string;
  startedAt: string;
  updatedAt: string;
  title?: string;
  steps: { key: StepKey; state: StepState; at?: string }[];
  spent: number;
  cap: number;
  traceUrl?: string;
  replays: { lane: string; url: string }[];
  smol?: { machineId?: string; image?: string; network?: string; ttl?: number | string; keys?: string };
  model?: string;
  guard: GuardVerdict[];
  /** open bills the agent chose not to pay, each with its own reason (no payment attempted, no guard call) */
  skipped?: { invoice: string; label: string; amount: number; reason: string; at: string }[];
  /** the activity log: one row per decision, money event and outcome */
  log?: LogRow[];
  email: { theirs?: string; receivedAt?: string; ourReply?: string; formUrl?: string; answers?: Record<string, string | boolean>; invoiceEmail?: string };
};
export type RunSummary = Pick<Run, "threadId" | "clientName" | "company" | "subject" | "status" | "stoppedReason" | "updatedAt" | "startedAt"> & {
  doneSteps: number;
  dots: StepState[];
};
