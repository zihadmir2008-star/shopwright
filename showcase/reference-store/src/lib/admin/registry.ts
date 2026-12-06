/**
 * The registry of the back-office surface.
 *
 * Every file that serves the back-office is listed here with the permission
 * it needs. The registry is what makes the guard checkable: the scaffold
 * regression test walks `src/app/admin`, and a file that is not in this
 * registry — a new page, a new route handler, a new server action — fails
 * the test. A route cannot be added without saying who may reach it.
 *
 * `guard` says where the check happens. `self` means the file calls the
 * guard itself. `layout` means the back-office layout guards the page, so
 * the page does not repeat the call.
 */

import type { Permission } from './permissions';

/** The kinds of file that can serve the back-office. */
export type AdminSurface = 'layout' | 'page' | 'route' | 'action';

export type AdminEntry = {
  /** The kind of surface. */
  surface: AdminSurface;
  /** The file, relative to `src/app`. */
  file: string;
  /** The permission a caller must hold to reach it. */
  permission: Permission;
  /** Where the guard is enforced. */
  guard: 'self' | 'layout';
};

export const ADMIN_SURFACES: readonly AdminEntry[] = [
  {
    surface: 'layout',
    file: 'admin/layout.tsx',
    permission: 'admin.access',
    guard: 'self',
  },
  {
    surface: 'page',
    file: 'admin/page.tsx',
    permission: 'products.read',
    guard: 'self',
  },
  {
    surface: 'route',
    file: 'admin/api/session/route.ts',
    permission: 'admin.access',
    guard: 'self',
  },
  {
    surface: 'action',
    file: 'admin/actions.ts',
    permission: 'admin.access',
    guard: 'self',
  },
];

/** The registry entry for a file, or null when the file is not registered. */
export function adminEntryFor(file: string): AdminEntry | null {
  return ADMIN_SURFACES.find((entry) => entry.file === file) ?? null;
}

/** Every registered file, relative to `src/app`. */
export function adminFiles(): readonly string[] {
  return ADMIN_SURFACES.map((entry) => entry.file);
}
