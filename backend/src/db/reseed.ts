import { pool } from './pool';
import { ensureSchema } from './schema';
import { seedDatabaseIfEmpty } from './seed';

async function reseed() {
  await ensureSchema();
  await pool.query(
    `TRUNCATE TABLE
      attendance,
      staff,
      candidates,
      marketing_campaigns,
      whatsapp_messages,
      tcs_shipments,
      orders,
      reviews,
      products
    RESTART IDENTITY CASCADE;`
  );
  await seedDatabaseIfEmpty();
  await pool.end();
  console.log('Reseed complete!');
}

reseed().catch((err) => {
  console.error('Reseed failed:', err);
  process.exit(1);
});
