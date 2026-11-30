import type { Metadata } from 'next';
import { CmsPage } from '@/components/cms-page';

export const metadata: Metadata = {
  title: 'Returns and refunds policy',
};

export default function Page() {
  return <CmsPage slug="returns-policy" eyebrow="Orders" />;
}
