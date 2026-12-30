import {
  AnalyticsData,
  AuthTokenDetails,
  SocialProvider,
} from '@gitroom/nestjs-libraries/integrations/social/social.integrations.interface';
import { RefreshToken } from '@gitroom/nestjs-libraries/integrations/social.abstract';
import { ReportSourceAbstract } from '@gitroom/nestjs-libraries/integrations/social/report.source.abstract';
import { META_GRAPH_API_VERSION } from '@gitroom/nestjs-libraries/integrations/social/facebook.provider';
import { DashboardFunction } from '@gitroom/nestjs-libraries/integrations/dashboard.function.decorator';
import { makeSecureId } from '@gitroom/nestjs-libraries/services/make.secure.id';
import dayjs from 'dayjs';

const GRAPH = `https://graph.facebook.com/${META_GRAPH_API_VERSION}`;

export class MetaAdsProvider
  extends ReportSourceAbstract
  implements SocialProvider
{
  identifier = 'meta-ads';
  name = 'Meta Ads';
  scopes = ['ads_read'];
  noRefreshBeforeCall = true;

  private redirectUri() {
    return `${process.env.FRONTEND_URL}/integrations/social/${this.identifier}`;
  }

  private async metaFetch(url: string) {
    const data = await (await fetch(url)).json();
    if (data.error) {
      // 190 is an expired or revoked token
      if (data.error.code === 190) {
        throw new RefreshToken(this.identifier, JSON.stringify(data), '{}');
      }
      console.error(
        `${this.identifier} request failed:`,
        JSON.stringify(data.error)
      );
      // thrown so a partial report is not cached as a full one
      throw new Error(data.error.message);
    }

    return data;
  }

  async generateAuthUrl() {
    const state = makeSecureId(6);
    return {
      url:
        `https://www.facebook.com/${META_GRAPH_API_VERSION}/dialog/oauth` +
        `?client_id=${process.env.FACEBOOK_APP_ID}` +
        `&redirect_uri=${encodeURIComponent(this.redirectUri())}` +
        `&state=${state}` +
        `&scope=${this.scopes.join(',')}` +
        `&auth_type=rerequest`,
      codeVerifier: makeSecureId(10),
      state,
    };
  }

  async authenticate(params: {
    code: string;
    codeVerifier: string;
    refresh?: string;
  }): Promise<AuthTokenDetails> {
    const app =
      `client_id=${process.env.FACEBOOK_APP_ID}` +
      `&client_secret=${process.env.FACEBOOK_APP_SECRET}`;
    const short = await this.metaFetch(
      `${GRAPH}/oauth/access_token?${app}` +
        `&redirect_uri=${encodeURIComponent(this.redirectUri())}` +
        `&code=${params.code}`
    );
    const { access_token } = await this.metaFetch(
      `${GRAPH}/oauth/access_token?grant_type=fb_exchange_token&${app}` +
        `&fb_exchange_token=${short.access_token}`
    );
    const { data } = await this.metaFetch(
      `${GRAPH}/me/permissions?access_token=${access_token}`
    );
    this.checkScopes(
      this.scopes,
      (data || [])
        .filter((d: any) => d.status === 'granted')
        .map((p: any) => p.permission)
    );
    const { id, name, picture } = await this.metaFetch(
      `${GRAPH}/me?fields=id,name,picture&access_token=${access_token}`
    );

    return {
      id: `${this.identifier}_${id}`,
      name,
      accessToken: access_token,
      refreshToken: access_token,
      expiresIn: dayjs().add(59, 'days').unix() - dayjs().unix(),
      picture: picture?.data?.url || '',
      username: '',
    };
  }

  // a Meta token cannot be renewed, the channel has to be reconnected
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
    const accounts: Array<{ id: string; name: string }> = [];
    let url:
      | string
      | undefined = `${GRAPH}/me/adaccounts?fields=id,name&limit=100&access_token=${accessToken}`;

    while (url) {
      const response: any = await this.metaFetch(url);
      for (const account of response.data || []) {
        accounts.push({ id: account.id, name: account.name || account.id });
      }
      url = response.paging?.next;
    }

    return accounts;
  }

  async analytics(
    id: string,
    accessToken: string,
    date: number
  ): Promise<AnalyticsData[]> {
    const range = JSON.stringify({
      since: dayjs().subtract(date, 'day').format('YYYY-MM-DD'),
      until: dayjs().format('YYYY-MM-DD'),
    });
    const rows: any[] = [];
    let url: string | undefined =
      `${GRAPH}/${id}/insights?fields=account_currency,spend,impressions,clicks,reach,actions` +
      `&time_increment=1&time_range=${encodeURIComponent(range)}` +
      `&limit=100&access_token=${accessToken}`;

    while (url) {
      const response: any = await this.metaFetch(url);
      rows.push(...(response.data || []));
      url = response.paging?.next;
    }
    if (!rows.length) {
      return [];
    }

    const day = (row: any) => row.date_start;
    const clicks = (row: any) => Number(row.clicks || 0);
    const impressions = (row: any) => Number(row.impressions || 0);

    return [
      this.series(
        rows,
        `Cost (${rows[0].account_currency})`,
        day,
        (row) => Number(row.spend || 0),
        { aggregation: 'sum' }
      ),
      this.series(rows, 'Impressions', day, impressions, {
        aggregation: 'sum',
      }),
      this.series(rows, 'Clicks', day, clicks, { aggregation: 'sum' }),
      this.ctr(rows, day, clicks, impressions),
      this.series(rows, 'Daily reach', day, (row) => Number(row.reach || 0), {
        aggregation: 'average',
      }),
      this.series(
        rows,
        'Leads',
        day,
        (row) =>
          Number(
            row.actions?.find((a: any) => a.action_type === 'lead')?.value || 0
          ),
        { aggregation: 'sum' }
      ),
    ];
  }
}
