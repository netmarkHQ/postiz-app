'use client';

import { withContinueProvider } from '../with-continue-provider';

interface SourceItem {
  id: string;
  name: string;
}

export const GoogleSearchConsoleContinue = withContinueProvider<
  SourceItem,
  { id: string }
>({
  endpoint: 'pages',
  swrKey: 'load-search-console-sites',
  titleKey: 'select_sites',
  titleDefault: 'Select websites:',
  emptyStateMessages: [
    {
      key: 'google_search_console_nothing_found',
      text: "We couldn't find any verified websites for this Google account.",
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
