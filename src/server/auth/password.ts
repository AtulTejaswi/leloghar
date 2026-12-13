import bcrypt from "bcryptjs";

/**
 * A password is never stored. We store a bcrypt hash instead.
 * bcrypt is slow on purpose: guessing millions of passwords becomes expensive.
 * The cost factor 12 means about 2^12 rounds of work per hash.
 */
export const PASSWORD_COST = 12;
export const PASSWORD_MIN_LENGTH = 8;

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, PASSWORD_COST);
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  try {
    return await bcrypt.compare(plain, hash);
  } catch {
    // A malformed hash in the database must fail closed, never open.
    return false;
  }
}
