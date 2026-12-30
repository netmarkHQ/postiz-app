import {
  AnalyticsData,
  AuthTokenDetails,
  PostDetails,
  PostResponse,
} from '@gitroom/nestjs-libraries/integrations/social/social.integrations.interface';
import {
  BadBody,
  SocialAbstract,
} from '@gitroom/nestjs-libraries/integrations/social.abstract';

// An account connected for its numbers only: a site, a property or an ad
// account is picked as the channel, and nothing is ever published to it
export abstract class ReportSourceAbstract extends SocialAbstract {
  abstract identifier: string;
  abstract name: string;
  isBetweenSteps = true;
  multiAdd = true;
  pageRequiredToPost = true;
  analyticsOnly = true;
  editor = 'none' as const;

  maxLength() {
    return 0;
  }

  analyticsDays() {
    return [7, 30, 90];
  }

  override async checkValidity(): Promise<string | true> {
    return 'This channel only reports numbers, it cannot publish posts';
  }

  // one point per row of a platform report
  protected series<T>(
    rows: T[],
    label: string,
    date: (row: T) => string,
    value: (row: T) => number,
    extra: Partial<AnalyticsData>
  ): AnalyticsData {
    return {
      label,
      percentageChange: 0,
      ...extra,
      data: rows.map((row) => ({
        total: String(value(row)),
        date: date(row),
      })),
    };
  }

  // the period's CTR is all clicks over all impressions, a mean of the daily
  // rates would let a day with ten impressions weigh as much as a busy one
  protected ctr<T>(
    rows: T[],
    date: (row: T) => string,
    clicks: (row: T) => number,
    impressions: (row: T) => number
  ): AnalyticsData {
    const rate = (some: number, of: number) => (of ? (some / of) * 100 : 0);
    const total = (value: (row: T) => number) =>
      rows.reduce((sum, row) => sum + value(row), 0);

    return this.series(
      rows,
      'CTR',
      date,
      (row) => rate(clicks(row), impressions(row)),
      {
        average: true,
        periodTotal: rate(total(clicks), total(impressions)).toFixed(2),
      }
    );
  }

  abstract pages(
    accessToken: string
  ): Promise<Array<{ id: string; name: string }>>;

  async fetchPageInformation(accessToken: string, data: { id: string }) {
    const page = (await this.pages(accessToken)).find((p) => p.id === data.id);

    return {
      id: page?.id || '',
      name: page?.name || '',
      access_token: accessToken,
      picture: '',
      username: '',
    };
  }

  async reConnect(
    id: string,
    requiredId: string,
    accessToken: string
  ): Promise<Omit<AuthTokenDetails, 'refreshToken' | 'expiresIn'>> {
    const information = await this.fetchPageInformation(accessToken, {
      id: requiredId,
    });
    if (!information.id) {
      throw new Error('The account has no access to this channel');
    }

    return {
      id: information.id,
      name: information.name,
      accessToken,
      picture: information.picture,
      username: information.username,
    };
  }

  async post(
    id: string,
    accessToken: string,
    postDetails: PostDetails[]
  ): Promise<PostResponse[]> {
    throw new BadBody(
      this.identifier,
      '{}',
      '{}',
      'This channel only reports numbers, it cannot publish posts'
    );
  }

  abstract analytics(
    id: string,
    accessToken: string,
    date: number
  ): Promise<AnalyticsData[]>;
}
