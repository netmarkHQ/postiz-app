import {
  AnalyticsData,
  SocialProvider,
} from '@gitroom/nestjs-libraries/integrations/social/social.integrations.interface';
import { GoogleSourceAbstract } from '@gitroom/nestjs-libraries/integrations/social/google.source.abstract';
import { DashboardFunction } from '@gitroom/nestjs-libraries/integrations/dashboard.function.decorator';
import dayjs from 'dayjs';

const METRICS = [
  { name: 'sessions', label: 'Sessions', aggregation: 'sum' as const },
  {
    name: 'activeUsers',
    label: 'Daily active users',
    aggregation: 'average' as const,
  },
  { name: 'screenPageViews', label: 'Page views', aggregation: 'sum' as const },
  { name: 'keyEvents', label: 'Key events', aggregation: 'sum' as const },
];

export class GoogleAnalyticsProvider
  extends GoogleSourceAbstract
  implements SocialProvider
{
  identifier = 'google-analytics';
  name = 'Google Analytics 4';
  scopes = [
    'https://www.googleapis.com/auth/userinfo.profile',
    'https://www.googleapis.com/auth/userinfo.email',
    'https://www.googleapis.com/auth/analytics.readonly',
  ];

  @DashboardFunction()
  async pages(accessToken: string) {
    const properties: Array<{ id: string; name: string }> = [];
    let pageToken = '';

    do {
      const data = await this.googleFetch(
        accessToken,
        `https://analyticsadmin.googleapis.com/v1beta/accountSummaries?pageSize=200&pageToken=${pageToken}`
      );
      for (const account of data.accountSummaries || []) {
        for (const property of account.propertySummaries || []) {
          properties.push({
            id: property.property,
            name: property.displayName,
          });
        }
      }
      pageToken = data.nextPageToken || '';
    } while (pageToken);

    return properties;
  }

  async analytics(
    id: string,
    accessToken: string,
    date: number
  ): Promise<AnalyticsData[]> {
    const { rows } = await this.googleFetch(
      accessToken,
      `https://analyticsdata.googleapis.com/v1beta/${id}:runReport`,
      {
        dateRanges: [
          {
            startDate: dayjs().subtract(date, 'day').format('YYYY-MM-DD'),
            endDate: dayjs().format('YYYY-MM-DD'),
          },
        ],
        dimensions: [{ name: 'date' }],
        metrics: METRICS.map(({ name }) => ({ name })),
        orderBys: [{ dimension: { dimensionName: 'date' } }],
      }
    );
    if (!rows?.length) {
      return [];
    }

    return METRICS.map(({ label, aggregation }, index) => ({
      label,
      percentageChange: 0,
      aggregation,
      data: (rows as any[]).map((row) => ({
        total: row.metricValues[index].value,
        // the API returns dates as 20261230
        date: row.dimensionValues[0].value.replace(
          /^(\d{4})(\d{2})(\d{2})$/,
          '$1-$2-$3'
        ),
      })),
    }));
  }
}
