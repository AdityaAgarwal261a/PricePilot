const fs = require('fs');
const path = require('path');

function resolveDefaultMigrationsDir() {
  const localDir = path.resolve(__dirname, 'migrations');
  if (fs.existsSync(localDir)) {
    return localDir;
  }
  return path.resolve(process.cwd(), 'src/db/migrations');
}

function loadMigrationFiles(migrationsDir) {
  if (!fs.existsSync(migrationsDir)) {
    throw new Error(`Migrations directory not found: ${migrationsDir}`);
  }

  const files = fs.readdirSync(migrationsDir).filter((file) => file.endsWith('.sql'));
  const parsed = [];

  for (const filename of files) {
    const match = /^(\d+)_.*\.sql$/.exec(filename);
    if (!match) {
      throw new Error(
        `Invalid migration filename "${filename}". Expected NNN_description.sql (e.g. 001_init.sql).`,
      );
    }

    const version = Number.parseInt(match[1], 10);
    if (!Number.isInteger(version) || version <= 0) {
      throw new Error(`Migration version must be a positive integer in "${filename}".`);
    }

    parsed.push({
      version,
      filename,
      fullPath: path.join(migrationsDir, filename),
    });
  }

  parsed.sort((a, b) => a.version - b.version);

  for (let i = 1; i < parsed.length; i += 1) {
    if (parsed[i].version === parsed[i - 1].version) {
      throw new Error(`Duplicate migration version ${parsed[i].version} found.`);
    }
  }

  return parsed;
}

/**
 * Runs pending forward-only SQL migrations tracked in the MySQL `schema_migrations` table.
 */
async function runMigrations(pool, migrationsDir = resolveDefaultMigrationsDir()) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INT PRIMARY KEY,
      filename VARCHAR(255) NOT NULL,
      applied_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  const [appliedRows] = await pool.query(
    'SELECT version FROM schema_migrations ORDER BY version ASC',
  );
  const previousVersion =
    appliedRows.length > 0 ? appliedRows[appliedRows.length - 1].version : 0;

  const migrations = loadMigrationFiles(migrationsDir);
  const appliedMigrations = [];
  let currentVersion = previousVersion;

  for (const migration of migrations) {
    if (migration.version <= currentVersion) {
      continue;
    }

    const sql = fs.readFileSync(migration.fullPath, 'utf8');
    await pool.query(sql);
    await pool.query(
      'INSERT INTO schema_migrations (version, filename) VALUES (?, ?)',
      [migration.version, migration.filename],
    );

    currentVersion = migration.version;
    appliedMigrations.push(migration.filename);
  }

  return {
    previousVersion,
    currentVersion,
    appliedMigrations,
  };
}

module.exports = {
  resolveDefaultMigrationsDir,
  runMigrations,
};
