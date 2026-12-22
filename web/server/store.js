// @ts-check
// Cloudflare R2 (S3 API): the worker uploads videos and images, the browser gets short-lived signed links.
import { S3Client, GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'

/** @typedef {{ getUrl: (key: string) => Promise<string>, putUrl: (key: string, type: string) => Promise<string> }} Store */

/** @param {Record<string, string | undefined>} env @returns {Store} */
export function r2Store(env) {
  const endpoint = env.R2_ENDPOINT || `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`
  const s3 = new S3Client({
    region: 'auto', endpoint, forcePathStyle: !!env.R2_ENDPOINT,
    credentials: { accessKeyId: env.R2_ACCESS_KEY_ID || '', secretAccessKey: env.R2_SECRET_ACCESS_KEY || '' },
  })
  const Bucket = env.R2_BUCKET || ''
  return {
    getUrl: key => getSignedUrl(s3, new GetObjectCommand({ Bucket, Key: key }), { expiresIn: 3600 }),
    putUrl: (key, type) => getSignedUrl(s3, new PutObjectCommand({ Bucket, Key: key, ContentType: type }), { expiresIn: 3600 }),
  }
}
