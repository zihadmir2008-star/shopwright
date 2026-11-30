import type { Metadata } from 'next';
import { CmsPage } from '@/components/cms-page';

export const metadata: Metadata = {
  title: 'Terms and conditions',
};

export default function Page() {
  return <CmsPage slug="terms-conditions" eyebrow="Legal" />;
}
