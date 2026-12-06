import { can, type Role } from './admin/permissions';
import type { OrderPaymentPort } from './payment/types';

/**
 * Orders.
 *
 * An order is the record of what a customer bought and what they paid. It is
 * also the thing that most of the security rules in this store are about:
 * one customer must never read another customer's order, and a member of
 * staff must never read the order surface unless their role allows it.
 *
 * The store interface is the seam that keeps this module testable without a
 * database. The in-memory implementation below is the stand-in; the
 * PostgreSQL one is `public.orders` in `db/migrations/0001_core_schema.sql`,
 * with the row-level-security policies in `0003_rls_policies.sql` enforcing
 * the same rules at the database.
 */

/** The status of an order. */
export type OrderStatus =
  | 'pending'
  | 'paid'
  | 'packed'
  | 'shipped'
  | 'delivered'
  | 'cancelled'
  | 'refunded';

/** One line of an order. */
export type OrderLine = {
  variantId: string;
  sku: string;
  productName: string;
  quantity: number;
  unitPriceMinor: number;
  lineTotalMinor: number;
};

/** A placed order. */
export type Order = {
  id: string;
  orderNumber: string;
  /** Null for a guest order. A guest order is read through a signed link. */
  customerId: string | null;
  email: string;
  status: OrderStatus;
  lines: OrderLine[];
  subtotalMinor: number;
  discountMinor: number;
  shippingMinor: number;
  taxMinor: number;
  totalMinor: number;
  currency: string;
  couponCode: string | null;
  /** Stable for one checkout attempt. The same key can only make one order. */
  idempotencyKey: string;
  createdAt: string;
  updatedAt: string;
};

export interface OrderStore {
  insert(order: Order): void;
  update(order: Order): void;
  findById(id: string): Order | undefined;
  findByIdempotencyKey(key: string): Order | undefined;
  listByCustomer(customerId: string): Order[];
  listAll(): Order[];
}

/** The in-memory order store. */
export class InMemoryOrderStore implements OrderStore {
  private readonly orders = new Map<string, Order>();

  insert(order: Order): void {
    this.orders.set(order.id, order);
  }

  update(order: Order): void {
    this.orders.set(order.id, order);
  }

  findById(id: string): Order | undefined {
    return this.orders.get(id);
  }

  findByIdempotencyKey(key: string): Order | undefined {
    for (const order of this.orders.values()) {
      if (order.idempotencyKey === key) return order;
    }
    return undefined;
  }

  listByCustomer(customerId: string): Order[] {
    return [...this.orders.values()].filter((order) => order.customerId === customerId);
  }

  listAll(): Order[] {
    return [...this.orders.values()];
  }
}

/**
 * The result of asking for an order.
 *
 * `forbidden` means "this is not yours" and `not_found` means "there is no
 * such order". The two are kept apart inside the service so the reason can
 * be logged, but a route should answer both with the same 404 so that a
 * customer cannot probe for other people's order numbers.
 */
export type OrderReadResult =
  | { ok: true; order: Order }
  | { ok: false; reason: 'not_found' | 'forbidden' };

/**
 * Read an order as the customer who placed it.
 *
 * This is the check that stops customer A reading customer B's order by
 * changing the id in the URL. It is the object-level authorization check.
 */
export function readOrderForCustomer(
  store: OrderStore,
  orderId: string,
  customerId: string,
): OrderReadResult {
  const order = store.findById(orderId);
  if (!order) return { ok: false, reason: 'not_found' };
  if (!order.customerId || order.customerId !== customerId) {
    return { ok: false, reason: 'forbidden' };
  }
  return { ok: true, order };
}

/**
 * Read an order as a member of staff.
 *
 * The permission comes from the role matrix in `src/lib/admin/permissions.ts`.
 * A product manager may change products, but the order surface belongs to the
 * order manager, the support desk and the owner.
 */
export function readOrderForStaff(
  store: OrderStore,
  orderId: string,
  role: Role,
): OrderReadResult {
  if (!can(role, 'orders.read')) {
    return { ok: false, reason: 'forbidden' };
  }
  const order = store.findById(orderId);
  if (!order) return { ok: false, reason: 'not_found' };
  return { ok: true, order };
}

/**
 * The narrow view of the order store that the payment service uses.
 *
 * Keeping it narrow is what lets the payment logic be tested without an
 * order store that knows about everything else.
 */
export function createOrderPaymentPort(store: OrderStore): OrderPaymentPort {
  return {
    getOrderAmount(orderId: string): { amountMinor: number; currency: string } | null {
      const order = store.findById(orderId);
      if (!order) return null;
      return { amountMinor: order.totalMinor, currency: order.currency };
    },
    markPaid(orderId: string, at: string): void {
      const order = store.findById(orderId);
      if (!order) return;
      store.update({ ...order, status: 'paid', updatedAt: at });
    },
    markRefunded(orderId: string, at: string): void {
      const order = store.findById(orderId);
      if (!order) return;
      store.update({ ...order, status: 'refunded', updatedAt: at });
    },
    markFailed(orderId: string, at: string): void {
      const order = store.findById(orderId);
      if (!order) return;
      store.update({ ...order, status: 'cancelled', updatedAt: at });
    },
  };
}
