/**
 * Applies the D1 migrations in /migrations to the local database while `vite dev` runs.
 * Deployed databases are migrated with `cf d1 migrations apply`, which records applied
 * migrations in the same `d1_migrations` table.
 */
const migrations = import.meta.glob('/migrations/*.sql', {
	query: '?raw',
	import: 'default',
	eager: true
}) as Record<string, string>;

/**
 * Splits a migration into statements, dropping whole-line comments. This is enough for plain
 * DDL. A migration with a trigger (`BEGIN ... END;`) or a `;` at the end of a line inside a
 * string needs a smarter splitter here, or it will fail during `vite dev` only.
 */
function statements(sql: string): string[] {
	return sql
		.split('\n')
		.filter((line) => !line.trim().startsWith('--'))
		.join('\n')
		.split(/;\s*$/m)
		.map((s) => s.trim())
		.filter(Boolean);
}

export async function applyDevMigrations(db: D1Database): Promise<void> {
	await db
		.prepare(
			`CREATE TABLE IF NOT EXISTS d1_migrations (
				id INTEGER PRIMARY KEY AUTOINCREMENT,
				name TEXT UNIQUE,
				applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
			)`
		)
		.run();
	const { results } = await db.prepare('SELECT name FROM d1_migrations').all<{ name: string }>();
	const applied = new Set(results.map((r) => r.name));

	for (const path of Object.keys(migrations).sort()) {
		const name = path.slice(path.lastIndexOf('/') + 1);
		if (applied.has(name)) continue;
		await db.batch([
			...statements(migrations[path]).map((s) => db.prepare(s)),
			db.prepare('INSERT INTO d1_migrations (name) VALUES (?)').bind(name)
		]);
		console.log(`Applied migration ${name} to the local database`);
	}
}
