import type { Metadata } from 'next';
import { CmsPage } from '@/components/cms-page';

export const metadata: Metadata = {
  title: 'Corporate and team orders',
};

export default function Page() {
  return <CmsPage slug="corporate" eyebrow="Trade" />;
}
