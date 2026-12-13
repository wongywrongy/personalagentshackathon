"use server";

import { go } from "@/lib/go";
import { requireSignIn } from "@/lib/auth";
import { mutate, nextId } from "@/lib/store";
import { round2 } from "@/lib/domain";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const today = () => new Date().toISOString().slice(0, 10);
const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);

export async function addToCart(sku: string, formData: FormData) {
  await requireSignIn("primitive");
  const qty = Math.floor(Number(str(formData, "qty")));
  if (!Number.isFinite(qty) || qty < 1) go(`/primitive/catalog?error=qty&sku=${sku}`);
  await mutate((s) => {
    if (!s.primitive.catalog.some((c) => c.sku === sku)) return;
    const line = s.primitive.cart.find((l) => l.sku === sku);
    if (line) line.qty += qty;
    else s.primitive.cart.push({ sku, qty });
  });
  go(`/primitive/catalog?added=${sku}`);
}

export async function updateCart(formData: FormData) {
  await requireSignIn("primitive");
  await mutate((s) => {
    s.primitive.cart = s.primitive.cart
      .map((l) => ({ ...l, qty: Math.floor(Number(formData.get(`qty-${l.sku}`) ?? l.qty)) }))
      .filter((l) => Number.isFinite(l.qty) && l.qty > 0);
  });
  go("/primitive/cart?updated=1");
}

export async function removeFromCart(sku: string) {
  await requireSignIn("primitive");
  await mutate((s) => {
    s.primitive.cart = s.primitive.cart.filter((l) => l.sku !== sku);
  });
  go("/primitive/cart");
}

export async function placeOrder(formData: FormData) {
  await requireSignIn("primitive");
  const shipDate = str(formData, "shipDate");
  if (!shipDate) go("/primitive/cart?error=shipDate");
  const orderId = await mutate((s) => {
    if (s.primitive.cart.length === 0) return null;
    const cat = new Map(s.primitive.catalog.map((c) => [c.sku, c]));
    const lines = s.primitive.cart.map((l) => ({ sku: l.sku, name: cat.get(l.sku)!.name, qty: l.qty, price: cat.get(l.sku)!.price }));
    const total = round2(lines.reduce((t, l) => t + l.qty * l.price, 0));
    const n = s.primitive.orders.length;
    const orderId = `SO-${4410 + n}`;
    const invNum = `INV-${20952 + n}`;
    const invoiceId = `inv_${20952 + n}`;
    s.primitive.orders.unshift({ id: orderId, lines, total, shipDate, invoiceId, placedAt: new Date().toISOString(), poNumber: str(formData, "poNumber") });
    s.primitive.invoices.unshift({
      id: invoiceId,
      number: invNum,
      payee: "Primitive Wholesale Inc.",
      remitTo: "Primitive Wholesale Inc., ACH ending 7781",
      description: `Order ${orderId}: ${lines.map((l) => `${l.qty} × ${l.name}`).join(", ")}`,
      amount: total,
      issued: today(),
      due: addDays(today(), 14),
      status: "Open",
      orderId,
    });
    s.primitive.cart = [];
    return orderId;
  });
  if (!orderId) go("/primitive/cart?error=empty");
  go(`/primitive/orders/${orderId}?placed=1`);
}

export async function payInvoice(invoiceId: string, formData: FormData) {
  await requireSignIn("primitive");
  const amount = Number(str(formData, "amount").replace(/[$,\s]/g, ""));
  const method = str(formData, "method");
  const result = await mutate((s) => {
    const inv = s.primitive.invoices.find((i) => i.id === invoiceId);
    if (!inv) return { error: "notfound" };
    if (inv.status === "Paid") return { error: "paid" };
    if (!Number.isFinite(amount) || Math.abs(amount - inv.amount) > 0.005) return { error: "amount" };
    if (method !== "saved-card") return { error: "method" };
    const id = nextId(s, "pay_");
    const receipt = `PW-R-${55120 + s.payments.length * 7 + (s.seq % 7)}`;
    s.payments.push({
      id,
      receipt,
      invoiceId: inv.id,
      invoiceNumber: inv.number,
      payee: inv.payee,
      amount: inv.amount,
      method: `${s.primitive.savedCard.brand} ending ${s.primitive.savedCard.last4}`,
      paidAt: new Date().toISOString(),
    });
    inv.status = "Paid";
    inv.paymentId = id;
    return { id };
  });
  if ("error" in result) go(`/primitive/invoices/${invoiceId}?error=${result.error}`);
  go(`/primitive/receipts/${result.id}`);
}
