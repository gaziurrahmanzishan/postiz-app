export const dynamic = 'force-dynamic';
import { brandName } from '@gitroom/helpers/utils/brand';
import { LaunchesComponent } from '@gitroom/frontend/components/launches/launches.component';
import { Metadata } from 'next';
export const metadata: Metadata = {
  title: `${brandName} Calendar`,
  description: '',
};
export default async function Index() {
  return <LaunchesComponent />;
}
