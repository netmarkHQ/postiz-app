import {
  AnalyticsData,
  AuthTokenDetails,
} from '@gitroom/nestjs-libraries/integrations/social/social.integrations.interface';
import { RefreshToken } from '@gitroom/nestjs-libraries/integrations/social.abstract';
import { ReportSourceAbstract } from '@gitroom/nestjs-libraries/integrations/social/report.source.abstract';
import { makeSecureId } from '@gitroom/nestjs-libraries/services/make.secure.id';
import { google } from 'googleapis';

// A Google login connected as a report-only source
export abstract class GoogleSourceAbstract extends ReportSourceAbstract {
  abstract scopes: string[];

  private client() {
    return new google.auth.OAuth2({
      clientId:
        process.env.GOOGLE_INSIGHTS_CLIENT_ID || process.env.YOUTUBE_CLIENT_ID,
      clientSecret:
        process.env.GOOGLE_INSIGHTS_CLIENT_SECRET ||
        process.env.YOUTUBE_CLIENT_SECRET,
      redirectUri: `${process.env.FRONTEND_URL}/integrations/social/${this.identifier}`,
    });
  }

  private async account(client: ReturnType<GoogleSourceAbstract['client']>) {
    const { data } = await google
      .oauth2({ version: 'v2', auth: client })
      .userinfo.get();

    return {
      // the same Google login can connect several sources, each its own row
      id: `${this.identifier}_${data.id}`,
      name: data.name!,
      picture: data.picture || '',
      username: '',
    };
  }

  async generateAuthUrl() {
    const state = makeSecureId(7);
    return {
      url: this.client().generateAuthUrl({
        access_type: 'offline',
        prompt: 'consent',
        state,
        scope: this.scopes.slice(0),
      }),
      codeVerifier: makeSecureId(11),
      state,
    };
  }

  async authenticate(params: {
    code: string;
    codeVerifier: string;
    refresh?: string;
  }): Promise<AuthTokenDetails> {
    const client = this.client();
    const { tokens } = await client.getToken(params.code);
    client.setCredentials(tokens);
    const { scopes } = await client.getTokenInfo(tokens.access_token!);
    this.checkScopes(this.scopes, scopes);

    return {
      ...(await this.account(client)),
      accessToken: tokens.access_token!,
      refreshToken: tokens.refresh_token!,
      expiresIn: Math.floor((tokens.expiry_date! - Date.now()) / 1000),
    };
  }

  async refreshToken(refresh_token: string): Promise<AuthTokenDetails> {
    const client = this.client();
    client.setCredentials({ refresh_token });
    const { credentials } = await client.refreshAccessToken();

    return {
      ...(await this.account(client)),
      accessToken: credentials.access_token!,
      refreshToken: credentials.refresh_token || refresh_token,
      expiresIn: Math.floor((credentials.expiry_date! - Date.now()) / 1000),
    };
  }

  protected async googleFetch(
    accessToken: string,
    url: string,
    body?: object,
    headers: Record<string, string> = {}
  ) {
    const response = await fetch(url, {
      method: body ? 'POST' : 'GET',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...headers,
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const data = await response.json();
    if (response.status === 401) {
      throw new RefreshToken(this.identifier, JSON.stringify(data), '{}');
    }
    if (!response.ok) {
      console.error(
        `${this.identifier} request failed (${response.status}):`,
        JSON.stringify(data)
      );
    }

    return data;
  }
}
