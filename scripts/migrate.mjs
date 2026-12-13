// Applies one SQL migration file to the database in DATABASE_URL.
//
//   node scripts/migrate.mjs db/migrations/002_accounts.sql
//
// DATABASE_URL comes from the environment, or from .env.local (as `vercel env pull` writes it).
// The connection string is never printed. Migrations here only add tables and columns
// (`if not exists`), so running one twice is harmless.
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { neon } from '@neondatabase/serverless';

const file = process.argv[2];
if (!file) {
  console.error('Usage: node scripts/migrate.mjs <file.sql>');
  process.exit(1);
}

let url = process.env.DATABASE_URL;
if (!url && existsSync('.env.local')) {
  const line = readFileSync('.env.local', 'utf8').split('\n').find((l) => l.startsWith('DATABASE_URL='));
  url = line?.slice('DATABASE_URL='.length).trim().replace(/^"|"$/g, '');
}
if (!url) {
  console.error('DATABASE_URL is not set (and not in .env.local). Run `vercel env pull .env.local` first.');
  process.exit(1);
}

const statements = readFileSync(resolve(file), 'utf8')
  .split('\n')
  .map((l) => l.replace(/--.*$/, ''))
  .join('\n')
  .split(';')
  .map((s) => s.trim())
  .filter(Boolean);

const sql = neon(url);
for (const s of statements) {
  const label = s.replace(/\s+/g, ' ').slice(0, 90);
  try {
    await sql.query(s);
    console.log('ok   ', label);
  } catch (e) {
    console.error('FAIL ', label, '\n     ', e instanceof Error ? e.message : e);
    process.exit(1);
  }
}
console.log(`Applied ${statements.length} statements from ${file}.`);
