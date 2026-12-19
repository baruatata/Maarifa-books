import { S3Client } from "@aws-sdk/client-s3";

let client: S3Client | null = null;

export function getStorageConfig() {
  const accountId = process.env.R2_ACCOUNT_ID;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
  const bucket = process.env.R2_BUCKET_NAME;
  if (!accountId || !accessKeyId || !secretAccessKey || !bucket) {
    throw new Error("PRIVATE_STORAGE_NOT_CONFIGURED");
  }
  return { bucket, endpoint: `https://${accountId}.r2.cloudflarestorage.com` };
}

export function getStorageClient() {
  const config = getStorageConfig();
  if (!client) {
    client = new S3Client({
      region: "auto",
      endpoint: config.endpoint,
      forcePathStyle: true,
      credentials: {
        accessKeyId: process.env.R2_ACCESS_KEY_ID!,
        secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!
      }
    });
  }
  return client;
}
