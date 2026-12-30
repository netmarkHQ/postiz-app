import {
  AnalyticsData,
  SocialProvider,
} from '@gitroom/nestjs-libraries/integrations/social/social.integrations.interface';
import { GoogleSourceAbstract } from '@gitroom/nestjs-libraries/integrations/social/google.source.abstract';
import { DashboardFunction } from '@gitroom/nestjs-libraries/integrations/dashboard.function.decorator';
import dayjs from 'dayjs';

const API = 'https://www.googleapis.com/webmasters/v3/sites';

export class GoogleSearchConsoleProvider
  extends GoogleSourceAbstract
  implements SocialProvider
{
  identifier = 'google-search-console';
  name = 'Google Search Console';
  scopes = [
    'https://www.googleapis.com/auth/userinfo.profile',
    'https://www.googleapis.com/auth/userinfo.email',
    'https://www.googleapis.com/auth/webmasters.readonly',
  ];

  @DashboardFunction()
  async pages(accessToken: string) {
    const { siteEntry } = await this.googleFetch(accessToken, API);

    return ((siteEntry || []) as any[])
      .filter((site) => site.permissionLevel !== 'siteUnverifiedUser')
      .map((site) => ({
        id: site.siteUrl as string,
        name: (site.siteUrl as string).replace('sc-domain:', ''),
      }));
  }

  async analytics(
    id: string,
    accessToken: string,
    date: number
  ): Promise<AnalyticsData[]> {
    const { rows } = await this.googleFetch(
      accessToken,
      `${API}/${encodeURIComponent(id)}/searchAnalytics/query`,
      {
        startDate: dayjs().subtract(date, 'day').format('YYYY-MM-DD'),
        endDate: dayjs().format('YYYY-MM-DD'),
        dimensions: ['date'],
      }
    );
    if (!rows?.length) {
      return [];
    }

    const series = (
      label: string,
      key: string,
      extra: Partial<AnalyticsData>,
      scale = 1
    ): AnalyticsData => ({
      label,
      percentageChange: 0,
      ...extra,
      data: (rows as any[]).map((row) => ({
        total: String(row[key] * scale),
        date: row.keys[0],
      })),
    });

    return [
      series('Clicks', 'clicks', { aggregation: 'sum' }),
      series('Impressions', 'impressions', { aggregation: 'sum' }),
      this.ctr(
        rows as any[],
        (row) => row.keys[0],
        (row) => row.clicks,
        (row) => row.impressions
      ),
      series('Average position', 'position', { aggregation: 'average' }),
    ];
  }
}
