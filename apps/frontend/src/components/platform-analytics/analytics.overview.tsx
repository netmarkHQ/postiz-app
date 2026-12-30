'use client';

import useSWR from 'swr';
import { useCallback, useMemo, useState } from 'react';
import { groupBy } from 'lodash';
import clsx from 'clsx';
import { useRouter } from 'next/navigation';
import { useFetch } from '@gitroom/helpers/utils/custom.fetch';
import { useT } from '@gitroom/react/translation/get.transation.service.client';
import { Button } from '@gitroom/react/form/button';
import { LoadingComponent } from '@gitroom/frontend/components/layout/loading';
import { PlatformIcon } from '@gitroom/frontend/components/ui/platform.icon.component';
import { formatMetric } from '@gitroom/frontend/components/platform-analytics/analytics.metric';

interface HistoryRow {
  metric: string;
  date: string;
  value: number;
  kind: 'sum' | 'average' | 'percent' | 'ratio' | 'latest' | null;
  integration: { id: string; name: string; providerIdentifier: string };
}

const useMetricHistory = (days: number) => {
  const fetch = useFetch();
  const load = useCallback(async () => {
    return (await (
      await fetch(`/analytics/history?days=${days}`)
    ).json()) as HistoryRow[];
  }, [days]);
  return useSWR(`analytics-history-${days}`, load, {
    revalidateOnFocus: false,
  });
};

// The rows of one metric, oldest first, as one number for the whole period
const periodValue = (rows: HistoryRow[]) => {
  const last = rows[rows.length - 1];
  if (last.kind === 'latest') {
    return last.value;
  }
  const sum = rows.reduce((all, row) => all + row.value, 0);
  return ['average', 'percent', 'ratio'].includes(last.kind || '')
    ? sum / rows.length
    : sum;
};

export const AnalyticsOverview = () => {
  const t = useT();
  const router = useRouter();
  const [days, setDays] = useState(30);
  const { data, isLoading } = useMetricHistory(days);
  const channels = useMemo(
    () => Object.values(groupBy(data || [], (row) => row.integration.id)),
    [data]
  );
  const options = [
    { key: 7, value: t('7_days', '7 Days') },
    { key: 30, value: t('30_days', '30 Days') },
    { key: 90, value: t('90_days', '90 Days') },
  ];

  return (
    <div className="bg-newBgColorInner flex-1 min-w-0 flex flex-col gap-[15px] p-[20px] mobile:p-[12px]">
      <div className="flex items-center justify-between gap-[12px] mobile:flex-col mobile:items-stretch">
        <Button onClick={() => router.push('/analytics')}>
          {t('back_to_channel_analytics', 'Back to channel analytics')}
        </Button>
        <div className="flex p-[4px] border border-newTableBorder rounded-[8px] text-[14px] font-[500]">
          {options.map((option) => (
            <button
              type="button"
              key={option.key}
              onClick={() => setDays(option.key)}
              className={clsx(
                'pt-[6px] pb-[5px] px-[12px] min-w-[80px] text-center rounded-[6px] mobile:flex-1 mobile:min-w-0',
                days === option.key
                  ? 'text-textItemFocused bg-boxFocused'
                  : 'text-textItemBlur'
              )}
            >
              {option.value}
            </button>
          ))}
        </div>
      </div>
      {isLoading && <LoadingComponent />}
      {!isLoading && !channels.length && (
        <div className="text-textItemBlur">
          {t(
            'no_stored_analytics_yet',
            'No numbers stored yet. They are collected once a day.'
          )}
        </div>
      )}
      {channels.map((rows) => (
        <div
          key={rows[0].integration.id}
          className="flex flex-col gap-[10px] border border-newTableBorder rounded-[8px] p-[16px]"
        >
          <div className="flex items-center gap-[8px] text-[18px] font-[600]">
            <PlatformIcon
              identifier={rows[0].integration.providerIdentifier}
              size={18}
            />
            <span className="truncate">{rows[0].integration.name}</span>
          </div>
          <div className="grid grid-cols-4 mobile:grid-cols-2 gap-[10px]">
            {Object.entries(groupBy(rows, 'metric')).map(([metric, points]) => (
              <div
                key={metric}
                className="flex flex-col border border-newTableBorder rounded-[8px] p-[12px]"
              >
                <div className="text-[13px] text-textItemBlur">{metric}</div>
                <div className="text-[24px] font-[600]">
                  {formatMetric(periodValue(points), {
                    average: points[points.length - 1].kind === 'percent',
                    ratio: points[points.length - 1].kind === 'ratio',
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
};
