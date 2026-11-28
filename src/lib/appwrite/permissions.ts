import { Permission, Role } from 'appwrite'

/**
 * Row permissions that make a row private to its owner.
 *
 * Tables grant `create("users")` only; read/update/delete are never table-wide.
 * Every row must therefore be created with these permissions, or nobody
 * (including the creator) could read it back.
 */
export function ownerPermissions(userId: string): Array<string> {
  const owner = Role.user(userId)
  return [Permission.read(owner), Permission.update(owner), Permission.delete(owner)]
}
