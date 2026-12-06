import { describe, it, expect } from 'vitest';

import {
  AdminAccessError,
  checkAdminAccess,
  guardAdminAction,
  guardAdminPage,
  guardAdminRoute,
  type AdminSession,
} from '../src/lib/admin/guard';
import {
  readSigningSecret,
  signSession,
  verifySessionToken,
} from '../src/lib/admin/session-token';
import { ADMIN_SURFACES, adminEntryFor } from '../src/lib/admin/registry';
import { BACKOFFICE_ACCESS, can, isStaff, ROLES } from '../src/lib/admin/permissions';

/**
 * The four callers the guard has to tell apart.
 *
 * The back-office is closed by default, so the rule under test is not "who
 * is allowed in" but "who is refused, and with what reason".
 */
const ANONYMOUS = null;
const CUSTOMER: AdminSession = { userId: 'customer-1', role: 'customer' };
const SUPPORT: AdminSession = { userId: 'support-1', role: 'support' };
const OWNER: AdminSession = { userId: 'owner-1', role: 'owner' };

const SECRET = 'a-secret-that-is-long-enough-to-be-trusted-000';

describe('who may reach the back-office', () => {
  it('refuses an anonymous caller', () => {
    const decision = checkAdminAccess(ANONYMOUS, 'products.read');
    expect(decision.allowed).toBe(false);
    expect(decision.allowed === false && decision.reason).toBe('no-session');
    expect(decision.allowed === false && decision.status).toBe(401);
  });

  it('refuses a signed-in customer', () => {
    const decision = checkAdminAccess(CUSTOMER, 'products.read');
    expect(decision.allowed).toBe(false);
    expect(decision.allowed === false && decision.reason).toBe('not-staff');
    expect(decision.allowed === false && decision.status).toBe(403);
  });

  it('refuses a staff member who does not hold the permission', () => {
    const decision = checkAdminAccess(SUPPORT, 'products.write');
    expect(decision.allowed).toBe(false);
    expect(decision.allowed === false && decision.reason).toBe('missing-permission');
    expect(decision.allowed === false && decision.status).toBe(403);
  });

  it('admits a staff member who holds the permission', () => {
    const decision = checkAdminAccess(OWNER, 'products.read');
    expect(decision.allowed).toBe(true);
    expect(decision.allowed === true && decision.role).toBe('owner');
    expect(decision.allowed === true && decision.session.userId).toBe('owner-1');
  });

  it('admits a staff member for the permission that role actually holds', () => {
    expect(checkAdminAccess(SUPPORT, 'orders.read').allowed).toBe(true);
    expect(checkAdminAccess(SUPPORT, 'products.read').allowed).toBe(false);
  });

  it('refuses a session with no user id', () => {
    const decision = checkAdminAccess({ userId: '', role: 'owner' }, 'products.read');
    expect(decision.allowed).toBe(false);
    expect(decision.allowed === false && decision.reason).toBe('no-session');
  });
});

describe('a page', () => {
  it('refuses an anonymous caller', () => {
    expect(guardAdminPage(ANONYMOUS, 'products.read').allowed).toBe(false);
  });

  it('refuses a signed-in customer', () => {
    expect(guardAdminPage(CUSTOMER, 'products.read').allowed).toBe(false);
  });

  it('refuses a staff member who does not hold the permission', () => {
    expect(guardAdminPage(SUPPORT, 'products.write').allowed).toBe(false);
  });

  it('admits a staff member who holds the permission', () => {
    expect(guardAdminPage(OWNER, 'products.read').allowed).toBe(true);
  });
});

describe('a route handler', () => {
  it('refuses an anonymous caller with a 401', () => {
    const decision = guardAdminRoute(ANONYMOUS, 'admin.access');
    expect(decision.allowed).toBe(false);
    expect(decision.allowed === false && decision.status).toBe(401);
  });

  it('refuses a signed-in customer with a 403', () => {
    const decision = guardAdminRoute(CUSTOMER, 'admin.access');
    expect(decision.allowed).toBe(false);
    expect(decision.allowed === false && decision.status).toBe(403);
  });

  it('refuses a staff member who does not hold the permission', () => {
    expect(guardAdminRoute(SUPPORT, 'settings.write').allowed).toBe(false);
  });

  it('admits a staff member who holds the permission', () => {
    expect(guardAdminRoute(OWNER, 'admin.access').allowed).toBe(true);
  });
});

describe('a server action', () => {
  it('refuses an anonymous caller by throwing', () => {
    expect(() => guardAdminAction(ANONYMOUS, 'admin.access')).toThrow(AdminAccessError);
  });

  it('refuses a signed-in customer by throwing', () => {
    expect(() => guardAdminAction(CUSTOMER, 'admin.access')).toThrow(AdminAccessError);
  });

  it('refuses a staff member who does not hold the permission by throwing', () => {
    expect(() => guardAdminAction(SUPPORT, 'settings.write')).toThrow(AdminAccessError);
  });

  it('admits a staff member who holds the permission', () => {
    expect(guardAdminAction(OWNER, 'admin.access')).toBe('owner');
  });

  it('carries the reason in the error, so the caller can tell them apart', () => {
    try {
      guardAdminAction(CUSTOMER, 'admin.access');
      expect.unreachable('the action should have been refused');
    } catch (error) {
      expect(error).toBeInstanceOf(AdminAccessError);
      expect((error as AdminAccessError).reason).toBe('not-staff');
      expect((error as AdminAccessError).status).toBe(403);
    }
  });
});

describe('the signed session', () => {
  it('verifies a token it signed', () => {
    const exp = Math.floor(Date.now() / 1000) + 3600;
    const token = signSession({ sub: 'owner-1', role: 'owner', exp }, SECRET);
    expect(verifySessionToken(token, SECRET)).toEqual({ userId: 'owner-1', role: 'owner' });
  });

  it('refuses a token whose payload was changed', () => {
    const exp = Math.floor(Date.now() / 1000) + 3600;
    const token = signSession({ sub: 'customer-1', role: 'customer', exp }, SECRET);
    const [body, signature] = token.split('.');
    const forged = Buffer.from(
      JSON.stringify({ sub: 'owner-1', role: 'owner', exp }),
      'utf8',
    ).toString('base64url');
    expect(verifySessionToken(`${forged}.${signature}`, SECRET)).toBeNull();
    expect(body).not.toBe(forged);
  });

  it('refuses a token signed with another secret', () => {
    const exp = Math.floor(Date.now() / 1000) + 3600;
    const token = signSession({ sub: 'owner-1', role: 'owner', exp }, SECRET);
    expect(verifySessionToken(token, 'another-secret-that-is-long-enough-0000')).toBeNull();
  });

  it('refuses a token that has expired', () => {
    const exp = Math.floor(Date.now() / 1000) - 1;
    const token = signSession({ sub: 'owner-1', role: 'owner', exp }, SECRET);
    expect(verifySessionToken(token, SECRET)).toBeNull();
  });

  it('refuses a token that names a role that does not exist', () => {
    const exp = Math.floor(Date.now() / 1000) + 3600;
    const token = signSession({ sub: 'owner-1', role: 'superuser', exp }, SECRET);
    expect(verifySessionToken(token, SECRET)).toBeNull();
  });

  it('refuses a token that is not a token', () => {
    expect(verifySessionToken('nonsense', SECRET)).toBeNull();
    expect(verifySessionToken('', SECRET)).toBeNull();
  });

  it('has no secret to fall back on, so every session is refused', () => {
    expect(readSigningSecret({})).toBeNull();
    expect(readSigningSecret({ SESSION_SECRET: 'too-short' })).toBeNull();
    expect(readSigningSecret({ SESSION_SECRET: SECRET })).toBe(SECRET);
  });
});

describe('the registry of the back-office', () => {
  it('lists the layout, the page, the route handler and the action', () => {
    const files = ADMIN_SURFACES.map((entry) => entry.file);
    expect(files).toContain('admin/layout.tsx');
    expect(files).toContain('admin/page.tsx');
    expect(files).toContain('admin/api/session/route.ts');
    expect(files).toContain('admin/actions.ts');
  });

  it('names a permission for every surface', () => {
    for (const entry of ADMIN_SURFACES) {
      expect(typeof entry.permission).toBe('string');
      expect(entry.permission.length).toBeGreaterThan(0);
    }
  });

  it('knows the entry for a registered file', () => {
    expect(adminEntryFor('admin/page.tsx')?.surface).toBe('page');
    expect(adminEntryFor('admin/actions.ts')?.surface).toBe('action');
  });

  it('returns nothing for a file that is not registered', () => {
    expect(adminEntryFor('admin/orders/page.tsx')).toBeNull();
  });
});

describe('the permission matrix', () => {
  it('gives every staff role the back-office and gives a customer nothing', () => {
    for (const role of ROLES) {
      if (role === 'customer') {
        expect(can(role, BACKOFFICE_ACCESS)).toBe(false);
        expect(isStaff(role)).toBe(false);
      } else {
        expect(can(role, BACKOFFICE_ACCESS)).toBe(true);
        expect(isStaff(role)).toBe(true);
      }
    }
  });
});
