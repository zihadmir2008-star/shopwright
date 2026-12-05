import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { migrate } from '@sc/db-core/migrate';
import { ADMIN_CONNECTION_STRING } from './index';

export async function runMigrations(): Promise<string[]> {
  return migrate({
    adminUrl: ADMIN_CONNECTION_STRING,
    migrationsDir: path.join(process.cwd(), 'src', 'db', 'migrations'),
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  runMigrations()
    .then((applied) => {
      process.stdout.write(
        applied.length ? `applied: ${applied.join(', ')}\n` : 'database already up to date\n',
      );
      process.exit(0);
    })
    .catch((error) => {
      process.stderr.write(`migration failed: ${error instanceof Error ? error.message : error}\n`);
      process.exit(1);
    });
}
