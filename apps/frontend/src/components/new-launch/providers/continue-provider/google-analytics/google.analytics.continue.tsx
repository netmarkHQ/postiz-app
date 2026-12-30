'use client';

import { withContinueProvider } from '../with-continue-provider';

interface SourceItem {
  id: string;
  name: string;
}

export const GoogleAnalyticsContinue = withContinueProvider<
  SourceItem,
  { id: string }
>({
  endpoint: 'pages',
  swrKey: 'load-analytics-properties',
  titleKey: 'select_properties',
  titleDefault: 'Select properties:',
  emptyStateMessages: [
    {
      key: 'google_analytics_nothing_found',
      text: "We couldn't find any Analytics properties for this Google account.",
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
});
