'use client';

import { InstagramContinue } from '@gitroom/frontend/components/new-launch/providers/continue-provider/instagram/instagram.continue';
import { FacebookContinue } from '@gitroom/frontend/components/new-launch/providers/continue-provider/facebook/facebook.continue';
import { LinkedinContinue } from '@gitroom/frontend/components/new-launch/providers/continue-provider/linkedin/linkedin.continue';
import { GmbContinue } from '@gitroom/frontend/components/new-launch/providers/continue-provider/gmb/gmb.continue';
import { YoutubeContinue } from '@gitroom/frontend/components/new-launch/providers/continue-provider/youtube/youtube.continue';
import { TumblrContinue } from '@gitroom/frontend/components/new-launch/providers/continue-provider/tumblr/tumblr.continue';

import { GoogleSearchConsoleContinue } from '@gitroom/frontend/components/new-launch/providers/continue-provider/google-search-console/google.search.console.continue';
import { GoogleAdsContinue } from '@gitroom/frontend/components/new-launch/providers/continue-provider/google-ads/google.ads.continue';
import { MetaAdsContinue } from '@gitroom/frontend/components/new-launch/providers/continue-provider/meta-ads/meta.ads.continue';
import { TiktokAdsContinue } from '@gitroom/frontend/components/new-launch/providers/continue-provider/tiktok-ads/tiktok.ads.continue';
import { GoogleAnalyticsContinue } from '@gitroom/frontend/components/new-launch/providers/continue-provider/google-analytics/google.analytics.continue';

export const continueProviderList = {
  instagram: InstagramContinue,
  facebook: FacebookContinue,
  'linkedin-page': LinkedinContinue,
  gmb: GmbContinue,
  youtube: YoutubeContinue,
  tumblr: TumblrContinue,
  'google-search-console': GoogleSearchConsoleContinue,
  'google-analytics': GoogleAnalyticsContinue,
  'google-ads': GoogleAdsContinue,
  'meta-ads': MetaAdsContinue,
  'tiktok-ads': TiktokAdsContinue,
};
