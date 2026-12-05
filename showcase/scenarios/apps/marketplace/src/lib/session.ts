import { cookies } from 'next/headers';
import { SESSION_COOKIE } from '@sc/app-core/session';
import { getBuyerSession, getSellerSession, type Buyer, type SellerMember } from './auth';

export async function currentBuyer(): Promise<Buyer | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return getBuyerSession(token);
}

export async function currentSeller(): Promise<SellerMember | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return getSellerSession(token);
}
