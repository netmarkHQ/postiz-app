import { continueAsNew, proxyActivities, sleep } from '@temporalio/workflow';
import { MetricsActivity } from '@gitroom/orchestrator/activities/metrics.activity';

const { getMetricChannels, collectChannelMetrics } =
  proxyActivities<MetricsActivity>({
    startToCloseTimeout: '10 minute',
    retry: {
      maximumAttempts: 3,
      backoffCoefficient: 1,
      initialInterval: '2 minutes',
    },
  });

export async function collectMetricsWorkflow() {
  for (const { id, organizationId } of await getMetricChannels()) {
    try {
      await collectChannelMetrics(organizationId, id);
    } catch (err) {
      // One broken channel must not stop the others
    }
  }

  await sleep('24 hours');
  return await continueAsNew<typeof collectMetricsWorkflow>();
}
