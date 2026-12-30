import { Injectable } from '@nestjs/common';
import { PrismaRepository } from '@gitroom/nestjs-libraries/database/prisma/prisma.service';

export interface MetricPoint {
  metric: string;
  date: string;
  value: number;
  kind: string;
}

@Injectable()
export class MetricsRepository {
  constructor(
    private _channelMetric: PrismaRepository<'channelMetric'>,
    private _integration: PrismaRepository<'integration'>
  ) {}

  getCollectableChannels() {
    return this._integration.model.integration.findMany({
      where: {
        type: 'social',
        deletedAt: null,
        disabled: false,
        inBetweenSteps: false,
        refreshNeeded: false,
      },
      select: { id: true, organizationId: true },
    });
  }

  async savePoints(
    organizationId: string,
    integrationId: string,
    points: MetricPoint[]
  ) {
    for (const { metric, date, value, kind } of points) {
      await this._channelMetric.model.channelMetric.upsert({
        where: {
          integrationId_metric_date: { integrationId, metric, date },
        },
        create: {
          organizationId,
          integrationId,
          metric,
          date,
          value,
          kind,
        },
        update: { value, kind },
      });
    }
  }

  getHistory(organizationId: string, from: string, integrationId?: string) {
    return this._channelMetric.model.channelMetric.findMany({
      where: {
        organizationId,
        date: { gte: from },
        ...(integrationId ? { integrationId } : {}),
        integration: { deletedAt: null },
      },
      select: {
        metric: true,
        date: true,
        value: true,
        kind: true,
        integration: {
          select: { id: true, name: true, providerIdentifier: true },
        },
      },
      orderBy: [{ date: 'asc' }, { metric: 'asc' }],
    });
  }
}
