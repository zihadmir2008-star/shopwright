import Link from 'next/link';
import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';

import { Price } from '@/components/price';
import { ORDER_SUMMARY_COOKIE } from '@/lib/cart';
import { orderReferenceSchema } from '@/lib/validation';

type OrderItem = {
  name: string;
  quantity: number;
  unitPriceMinor: number;
};

type OrderSummary = {
  orderId: string;
  email: string;
  items: OrderItem[];
  subtotalMinor: number;
  shippingMinor: number;
  taxMinor: number;
  totalMinor: number;
  currency: string;
};

function isOrderItem(entry: unknown): entry is OrderItem {
  if (typeof entry !== 'object' || entry === null) return false;
  const candidate = entry as { name?: unknown; quantity?: unknown; unitPriceMinor?: unknown };
  return (
    typeof candidate.name === 'string' &&
    typeof candidate.quantity === 'number' &&
    typeof candidate.unitPriceMinor === 'number'
  );
}

function readOrder(raw: string | undefined): OrderSummary | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(decodeURIComponent(raw));
    if (typeof parsed !== 'object' || parsed === null) return null;
    const candidate = parsed as Partial<OrderSummary>;
    if (typeof candidate.orderId !== 'string') return null;
    if (!Array.isArray(candidate.items)) return null;
    const items = candidate.items.filter(isOrderItem);
    return {
      orderId: candidate.orderId,
      email: typeof candidate.email === 'string' ? candidate.email : '',
      items,
      subtotalMinor: typeof candidate.subtotalMinor === 'number' ? candidate.subtotalMinor : 0,
      shippingMinor: typeof candidate.shippingMinor === 'number' ? candidate.shippingMinor : 0,
      taxMinor: typeof candidate.taxMinor === 'number' ? candidate.taxMinor : 0,
      totalMinor: typeof candidate.totalMinor === 'number' ? candidate.totalMinor : 0,
      currency: typeof candidate.currency === 'string' ? candidate.currency : '{{currency}}',
    };
  } catch {
    return null;
  }
}

export default async function OrderConfirmationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  if (!orderReferenceSchema.safeParse(id).success) {
    notFound();
  }

  const store = await cookies();
  const order = readOrder(store.get(ORDER_SUMMARY_COOKIE)?.value);
  const isThisOrder = order !== null && order.orderId === id;

  return (
    <div className="mx-auto max-w-3xl px-4 py-16">
      <p className="text-sm uppercase tracking-[0.2em] text-black/60">Order received</p>
      <h1 className="mt-3 font-heading text-3xl">Thank you for your order</h1>
      <p className="mt-3 text-black/75">
        Your order number is <span className="font-semibold">{id}</span>. We have sent the details to
        your email address.
      </p>

      {isThisOrder && order ? (
        <section aria-labelledby="summary-heading" className="mt-10 rounded-lg border border-black/10 bg-white p-6">
          <h2 id="summary-heading" className="font-heading text-xl">
            What you ordered
          </h2>
          <ul className="mt-4 space-y-2 text-sm">
            {order.items.map((item) => (
              <li key={item.name} className="flex justify-between gap-4">
                <span>
                  {item.name} &times; {item.quantity}
                </span>
                <span>
                  <Price minor={item.unitPriceMinor * item.quantity} currency={order.currency} />
                </span>
              </li>
            ))}
          </ul>
          <dl className="mt-4 space-y-2 border-t border-black/10 pt-4 text-sm">
            <div className="flex justify-between">
              <dt>Subtotal</dt>
              <dd>
                <Price minor={order.subtotalMinor} currency={order.currency} />
              </dd>
            </div>
            <div className="flex justify-between">
              <dt>Shipping</dt>
              <dd>
                <Price minor={order.shippingMinor} currency={order.currency} />
              </dd>
            </div>
            <div className="flex justify-between">
              <dt>Tax</dt>
              <dd>
                <Price minor={order.taxMinor} currency={order.currency} />
              </dd>
            </div>
            <div className="flex justify-between border-t border-black/10 pt-2 text-base font-semibold">
              <dt>Total</dt>
              <dd>
                <Price minor={order.totalMinor} currency={order.currency} />
              </dd>
            </div>
          </dl>
          <p className="mt-4 text-xs text-black/70">
            The order is recorded as pending until {{primaryPaymentProvider}} confirms the payment.
            You will get an email the moment it does.
          </p>
        </section>
      ) : (
        <p className="mt-8 rounded-lg border border-black/10 bg-white p-6 text-sm text-black/75">
          The summary of this order is not held in this browser session. The confirmation email carries
          the same details, and quoting the order number above is enough for us to find it.
        </p>
      )}

      <p className="mt-8">
        <Link href="/shop" className="inline-flex min-h-11 items-center underline underline-offset-4">
          Back to the collection
        </Link>
      </p>
    </div>
  );
}
