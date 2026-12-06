/**
 * The guard that stands in front of the back-office.
 *
 * The rule is deny by default. A request is admitted only when it carries a
 * session, the session belongs to someone who is staff, and the staff
 * member holds the permission the surface needs. Anything else — no session,
 * an expired session, a session for a customer, a staff member without the
 * permission — is refused, and the refusal happens on the server before the
 * surface is served.
 *
 * The decision is a pure function of the session and the permission, so it
 * can be driven from a test without a browser, a database or a request. The
 * three entry points below are the ways the back-office is reached: a page,
 * a route handler and a server action. They share one decision and differ
 * only in how the refusal is reported.
 */

import { BACKOFFICE_ACCESS, can, type Permission, type Role } from './permissions';

/**
 * The identity a request is judged by.
 *
 * It is resolved on the server from the session and never from anything the
 * browser can set freely. There is no way to construct one by sending a
 * header or a form field.
 */
export type AdminSession = {
  userId: string;
  role: Role;
};

/** Why a request was refused. */
export type DenialReason = 'no-session' | 'not-staff' | 'missing-permission';

export type AdminAllowance = {
  allowed: true;
  role: Role;
  /** The session that was admitted, so the caller does not have to keep it. */
  session: AdminSession;
};

export type AdminRefusal = {
  allowed: false;
  reason: DenialReason;
  /** 401 when nobody is signed in, 403 when the account is not allowed. */
  status: 401 | 403;
  message: string;
};

export type AdminDecision = AdminAllowance | AdminRefusal;

const REFUSALS: Record<DenialReason, { status: 401 | 403; message: string }> = {
  'no-session': {
    status: 401,
    message: 'This back-office area needs a signed-in staff session.',
  },
  'not-staff': {
    status: 403,
    message: 'This account is not a member of the staff.',
  },
  'missing-permission': {
    status: 403,
    message: 'This staff account does not hold the permission this area needs.',
  },
};

function refuse(reason: DenialReason): AdminRefusal {
  const { status, message } = REFUSALS[reason];
  return { allowed: false, reason, status, message };
}

/**
 * The refusal, thrown where throwing is the right way to stop.
 * A server action uses this: the action body never runs after it is thrown.
 */
export class AdminAccessError extends Error {
  readonly reason: DenialReason;
  readonly status: 401 | 403;

  constructor(reason: DenialReason) {
    super(REFUSALS[reason].message);
    this.name = 'AdminAccessError';
    this.reason = reason;
    this.status = REFUSALS[reason].status;
  }
}

/**
 * Decide whether a request may reach a surface.
 *
 * The order matters. A session is checked first, so an anonymous caller is
 * never told whether the account it might have is staff.
 */
export function checkAdminAccess(
  session: AdminSession | null | undefined,
  permission: Permission,
): AdminDecision {
  if (!session || !session.userId) return refuse('no-session');
  if (!can(session.role, BACKOFFICE_ACCESS)) return refuse('not-staff');
  if (!can(session.role, permission)) return refuse('missing-permission');
  return { allowed: true, role: session.role, session };
}

/**
 * A page. The refusal is returned so the page can render it.
 */
export function guardAdminPage(
  session: AdminSession | null | undefined,
  permission: Permission,
): AdminDecision {
  return checkAdminAccess(session, permission);
}

/**
 * A route handler. The refusal is returned so the handler can answer with
 * it instead of throwing.
 */
export function guardAdminRoute(
  session: AdminSession | null | undefined,
  permission: Permission,
): AdminDecision {
  return checkAdminAccess(session, permission);
}

/**
 * A server action. The refusal throws, so the body of the action never runs.
 */
export function guardAdminAction(
  session: AdminSession | null | undefined,
  permission: Permission,
): Role {
  const decision = checkAdminAccess(session, permission);
  if (!decision.allowed) throw new AdminAccessError(decision.reason);
  return decision.role;
}
