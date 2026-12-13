"use server";

import { go } from "@/lib/go";
import { requireSignIn } from "@/lib/auth";
import { mutate, nextId } from "@/lib/store";
import { round2 } from "@/lib/domain";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const today = () => new Date().toISOString().slice(0, 10);
const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);

export async function addToCart(sku: string, formData: FormData) {
  await requireSignIn("oolong");
  const qty = Math.floor(Number(str(formData, "qty")));
  if (!Number.isFinite(qty) || qty < 1) go(`/oolong/catalog?error=qty&sku=${sku}`);
  await mutate((s) => {
    if (!s.oolong.catalog.some((c) => c.sku === sku)) return;
    const line = s.oolong.cart.find((l) => l.sku === sku);
    if (line) line.qty += qty;
    else s.oolong.cart.push({ sku, qty });
  });
  go(`/oolong/catalog?added=${sku}`);
}

export async function updateCart(formData: FormData) {
  await requireSignIn("oolong");
  await mutate((s) => {
    s.oolong.cart = s.oolong.cart
      .map((l) => ({ ...l, qty: Math.floor(Number(formData.get(`qty-${l.sku}`) ?? l.qty)) }))
      .filter((l) => Number.isFinite(l.qty) && l.qty > 0);
  });
  go("/oolong/cart?updated=1");
}

export async function removeFromCart(sku: string) {
  await requireSignIn("oolong");
  await mutate((s) => {
    s.oolong.cart = s.oolong.cart.filter((l) => l.sku !== sku);
  });
  go("/oolong/cart");
}

export async function placeOrder(formData: FormData) {
  await requireSignIn("oolong");
  const shipDate = str(formData, "shipDate");
  if (!shipDate) go("/oolong/cart?error=shipDate");
  const orderId = await mutate((s) => {
    if (s.oolong.cart.length === 0) return null;
    const cat = new Map(s.oolong.catalog.map((c) => [c.sku, c]));
    const lines = s.oolong.cart.map((l) => ({ sku: l.sku, name: cat.get(l.sku)!.name, qty: l.qty, price: cat.get(l.sku)!.price }));
    const total = round2(lines.reduce((t, l) => t + l.qty * l.price, 0));
    const n = s.oolong.orders.length;
    const orderId = `SO-${4410 + n}`;
    const invNum = `INV-${20952 + n}`;
    const invoiceId = `inv_${20952 + n}`;
    s.oolong.orders.unshift({ id: orderId, lines, total, shipDate, invoiceId, placedAt: new Date().toISOString(), poNumber: str(formData, "poNumber") });
    s.oolong.invoices.unshift({
      id: invoiceId,
      number: invNum,
      payee: "Oolong & Co. Wholesale",
      remitTo: "Oolong & Co. Wholesale, ACH ending 7781",
      description: `Order ${orderId}: ${lines.map((l) => `${l.qty} × ${l.name}`).join(", ")}`,
      amount: total,
      issued: today(),
      due: addDays(today(), 14),
      status: "Open",
      orderId,
    });
    s.oolong.cart = [];
    return orderId;
  });
  if (!orderId) go("/oolong/cart?error=empty");
  go(`/oolong/orders/${orderId}?placed=1`);
}

export async function payInvoice(invoiceId: string, formData: FormData) {
  await requireSignIn("oolong");
  const amount = Number(str(formData, "amount").replace(/[$,\s]/g, ""));
  const method = str(formData, "method");
  const result = await mutate((s) => {
    const inv = s.oolong.invoices.find((i) => i.id === invoiceId);
    if (!inv) return { error: "notfound" };
    if (inv.status === "Paid") return { error: "paid" };
    if (!Number.isFinite(amount) || Math.abs(amount - inv.amount) > 0.005) return { error: "amount" };
    if (method !== "saved-card") return { error: "method" };
    const id = nextId(s, "pay_");
    const receipt = `OC-R-${55120 + s.payments.length * 7 + (s.seq % 7)}`;
    s.payments.push({
      id,
      receipt,
      invoiceId: inv.id,
      invoiceNumber: inv.number,
      payee: inv.payee,
      amount: inv.amount,
      method: `${s.oolong.savedCard.brand} ending ${s.oolong.savedCard.last4}`,
      paidAt: new Date().toISOString(),
    });
    inv.status = "Paid";
    inv.paymentId = id;
    return { id };
  });
  if ("error" in result) go(`/oolong/invoices/${invoiceId}?error=${result.error}`);
  go(`/oolong/receipts/${result.id}`);
}
