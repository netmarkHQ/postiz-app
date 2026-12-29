import { Injectable } from '@nestjs/common';
import { Activity, ActivityMethod } from 'nestjs-temporal-core';
import { MetricsService } from '@gitroom/nestjs-libraries/database/prisma/metrics/metrics.service';

@Injectable()
@Activity()
export class MetricsActivity {
  constructor(private _metricsService: MetricsService) {}

  @ActivityMethod()
  async getMetricChannels() {
    return this._metricsService.getCollectableChannels();
  }

  @ActivityMethod()
  async collectChannelMetrics(organizationId: string, integrationId: string) {
    return this._metricsService.collectChannel(organizationId, integrationId);
  }
}
