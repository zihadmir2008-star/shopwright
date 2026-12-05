import { getSellerSession } from './auth';

/**
 * The seller surface reads through the `mk_seller` database role, so the
 * session lookup and the listing queries agree about who the caller is.
 */
export async function getSessionSeller(token: string) {
  return getSellerSession(token);
}
