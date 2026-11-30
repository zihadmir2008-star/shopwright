import type { Metadata } from 'next';
import { CmsPage } from '@/components/cms-page';

export const metadata: Metadata = {
  title: 'Size guide',
};

export default function Page() {
  return <CmsPage slug="size-guide" eyebrow="Fit" />;
}
