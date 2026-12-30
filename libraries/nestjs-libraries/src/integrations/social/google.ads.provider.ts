import {
  AnalyticsData,
  SocialProvider,
} from '@gitroom/nestjs-libraries/integrations/social/social.integrations.interface';
import { RefreshToken } from '@gitroom/nestjs-libraries/integrations/social.abstract';
import { GoogleSourceAbstract } from '@gitroom/nestjs-libraries/integrations/social/google.source.abstract';
import { DashboardFunction } from '@gitroom/nestjs-libraries/integrations/dashboard.function.decorator';
import dayjs from 'dayjs';

const API = 'https://googleads.googleapis.com/v26';

export class GoogleAdsProvider
  extends GoogleSourceAbstract
  implements SocialProvider
{
  identifier = 'google-ads';
  name = 'Google Ads';
  scopes = [
    'https://www.googleapis.com/auth/userinfo.profile',
    'https://www.googleapis.com/auth/userinfo.email',
    'https://www.googleapis.com/auth/adwords',
  ];

  private async search(
    accessToken: string,
    loginCustomerId: string,
    customerId: string,
    query: string
  ) {
    const results: any[] = [];
    let pageToken = '';

    do {
      const data = await this.googleFetch(
        accessToken,
        `${API}/customers/${customerId}/googleAds:search`,
        { query, ...(pageToken ? { pageToken } : {}) },
        { 'login-customer-id': loginCustomerId }
      );
      // thrown so a failed report is not cached as an empty one
      if (data.error) {
        throw new Error(data.error.message);
      }
      results.push(...(data.results || []));
      pageToken = data.nextPageToken || '';
    } while (pageToken);

    return results;
  }

  // an account under a manager is only readable "as" that manager. The route
  // can change, so it is looked up each time and never part of the channel id
  private async accounts(accessToken: string) {
    const { resourceNames } = await this.googleFetch(
      accessToken,
      `${API}/customers:listAccessibleCustomers`
    );
    const accounts = new Map<string, { name: string; loginId: string }>();

    for (const resourceName of (resourceNames || []) as string[]) {
      const loginId = resourceName.split('/')[1];
      try {
        const clients = await this.search(
          accessToken,
          loginId,
          loginId,
          `SELECT customer_client.id, customer_client.descriptive_name, customer_client.manager FROM customer_client WHERE customer_client.status = 'ENABLED'`
        );
        for (const { customerClient } of clients) {
          if (!customerClient.manager) {
            accounts.set(customerClient.id, {
              name: customerClient.descriptiveName || customerClient.id,
              loginId,
            });
          }
        }
      } catch (err) {
        if (err instanceof RefreshToken) {
          throw err;
        }
        // a cancelled or unreachable account must not hide the others
      }
    }

    return accounts;
  }

  @DashboardFunction()
  async pages(accessToken: string) {
    return [...(await this.accounts(accessToken))].map(([id, { name }]) => ({
      id,
      name,
    }));
  }

  async analytics(
    id: string,
    accessToken: string,
    date: number
  ): Promise<AnalyticsData[]> {
    const account = (await this.accounts(accessToken)).get(id);
    if (!account) {
      throw new Error('The Google login has no access to this ad account');
    }
    const since = dayjs().subtract(date, 'day').format('YYYY-MM-DD');
    const until = dayjs().format('YYYY-MM-DD');
    const rows = await this.search(
      accessToken,
      account.loginId,
      id,
      `SELECT segments.date, customer.currency_code, metrics.cost_micros, metrics.impressions, metrics.clicks, metrics.conversions FROM customer WHERE segments.date BETWEEN '${since}' AND '${until}' ORDER BY segments.date`
    );
    if (!rows.length) {
      return [];
    }

    const day = (row: any) => row.segments.date;
    // the API leaves zero values out of the response, and sends numbers as text
    const clicks = (row: any) => Number(row.metrics.clicks || 0);
    const impressions = (row: any) => Number(row.metrics.impressions || 0);

    return [
      this.series(
        rows,
        `Cost (${rows[0].customer.currencyCode})`,
        day,
        (row) => Number(row.metrics.costMicros || 0) / 1_000_000,
        { aggregation: 'sum' }
      ),
      this.series(rows, 'Impressions', day, impressions, {
        aggregation: 'sum',
      }),
      this.series(rows, 'Clicks', day, clicks, { aggregation: 'sum' }),
      this.ctr(rows, day, clicks, impressions),
      this.series(
        rows,
        'Conversions',
        day,
        (row) => Number(row.metrics.conversions || 0),
        { aggregation: 'sum' }
      ),
    ];
  }
}
