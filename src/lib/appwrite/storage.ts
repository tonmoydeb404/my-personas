import { AppwriteException, ID, ImageGravity, Permission, Role } from 'appwrite'
import { storage } from './client'
import { appwriteConfig } from './config'

/**
 * Persona avatar files (spec 22): upload, delete and build preview URLs. Images are uploaded
 * by the user — the app never generates them — into the public-read `avatars` bucket, so the
 * preview URL works directly in an `<img>`. The file ids are unguessable, which is what makes
 * a public bucket acceptable (see spec 22's decisions).
 */

/** The biggest image the form accepts; matches the bucket's `maximumFileSize`. */
export const AVATAR_MAX_BYTES = 4 * 1024 * 1024

/** The preview edge requested from Appwrite, big enough for every avatar size in the app. */
export const AVATAR_PREVIEW_SIZE = 144

const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']

/**
 * Checks an uploaded image before anything is sent. Returns a plain reason or `null` when the
 * file is fine. Pure so it can be unit-tested without the Appwrite client.
 */
export function validateAvatarFile(file: {
  type: string
  size: number
}): string | null {
  if (!ACCEPTED_TYPES.includes(file.type))
    return 'Use a JPG, PNG, WebP or GIF image.'
  if (file.size > AVATAR_MAX_BYTES)
    return 'The image is too big — use one up to 4 MB.'
  return null
}

/** Builds the square-cropped preview URL for an avatar file. Public bucket: no token needed. */
export function avatarPreviewUrl(fileId: string): string {
  return storage.getFilePreview({
    bucketId: appwriteConfig.avatarBucketId,
    fileId,
    width: AVATAR_PREVIEW_SIZE,
    height: AVATAR_PREVIEW_SIZE,
    gravity: ImageGravity.Center,
    quality: 85,
  })
}

/**
 * Uploads an avatar image and returns its file id. The file carries an explicit public read so
 * previews never depend on bucket defaults. Throws on failure (callers show a plain error).
 */
export async function uploadAvatarImage(file: File): Promise<string> {
  const problem = validateAvatarFile(file)
  if (problem) throw new Error(problem)
  const created = await storage.createFile({
    bucketId: appwriteConfig.avatarBucketId,
    fileId: ID.unique(),
    file,
    permissions: [Permission.read(Role.any())],
  })
  return created.$id
}

/** Deletes an avatar file; a missing file counts as deleted so cleanup is idempotent. */
export async function deleteAvatarImage(fileId: string): Promise<void> {
  try {
    await storage.deleteFile({
      bucketId: appwriteConfig.avatarBucketId,
      fileId,
    })
  } catch (error) {
    if (error instanceof AppwriteException && error.code === 404) return
    throw error
  }
}
