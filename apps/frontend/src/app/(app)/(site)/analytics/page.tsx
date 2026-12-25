export const dynamic = 'force-dynamic';
import { brandName } from '@gitroom/helpers/utils/brand';
import { Metadata } from 'next';
import { PlatformAnalytics } from '@gitroom/frontend/components/platform-analytics/platform.analytics';
export const metadata: Metadata = {
  title: `${brandName} Analytics`,
  description: '',
};
export default async function Index() {
  return <PlatformAnalytics />;
}
