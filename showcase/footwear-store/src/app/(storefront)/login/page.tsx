import type { Metadata } from 'next';
import { LoginForm } from '@/components/login-form';

export const metadata: Metadata = {
  title: 'Sign in',
  description: 'Sign in to your CAIRN & CO. account.',
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const raw = typeof params.next === 'string' ? params.next : '/account';
  const nextPath = raw.startsWith('/') && !raw.startsWith('//') ? raw : '/account';

  return <LoginForm nextPath={nextPath} />;
}
