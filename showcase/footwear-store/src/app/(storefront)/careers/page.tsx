import type { Metadata } from 'next';
import { CmsPage } from '@/components/cms-page';

export const metadata: Metadata = {
  title: 'Careers at the workshop',
};

export default function Page() {
  return <CmsPage slug="careers" eyebrow="The workshop" />;
}
