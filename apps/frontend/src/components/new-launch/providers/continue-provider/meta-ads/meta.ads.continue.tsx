'use client';

import { withContinueProvider } from '../with-continue-provider';

interface SourceItem {
  id: string;
  name: string;
}

export const MetaAdsContinue = withContinueProvider<SourceItem, { id: string }>(
  {
    endpoint: 'pages',
    swrKey: 'load-meta-ads-accounts',
    titleKey: 'select_ad_accounts',
    titleDefault: 'Select ad accounts:',
    emptyStateMessages: [
      {
        key: 'meta_ads_nothing_found',
        text: "We couldn't find any Meta ad accounts for this login.",
      },
    ],
    multiple: true,
    getItemId: (item) => item.id,
    getSelectionValue: (item) => ({ id: item.id }),
    transformSaveData: (selection) => selection,
    isSelected: (item, selection) => selection?.id === item.id,
    renderItem: (item) => (
      <div className="w-full text-center text-sm font-medium break-all">
        {item.name}
      </div>
    ),
  }
);
