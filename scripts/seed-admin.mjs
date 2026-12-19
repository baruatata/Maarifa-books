import pg from "pg";
import bcrypt from "bcryptjs";

const { Pool } = pg;

const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD;
const fullName = process.env.ADMIN_FULL_NAME?.trim() || "MaarifaBooks Admin";

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL haijawekwa.");
  process.exit(1);
}
if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error("Weka ADMIN_EMAIL sahihi.");
  process.exit(1);
}
if (!password || password.length < 16 || password.length > 128) {
  console.error("ADMIN_PASSWORD lazima iwe na herufi angalau 16 na zisizozidi 128.");
  process.exit(1);
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_SSL === "disable" ? false : { rejectUnauthorized: true },
  max: 1,
  connectionTimeoutMillis: 5000
});

try {
  const client = await pool.connect();
  try {
    await client.query("begin");
    await client.query("select pg_advisory_xact_lock(hashtext('maarifabooks-first-admin'))");
    const existing = await client.query("select id from accounts where role='admin' limit 1");
    if (existing.rowCount) {
      await client.query("rollback");
      console.error("Admin tayari yupo. Hakuna akaunti iliyobadilishwa.");
      process.exitCode = 1;
    } else {
      const passwordHash = await bcrypt.hash(password, 12);
      await client.query(
        "insert into accounts(role,full_name,email,password_hash,email_verified_at) values('admin',$1,$2,$3,now())",
        [fullName, email, passwordHash]
      );
      await client.query("commit");
      console.log("Akaunti ya kwanza ya admin imeundwa. Ondoa ADMIN_PASSWORD kwenye mazingira baada ya matumizi.");
    }
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
} catch (error) {
  console.error("Imeshindikana kuunda admin:", error?.message || "kosa lisilojulikana");
  process.exitCode = 1;
} finally {
  await pool.end();
}
