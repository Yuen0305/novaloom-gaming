import pg from 'pg';
const { Pool } = pg;
/**
 * Lightweight PostgreSQL JSONB persistence layer for SOUL accounts & auction house.
 * Activated automatically whenever `DATABASE_URL` is configured (e.g. Neon, Supabase, Render Postgres),
 * ensuring player accounts & cloud saves survive Render free-tier redeploys and container restarts!
 */
export class SoulCloudStore {
    pool = null;
    ready = false;
    writeChains = new Map();
    isEnabled() {
        return this.ready && this.pool !== null;
    }
    async init(databaseUrl) {
        const url = databaseUrl?.trim();
        if (!url)
            return false;
        const isLocal = /localhost|127\.0\.0\.1/i.test(url);
        try {
            this.pool = new Pool({
                connectionString: url,
                ssl: isLocal ? undefined : { rejectUnauthorized: false },
                max: 4,
                idleTimeoutMillis: 20_000,
                connectionTimeoutMillis: 12_000,
            });
            this.pool.on('error', (err) => {
                console.error('[SOUL-CLOUD-DB] Idle pool error:', err.message);
            });
            await this.pool.query(`
        CREATE TABLE IF NOT EXISTS soul_cloud_store (
          key TEXT PRIMARY KEY,
          payload JSONB NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);
            this.ready = true;
            console.log('[SOUL-CLOUD-DB] Connected to permanent PostgreSQL cloud storage!');
            return true;
        }
        catch (err) {
            console.error('[SOUL-CLOUD-DB] Failed to initialize PostgreSQL:', err.message);
            this.ready = false;
            return false;
        }
    }
    async getJson(key) {
        if (!this.pool || !this.ready)
            return null;
        try {
            const res = await this.pool.query('SELECT payload FROM soul_cloud_store WHERE key = $1', [key]);
            return res.rows[0]?.payload ?? null;
        }
        catch (err) {
            console.error(`[SOUL-CLOUD-DB] Failed to read "${key}":`, err.message);
            return null;
        }
    }
    /** Awaits an immediate durable upsert to PostgreSQL (used during one-shot restore). */
    async saveNow(key, payload) {
        this.enqueueSave(key, payload);
        const chain = this.writeChains.get(key);
        if (chain)
            await chain;
    }
    /** Serialized per-key write queue so rapid saves never overwrite newer state out of order. */
    enqueueSave(key, payload) {
        if (!this.pool || !this.ready)
            return;
        const serialized = JSON.stringify(payload);
        const prev = this.writeChains.get(key) ?? Promise.resolve();
        const next = prev
            .catch(() => { })
            .then(async () => {
            if (!this.pool)
                return;
            const sql = `
          INSERT INTO soul_cloud_store (key, payload, updated_at)
          VALUES ($1, $2::jsonb, NOW())
          ON CONFLICT (key) DO UPDATE
          SET payload = EXCLUDED.payload, updated_at = NOW();
        `;
            try {
                await this.pool.query(sql, [key, serialized]);
            }
            catch (firstErr) {
                // Retry once in case serverless Postgres just woke up from idle
                try {
                    await new Promise((r) => setTimeout(r, 400));
                    await this.pool.query(sql, [key, serialized]);
                }
                catch (retryErr) {
                    console.error(`[SOUL-CLOUD-DB] Save failed for "${key}":`, retryErr.message || firstErr.message);
                }
            }
        });
        this.writeChains.set(key, next);
    }
}
