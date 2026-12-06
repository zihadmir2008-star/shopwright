/**
 * Roles and permissions for the back-office.
 *
 * The matrix is the single answer to "may this person do that?". The admin
 * screens ask `can` before they render an action, and the service layer
 * calls `assertPermission` before it changes anything, so a hidden button is
 * never the only thing standing between a request and a change.
 *
 * The matrix is also the definition of who is staff. A role that holds no
 * permission at all is a customer, and a customer is refused by the
 * back-office guard before any permission is considered.
 */

export const ROLES = ['owner', 'product_manager', 'order_manager', 'support', 'customer'] as const;

export type Role = (typeof ROLES)[number];

export const PERMISSIONS = [
  'admin.access',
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

/**
 * The permission that admits someone to the back-office at all.
 * Every staff role holds it; a customer does not.
 */
export const BACKOFFICE_ACCESS: Permission = 'admin.access';

/** What each role may do. A role that is not listed may do nothing. */
export const ROLE_PERMISSIONS: Readonly<Record<Role, readonly Permission[]>> = {
  owner: PERMISSIONS,
  product_manager: [
    'admin.access',
    'products.read',
    'products.write',
    'reviews.moderate',
  ],
  order_manager: ['admin.access', 'orders.read', 'orders.write'],
  support: ['admin.access', 'orders.read', 'customers.read'],
  customer: [],
};

/** True when the role holds the permission. */
export function can(role: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}

/**
 * True when the role is a member of the shop's staff.
 * A customer holds no permission, so it is not staff.
 */
export function isStaff(role: Role): boolean {
  return ROLE_PERMISSIONS[role].length > 0;
}

/** True when the value names a role. A session that names anything else is refused. */
export function isRole(value: unknown): value is Role {
  return typeof value === 'string' && (ROLES as readonly string[]).includes(value);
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
