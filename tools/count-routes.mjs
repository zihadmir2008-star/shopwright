import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Counts the showcase's routes from the filesystem.
 *
 * The acceptance report quotes a route count, and a hand-typed number is a number
 * that drifts. This prints the inventory the report is built from, so the claim
 * can be re-checked rather than believed.
 *
 *   node tools/count-routes.mjs
 *
 * A route is a `page.tsx` (a page) or a `route.ts` (a route handler). The
 * showcase groups its pages with route groups — `(storefront)` is a layout
 * group, not a URL segment — so the group is stripped from the path.
 */
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(ROOT, 'showcase', 'footwear-store', 'src', 'app');

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

function routePath(file) {
  const relative = path.relative(APP, file).split(path.sep).join('/');
  const withoutFile = relative.replace(/\/(page|route)\.tsx?$/, '');
  const segments = withoutFile.split('/').filter((segment) => !segment.startsWith('('));
  return segments.length ? `/${segments.join('/')}` : '/';
}

const files = fs.existsSync(APP) ? walk(APP) : [];

const pages = files.filter((file) => file.endsWith('page.tsx'));
const handlers = files.filter((file) => file.endsWith('route.ts'));

const toPath = (file) => routePath(file);
const isAdmin = (route) => route.startsWith('/admin');
const isApi = (route) => route.startsWith('/api');

const storefront = pages.filter((file) => !isAdmin(toPath(file)) && !isApi(toPath(file)));
const account = storefront.filter((file) => toPath(file).startsWith('/account'));
const admin = pages.filter((file) => isAdmin(toPath(file)));
const api = files.filter((file) => isApi(toPath(file)));

// The admin navigation is the set of modules a staff member can open. It is
// an array of `{ group, items }` sections, so every `href:` inside it counts.
const layout = path.join(APP, 'admin', 'layout.tsx');
let navModules = 0;
if (fs.existsSync(layout)) {
  const source = fs.readFileSync(layout, 'utf8');
  const nav = source.match(/const NAV[^=]*=\s*\[([\s\S]*?)\n\];/);
  navModules = nav ? (nav[1].match(/href:\s*'/g) ?? []).length : 0;
}

const lines = [];
lines.push(`page.tsx                    ${pages.length}`);
lines.push(`route.ts (handlers)         ${handlers.length}`);
lines.push(`total route entries         ${pages.length + handlers.length}`);
lines.push('');
lines.push(`storefront pages            ${storefront.length}  (of which ${account.length} under /account)`);
lines.push(`admin pages                 ${admin.length}`);
lines.push(`admin navigation modules    ${navModules}`);
lines.push(`api handlers                ${api.length}`);
lines.push('');
lines.push('storefront:');
storefront.map(toPath).sort().forEach((route) => lines.push(`  ${route}`));
lines.push('admin:');
admin.map(toPath).sort().forEach((route) => lines.push(`  ${route}`));
lines.push('api:');
api.map(toPath).sort().forEach((route) => lines.push(`  ${route}`));

process.stdout.write(`${lines.join('\n')}\n`);
