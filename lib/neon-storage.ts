import "server-only";
import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectsCommand, ListObjectsV2Command, HeadObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

const BUCKET = "book-files";
function client() {
  const { AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, AWS_ENDPOINT_URL_S3, AWS_REGION } = process.env;
  if (!AWS_ACCESS_KEY_ID || !AWS_SECRET_ACCESS_KEY || !AWS_ENDPOINT_URL_S3 || !AWS_REGION) {
    throw new Error("Neon Storage haijasanidiwa kwenye mazingira haya.");
  }
  return new S3Client({
    region: AWS_REGION,
    endpoint: AWS_ENDPOINT_URL_S3,
    forcePathStyle: true,
    credentials: { accessKeyId: AWS_ACCESS_KEY_ID, secretAccessKey: AWS_SECRET_ACCESS_KEY },
  });
}
export async function getNeonObject(key: string) {
  return client().send(new GetObjectCommand({ Bucket: BUCKET, Key: key }));
}
export async function createNeonUploadUrl(key: string, contentType: string, size?: number) {
  const command = new PutObjectCommand({ Bucket: BUCKET, Key: key, ContentType: contentType, ...(size ? { ContentLength: size } : {}) });
  return getSignedUrl(client(), command, { expiresIn: 900 });
}
export async function createNeonDownloadUrl(key: string, expiresIn = 3600) {
  return getSignedUrl(client(), new GetObjectCommand({ Bucket: BUCKET, Key: key }), { expiresIn });
}
export async function createNeonDownloadUrls(keys: string[], expiresIn = 86400) {
  return Promise.all(keys.map(async key => ({ path: key, signedUrl: await createNeonDownloadUrl(key, expiresIn) })));
}
export async function removeNeonObjects(keys: string[]) {
  if (!keys.length) return;
  await client().send(new DeleteObjectsCommand({ Bucket: BUCKET, Delete: { Objects: keys.map(Key => ({ Key })), Quiet: true } }));
}
export async function listNeonFiles(folder: string) {
  const prefix = folder.endsWith("/") ? folder : folder + "/";
  const result = await client().send(new ListObjectsV2Command({ Bucket: BUCKET, Prefix: prefix }));
  return (result.Contents ?? [])
    .filter(item => item.Key && item.Key !== prefix && !item.Key.slice(prefix.length).includes("/"))
    .map(item => ({ name: item.Key!.slice(prefix.length), metadata: { size: item.Size ?? 0 } }));
}
export async function neonObjectExists(key: string) {
  try { await client().send(new HeadObjectCommand({ Bucket: BUCKET, Key: key })); return true; }
  catch { return false; }
}
