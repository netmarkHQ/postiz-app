import {
  AnalyticsData,
  AuthTokenDetails,
  SocialProvider,
} from '@gitroom/nestjs-libraries/integrations/social/social.integrations.interface';
import { RefreshToken } from '@gitroom/nestjs-libraries/integrations/social.abstract';
import { ReportSourceAbstract } from '@gitroom/nestjs-libraries/integrations/social/report.source.abstract';
import { DashboardFunction } from '@gitroom/nestjs-libraries/integrations/dashboard.function.decorator';
import { makeSecureId } from '@gitroom/nestjs-libraries/services/make.secure.id';
import dayjs from 'dayjs';

const API = 'https://business-api.tiktok.com/open_api/v1.3';

// The TikTok Marketing API, an app of its own next to the publishing ones
export class TiktokAdsProvider
  extends ReportSourceAbstract
  implements SocialProvider
{
  identifier = 'tiktok-ads';
  name = 'TikTok Ads';
  scopes = [] as string[];

  private async tiktokFetch(url: string, accessToken: string) {
    const data = await (
      await fetch(url, { headers: { 'Access-Token': accessToken } })
    ).json();
    if (data.code !== 0) {
      // 40105 is an invalid or revoked token
      if (data.code === 40105) {
        throw new RefreshToken(this.identifier, JSON.stringify(data), '{}');
      }
      console.error(`${this.identifier} request failed:`, JSON.stringify(data));
      // thrown so a partial report is not cached as a full one
      throw new Error(data.message);
    }

    return data.data || {};
  }

  async generateAuthUrl() {
    const state = makeSecureId(7);
    return {
      url:
        'https://business-api.tiktok.com/portal/auth' +
        `?app_id=${process.env.TIKTOK_ADS_APP_ID}` +
        `&state=${state}` +
        `&redirect_uri=${encodeURIComponent(
          `${process.env.FRONTEND_URL}/integrations/social/${this.identifier}`
        )}`,
      codeVerifier: makeSecureId(11),
      state,
    };
  }

  async authenticate(params: {
    code: string;
    codeVerifier: string;
    refresh?: string;
  }): Promise<AuthTokenDetails> {
    const response = await (
      await fetch(`${API}/oauth2/access_token/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          app_id: process.env.TIKTOK_ADS_APP_ID,
          secret: process.env.TIKTOK_ADS_APP_SECRET,
          auth_code: params.code,
        }),
      })
    ).json();
    const { data } = response;
    if (response.code !== 0 || !data?.advertiser_ids?.length) {
      console.error(
        `${this.identifier} sign-in failed:`,
        response.code,
        response.message
      );
      throw new Error(response.message || 'No TikTok ad account was shared');
    }

    return {
      id: `${this.identifier}_${data.advertiser_ids[0]}`,
      name: this.name,
      accessToken: data.access_token,
      refreshToken: data.access_token,
      // Marketing API tokens stay valid until they are revoked
      expiresIn: dayjs().add(10, 'year').unix() - dayjs().unix(),
      picture: '',
      username: '',
    };
  }

  async refreshToken(refresh_token: string): Promise<AuthTokenDetails> {
    return {
      refreshToken: '',
      expiresIn: 0,
      accessToken: '',
      id: '',
      name: '',
      picture: '',
      username: '',
    };
  }

  @DashboardFunction()
  async pages(accessToken: string) {
    const { list } = await this.tiktokFetch(
      `${API}/oauth2/advertiser/get/?app_id=${process.env.TIKTOK_ADS_APP_ID}&secret=${process.env.TIKTOK_ADS_APP_SECRET}`,
      accessToken
    );

    return ((list || []) as any[]).map((advertiser) => ({
      id: String(advertiser.advertiser_id),
      name: String(advertiser.advertiser_name),
    }));
  }

  async analytics(
    id: string,
    accessToken: string,
    date: number
  ): Promise<AnalyticsData[]> {
    const rows: any[] = [];
    const until = dayjs();
    let since = until.subtract(date, 'day');

    // a report by day covers at most 30 days
    while (!since.isAfter(until, 'day')) {
      const end = since.add(29, 'day');
      const query = new URLSearchParams({
        advertiser_id: id,
        report_type: 'BASIC',
        data_level: 'AUCTION_ADVERTISER',
        dimensions: JSON.stringify(['advertiser_id', 'stat_time_day']),
        metrics: JSON.stringify([
          'spend',
          'impressions',
          'clicks',
          'conversion',
        ]),
        start_date: since.format('YYYY-MM-DD'),
        end_date: (end.isAfter(until) ? until : end).format('YYYY-MM-DD'),
        page_size: '100',
      });
      const { list } = await this.tiktokFetch(
        `${API}/report/integrated/get/?${query}`,
        accessToken
      );
      rows.push(...(list || []));
      since = end.add(1, 'day');
    }
    if (!rows.length) {
      return [];
    }

    rows.sort((a, b) =>
      a.dimensions.stat_time_day.localeCompare(b.dimensions.stat_time_day)
    );

    const day = (row: any) => row.dimensions.stat_time_day.slice(0, 10);
    const clicks = (row: any) => Number(row.metrics.clicks || 0);
    const impressions = (row: any) => Number(row.metrics.impressions || 0);

    return [
      this.series(rows, 'Cost', day, (row) => Number(row.metrics.spend || 0), {
        aggregation: 'sum',
      }),
      this.series(rows, 'Impressions', day, impressions, {
        aggregation: 'sum',
      }),
      this.series(rows, 'Clicks', day, clicks, { aggregation: 'sum' }),
      this.ctr(rows, day, clicks, impressions),
      this.series(
        rows,
        'Conversions',
        day,
        (row) => Number(row.metrics.conversion || 0),
        { aggregation: 'sum' }
      ),
    ];
  }
}
