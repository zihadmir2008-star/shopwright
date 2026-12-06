/**
 * Roles and permissions for the back-office.
 *
 * The matrix is the single answer to "may this person do that?". The admin
 * screens ask `can` before they render an action, and the service layer
 * calls `assertPermission` before it changes anything, so a hidden button is
 * never the only thing standing between a request and a change.
 */

export const ROLES = ['owner', 'product_manager', 'order_manager', 'support', 'customer'] as const;

export type Role = (typeof ROLES)[number];

export const PERMISSIONS = [
  'products.read',
  'products.write',
  'orders.read',
  'orders.write',
  'coupons.write',
  'reviews.moderate',
  'customers.read',
  'settings.write',
  'staff.manage',
] as const;

export type Permission = (typeof PERMISSIONS)[number];

/** What each role may do. A role that is not listed may do nothing. */
export const ROLE_PERMISSIONS: Readonly<Record<Role, readonly Permission[]>> = {
  owner: PERMISSIONS,
  product_manager: ['products.read', 'products.write', 'reviews.moderate'],
  order_manager: ['orders.read', 'orders.write'],
  support: ['orders.read', 'customers.read'],
  customer: [],
};

/** True when the role holds the permission. */
export function can(role: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}

/**
 * Throw when the role does not hold the permission.
 * The service layer calls this so a denied request fails loudly instead of
 * quietly doing nothing.
 */
export function assertPermission(role: Role, permission: Permission): void {
  if (!can(role, permission)) {
    throw new Error(`Role "${role}" is not allowed to use "${permission}".`);
  }
}

/** Every permission a role holds, for a screen that shows what is allowed. */
export function permissionsFor(role: Role): readonly Permission[] {
  return ROLE_PERMISSIONS[role];
}
