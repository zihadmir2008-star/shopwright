import type { Metadata } from 'next';
import { RegisterForm } from '@/components/register-form';

export const metadata: Metadata = {
  title: 'Create an account',
  description: 'Create a CAIRN & CO. account to track orders and save pairs.',
};

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const raw = typeof params.next === 'string' ? params.next : '/account';
  const nextPath = raw.startsWith('/') && !raw.startsWith('//') ? raw : '/account';

  return <RegisterForm nextPath={nextPath} />;
}
