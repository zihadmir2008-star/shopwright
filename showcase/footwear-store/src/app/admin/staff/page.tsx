import type { Metadata } from 'next';
import { requireStaff, dbContextFor } from '@/lib/auth';
import { query } from '@/db/client';
import { updateUserRoleAction } from '@/app/actions/admin';

export const metadata: Metadata = { title: 'Staff & roles' };

export default async function AdminStaffPage() {
  const session = await requireStaff('staff.manage');
  const { role, ctx } = dbContextFor(session);

  const [staff, roles, permissions, rolePermissions] = await Promise.all([
    query<{
      id: string;
      email: string;
      firstName: string;
      lastName: string;
      roleCodes: string;
      grantedAt: string | null;
    }>(
      role,
      `SELECT p.id, p.email, p.first_name AS "firstName", p.last_name AS "lastName",
              COALESCE((SELECT string_agg(r.code, ', ') FROM user_roles ur
                          JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = p.id), '') AS "roleCodes",
              (SELECT to_char(MAX(ur2.granted_at), 'YYYY-MM-DD') FROM user_roles ur2
                WHERE ur2.user_id = p.id) AS "grantedAt"
         FROM profiles p
        WHERE EXISTS (SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id
                       WHERE ur.user_id = p.id AND r.is_staff)
        ORDER BY p.email`,
      [],
      ctx,
    ),
    query<{ id: string; code: string; name: string; description: string | null; isStaff: boolean }>(
      role,
      `SELECT id, code, name, description, is_staff AS "isStaff" FROM roles ORDER BY is_staff DESC, code`,
      [],
      ctx,
    ),
    query<{ code: string; description: string }>(
      role,
      'SELECT code, description FROM permissions ORDER BY code',
      [],
      ctx,
    ),
    query<{ roleCode: string; permissionCode: string }>(
      role,
      `SELECT r.code AS "roleCode", rp.permission_code AS "permissionCode"
         FROM role_permissions rp JOIN roles r ON r.id = rp.role_id
        ORDER BY r.code, rp.permission_code`,
      [],
      ctx,
    ),
  ]);

  const permsByRole = new Map<string, string[]>();
  for (const row of rolePermissions) {
    const list = permsByRole.get(row.roleCode) ?? [];
    list.push(row.permissionCode);
    permsByRole.set(row.roleCode, list);
  }

  return (
    <div>
      <header className="mb-6">
        <h1 className="text-2xl font-bold text-ink">Staff &amp; roles</h1>
        <p className="mt-1 text-sm text-ink-muted">
          {staff.length} staff account{staff.length === 1 ? '' : 's'} · {roles.length} roles
        </p>
      </header>

      <section className="rounded-2xl border border-line bg-surface-raised p-6">
        <h2 className="font-display text-lg font-bold text-ink">Staff accounts</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <caption className="sr-only">Staff accounts and their roles</caption>
            <thead className="border-b border-line bg-surface-sunken">
              <tr>
                {['Staff member', 'Current role', 'Granted', 'Set role'].map((h) => (
                  <th
                    key={h}
                    scope="col"
                    className="px-3 py-2 text-[11px] font-bold uppercase tracking-[0.12em] text-ink-muted"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {staff.map((member) => (
                <tr key={member.id} className="border-b border-line last:border-0">
                  <td className="px-3 py-3">
                    <span className="block font-semibold text-ink">
                      {member.firstName} {member.lastName}
                    </span>
                    <span className="block text-xs text-ink-muted">{member.email}</span>
                  </td>
                  <td className="px-3 py-3 text-xs capitalize text-ink-body">
                    {member.roleCodes || 'none'}
                  </td>
                  <td className="px-3 py-3 text-xs text-ink-muted">{member.grantedAt ?? '—'}</td>
                  <td className="px-3 py-3">
                    <form action={updateUserRoleAction} className="flex gap-2">
                      <input type="hidden" name="userId" value={member.id} />
                      <label htmlFor={`role-${member.id}`} className="sr-only">
                        Role for {member.email}
                      </label>
                      <select
                        id={`role-${member.id}`}
                        name="roleId"
                        defaultValue={
                          roles.find((r) => r.code === member.roleCodes.split(',')[0])?.id ?? ''
                        }
                        className="field-input h-9 w-48 py-0 text-xs"
                      >
                        {roles
                          .filter((r) => r.isStaff)
                          .map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.name}
                            </option>
                          ))}
                      </select>
                      <button type="submit" className="btn btn-secondary btn-sm">
                        Apply
                      </button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-6 rounded-2xl border border-line bg-surface-raised p-6">
        <h2 className="font-display text-lg font-bold text-ink">Permission matrix</h2>
        <p className="mt-1.5 text-sm text-ink-body">
          This matrix is the single source of truth. A permission here is enforced by the
          permission check <em>and</em> by the row-level security policy on the table it guards.
        </p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-xs">
            <caption className="sr-only">Which role holds which permission</caption>
            <thead className="border-b border-line bg-surface-sunken">
              <tr>
                <th
                  scope="col"
                  className="px-3 py-2 text-[11px] font-bold uppercase tracking-[0.12em] text-ink-muted"
                >
                  Permission
                </th>
                {roles
                  .filter((r) => r.isStaff)
                  .map((r) => (
                    <th
                      key={r.id}
                      scope="col"
                      className="px-2 py-2 text-center text-[11px] font-bold uppercase tracking-[0.08em] text-ink-muted"
                    >
                      {r.code.replace('_', ' ')}
                    </th>
                  ))}
              </tr>
            </thead>
            <tbody>
              {permissions.map((permission) => (
                <tr key={permission.code} className="border-b border-line last:border-0">
                  <th scope="row" className="px-3 py-2 text-left font-semibold text-ink">
                    {permission.code}
                    <span className="block font-normal text-ink-muted">{permission.description}</span>
                  </th>
                  {roles
                    .filter((r) => r.isStaff)
                    .map((r) => {
                      const granted = (permsByRole.get(r.code) ?? []).includes(permission.code);
                      return (
                        <td key={r.id} className="px-2 py-2 text-center">
                          <span
                            aria-label={granted ? 'granted' : 'not granted'}
                            className={
                              granted
                                ? 'inline-block h-2.5 w-2.5 rounded-pill bg-success'
                                : 'inline-block h-2.5 w-2.5 rounded-pill border border-line-strong'
                            }
                          />
                        </td>
                      );
                    })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
