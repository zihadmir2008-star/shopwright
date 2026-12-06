/**
 * rls-policy-check.mjs — reads a row-level-security migration and reports
 * the policies that permit a write without stating a WITH CHECK clause.
 *
 * A policy that permits a write has two sides. The USING clause decides
 * which rows the caller can see; the WITH CHECK clause decides which
 * resulting rows the caller may write. PostgreSQL's own catalogue reports
 * `pg_policies.with_check` as NULL for a policy that states only USING, so
 * this file-level check is the twin of what the database reports.
 *
 * The same module is used by the skill validator and by the scaffold
 * regression test, so the two cannot disagree about what a policy is.
 *
 * No dependencies. Requires Node.js 18+.
 */

/** The commands that permit a write. A SELECT policy needs no WITH CHECK. */
export const WRITE_COMMANDS = new Set(['insert', 'update', 'all']);

/**
 * The text inside the parentheses that follow a keyword.
 * The expressions nest parentheses, so this counts depth instead of using a
 * regular expression that would stop at the first closing bracket.
 */
export function extractClause(text, keyword) {
  const idx = text.toLowerCase().indexOf(keyword.toLowerCase());
  if (idx === -1) return null;
  const open = text.indexOf('(', idx + keyword.length);
  if (open === -1) return null;
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    if (text[i] === '(') depth++;
    else if (text[i] === ')') {
      depth--;
      if (depth === 0) return text.slice(open + 1, i);
    }
  }
  return null;
}

/**
 * Parse every policy statement in a policy migration.
 *
 * @param {string} sql
 * @returns {Array<{name: string, table: string, command: string, role: string, using: string|null, withCheck: string|null}>}
 */
export function parsePolicies(sql) {
  const policies = [];
  // The schema qualification is optional: a policy may be written
  // `on public.products` or `on products`.
  const pattern =
    /create\s+policy\s+("?[\w$]+"?)\s+on\s+(?:("?[\w$]+"?)\s*\.\s*)?("?[\w$]+"?)/gi;
  let match;

  while ((match = pattern.exec(sql)) !== null) {
    const name = match[1].replace(/"/g, '');
    const table = match[3].replace(/"/g, '');

    const semicolon = sql.indexOf(';', pattern.lastIndex);
    if (semicolon === -1) continue;
    const body = sql.slice(pattern.lastIndex, semicolon);
    pattern.lastIndex = semicolon;

    const commandMatch = body.match(/\bfor\s+(select|insert|update|delete|all)\b/i);
    const roleMatch = body.match(/\bto\s+([\w, ]+?)(?=\s+(?:using|with check)\b|$)/i);

    policies.push({
      name,
      table,
      command: commandMatch ? commandMatch[1].toLowerCase() : 'all',
      role: roleMatch ? roleMatch[1].trim() : '',
      using: extractClause(body, 'using'),
      withCheck: extractClause(body, 'with check'),
    });
  }

  return policies;
}

/**
 * The policies that permit a write but state no WITH CHECK clause.
 *
 * @param {string} sql
 * @returns {Array<{name: string, table: string, role: string, command: string}>}
 */
export function policiesMissingWithCheck(sql) {
  return parsePolicies(sql)
    .filter((policy) => WRITE_COMMANDS.has(policy.command) && !policy.withCheck)
    .map(({ name, table, role, command }) => ({ name, table, role, command }));
}

/** A one-line description of an offending policy, for a failure message. */
export function describePolicy(policy) {
  return `${policy.table}.${policy.name} (${policy.command} to ${policy.role || 'anyone'})`;
}
