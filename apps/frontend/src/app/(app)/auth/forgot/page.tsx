export const dynamic = 'force-dynamic';
import { brandName } from '@gitroom/helpers/utils/brand';
import { Forgot } from '@gitroom/frontend/components/auth/forgot';
import { Metadata } from 'next';
export const metadata: Metadata = {
  title: `${brandName} Forgot Password`,
  description: '',
};
export default async function Auth() {
  return <Forgot />;
}
