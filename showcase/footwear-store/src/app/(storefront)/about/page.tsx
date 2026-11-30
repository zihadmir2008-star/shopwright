import type { Metadata } from 'next';
import { CmsPage } from '@/components/cms-page';

export const metadata: Metadata = {
  title: 'About CAIRN & CO.',
};

export default function Page() {
  return <CmsPage slug="about" eyebrow="The workshop" />;
}
