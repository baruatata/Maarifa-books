import { S3Client } from "@aws-sdk/client-s3";

let client: S3Client | null = null;
let clientFingerprint = "";

export function getStorageConfig() {
  const endpoint = process.env.S3_ENDPOINT?.trim();
  const region = process.env.S3_REGION?.trim();
  const accessKeyId = process.env.S3_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY?.trim();
  const bucket = process.env.S3_BUCKET_NAME?.trim();

  if (!endpoint || !region || !accessKeyId || !secretAccessKey || !bucket) {
    throw new Error("NEON_STORAGE_NOT_CONFIGURED");
  }

  let parsedEndpoint: URL;
  try {
    parsedEndpoint = new URL(endpoint);
  } catch {
    throw new Error("NEON_STORAGE_ENDPOINT_INVALID");
  }
  if (parsedEndpoint.protocol !== "https:") {
    throw new Error("NEON_STORAGE_ENDPOINT_MUST_USE_HTTPS");
  }

  return { bucket, endpoint: parsedEndpoint.origin, region, accessKeyId, secretAccessKey };
}

export function getStorageClient() {
  const config = getStorageConfig();
  const fingerprint = [config.endpoint, config.region, config.accessKeyId].join("|");
  if (!client || clientFingerprint !== fingerprint) {
    client = new S3Client({
      region: config.region,
      endpoint: config.endpoint,
      forcePathStyle: true,
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey
      }
    });
    clientFingerprint = fingerprint;
  }
  return client;
}
