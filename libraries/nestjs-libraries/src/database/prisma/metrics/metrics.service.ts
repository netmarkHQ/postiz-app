import { Injectable } from '@nestjs/common';
import { Organization } from '@prisma/client';
import dayjs from 'dayjs';
import {
  MetricPoint,
  MetricsRepository,
} from '@gitroom/nestjs-libraries/database/prisma/metrics/metrics.repository';
import { IntegrationService } from '@gitroom/nestjs-libraries/database/prisma/integrations/integration.service';

@Injectable()
export class MetricsService {
  constructor(
    private _metricsRepository: MetricsRepository,
    private _integrationService: IntegrationService
  ) {}

  getCollectableChannels() {
    return this._metricsRepository.getCollectableChannels();
  }

  async collectChannel(organizationId: string, integrationId: string) {
    const analytics = await this._integrationService.checkAnalytics(
      { id: organizationId } as Organization,
      integrationId,
      '7'
    );

    const today = dayjs().format('YYYY-MM-DD');
    const points: MetricPoint[] = (analytics || []).flatMap((item) => {
      // Values that are not one per day are a snapshot of today
      const data = item.notDaily
        ? item.data.slice(-1).map((p) => ({ ...p, date: today }))
        : item.data;
      const kind = item.notDaily
        ? 'latest'
        : item.ratio
        ? 'ratio'
        : item.average
        ? 'average'
        : item.aggregation === 'average'
        ? 'mean'
        : item.aggregation || 'sum';

      return data
        .map((p) => ({
          metric: item.label,
          date: dayjs(p.date).format('YYYY-MM-DD'),
          value: Number(p.total),
          kind,
        }))
        .filter((p) => Number.isFinite(p.value));
    });

    await this._metricsRepository.savePoints(
      organizationId,
      integrationId,
      points
    );

    return points.length;
  }

  getHistory(organizationId: string, days: number, integrationId?: string) {
    const range = days > 0 ? Math.min(days, 730) : 30;
    return this._metricsRepository.getHistory(
      organizationId,
      dayjs().subtract(range, 'day').format('YYYY-MM-DD'),
      integrationId
    );
  }
}
