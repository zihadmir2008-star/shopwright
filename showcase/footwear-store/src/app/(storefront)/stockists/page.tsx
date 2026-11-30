import type { Metadata } from 'next';
import { CmsPage } from '@/components/cms-page';

export const metadata: Metadata = {
  title: 'Stockists',
};

export default function Page() {
  return <CmsPage slug="stockists" eyebrow="Where to try a pair" />;
}
