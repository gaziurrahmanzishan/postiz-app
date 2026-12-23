import { brandName } from '@gitroom/helpers/utils/brand';
import { LifetimeDeal } from '@gitroom/frontend/components/billing/lifetime.deal';
export const dynamic = 'force-dynamic';
import { Metadata } from 'next';
export const metadata: Metadata = {
  title: `${brandName} Lifetime deal`,
  description: '',
};
export default async function Page() {
  return <LifetimeDeal />;
}
