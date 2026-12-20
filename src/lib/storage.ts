import { S3Client } from "@aws-sdk/client-s3";

let client: S3Client | null = null;

export function getStorageConfig() {
  const endpoint = process.env.S3_ENDPOINT;
  const region = process.env.S3_REGION || "auto";
  const accessKeyId = process.env.S3_ACCESS_KEY_ID;
  const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY;
  const bucket = process.env.S3_BUCKET_NAME;
  if (!endpoint || !accessKeyId || !secretAccessKey || !bucket) {
    throw new Error("PRIVATE_STORAGE_NOT_CONFIGURED");
  }
  return { bucket, endpoint, region, accessKeyId, secretAccessKey };
}

export function getStorageClient() {
  const config = getStorageConfig();
  if (!client) {
    client = new S3Client({
      region: config.region,
      endpoint: config.endpoint,
      forcePathStyle: true,
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey
      }
    });
  }
  return client;
}
