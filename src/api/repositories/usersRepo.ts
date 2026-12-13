import type { DbClient } from '../db/client.ts';
import {
  mapPublicUser,
  mapUserWithHash,
  type PublicUser,
  type UserWithHash,
} from './mappers.ts';

export async function findUserByEmail(
  db: DbClient,
  email: string,
): Promise<UserWithHash | null> {
  const res = await db.query(
    `SELECT id, email, full_name, password_hash, preferred_unit, created_at
     FROM users
     WHERE LOWER(email) = LOWER($1)
     LIMIT 1`,
    [email.trim()],
  );
  const row = res.rows[0];
  return row ? mapUserWithHash(row) : null;
}

export async function findUserById(
  db: DbClient,
  userId: string,
): Promise<PublicUser | null> {
  const res = await db.query(
    `SELECT id, email, full_name, preferred_unit, created_at
     FROM users
     WHERE id = $1
     LIMIT 1`,
    [userId],
  );
  const row = res.rows[0];
  return row ? mapPublicUser(row) : null;
}

export async function createUser(
  db: DbClient,
  input: { email: string; full_name: string; password_hash: string },
): Promise<PublicUser> {
  const res = await db.query(
    `INSERT INTO users (email, full_name, password_hash)
     VALUES (LOWER($1), $2, $3)
     RETURNING id, email, full_name, preferred_unit, created_at`,
    [input.email.trim(), input.full_name.trim(), input.password_hash],
  );
  const row = res.rows[0];
  if (!row) {
    throw new Error('Failed to insert user');
  }
  return mapPublicUser(row);
}
