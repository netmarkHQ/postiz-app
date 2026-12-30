export const dynamic = 'force-dynamic';
import { Metadata } from 'next';
import { AnalyticsOverview } from '@gitroom/frontend/components/platform-analytics/analytics.overview';
import { isGeneralServerSide } from '@gitroom/helpers/utils/is.general.server.side';
export const metadata: Metadata = {
  title: `${isGeneralServerSide() ? 'Postiz' : 'Gitroom'} Analytics Overview`,
  description: '',
};
export default async function Index() {
  return <AnalyticsOverview />;
}
