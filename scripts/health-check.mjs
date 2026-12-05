/**
 * Lightweight CLI health verification script used by `npm run health`.
 */

const baseUrl = process.env.BASE_URL || "http://127.0.0.1:3000";

async function main() {
  const res = await fetch(`${baseUrl.replace(/\/$/, "")}/api/health`, {
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) {
    console.error(`Health check failed with HTTP ${res.status}`);
    process.exit(1);
  }
  const data = await res.json();
  console.log(JSON.stringify(data, null, 2));
  if (!data.ok) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("Health check unreachable:", err?.message || err);
  process.exit(1);
});
