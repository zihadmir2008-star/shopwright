import type { Metadata } from 'next';
import { CmsPage } from '@/components/cms-page';

export const metadata: Metadata = {
  title: 'Shipping policy',
};

export default function Page() {
  return <CmsPage slug="shipping-policy" eyebrow="Orders" />;
}
