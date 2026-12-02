import { db, redis, storage, bucket } from "@/server/core";
import { HeadBucketCommand } from "@aws-sdk/client-s3";
export const dynamic = "force-dynamic";
export async function GET() {
  const result = await Promise.allSettled([
    db.query("SELECT 1"),
    redis.ping(),
    storage.send(new HeadBucketCommand({ Bucket: bucket })),
  ]);
  const states = result.map((r) => (r.status === "fulfilled" ? "ok" : "error"));
  return Response.json(
    {
      postgres: states[0],
      redis: states[1],
      storage: states[2],
      environment: process.env.APP_ENV === "test" ? "test" : "production",
    },
    {
      status: states.includes("error") ? 503 : 200,
      headers: { "Cache-Control": "no-store" },
    },
  );
}
