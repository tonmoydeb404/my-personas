import { Permission, Role } from 'appwrite'

/**
 * Row permissions that make a row private to its owner.
 *
 * Tables grant `create("users")` only; read/update/delete are never table-wide.
 * Appwrite would also give a row's creator default access when no permissions
 * are passed (verified in spec 05), but we always set them explicitly so ownership
 * never depends on that default and the intent is visible at every call site.
 */
export function ownerPermissions(userId: string): Array<string> {
  const owner = Role.user(userId)
  return [Permission.read(owner), Permission.update(owner), Permission.delete(owner)]
}
