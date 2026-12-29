import { AgentToolInterface } from '@gitroom/nestjs-libraries/chat/agent.tool.interface';
import { createTool } from '@mastra/core/tools';
import { z } from 'zod';
import { Injectable } from '@nestjs/common';
import { MetricsService } from '@gitroom/nestjs-libraries/database/prisma/metrics/metrics.service';
import { checkAuth } from '@gitroom/nestjs-libraries/chat/auth.context';

@Injectable()
export class MetricsHistoryTool implements AgentToolInterface {
  constructor(private _metricsService: MetricsService) {}
  name = 'metricsHistoryTool';

  run() {
    return createTool({
      id: 'metricsHistoryTool',
      mcp: {
        annotations: {
          title: 'Metrics History',
          readOnlyHint: true,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      description: `
Get the stored daily numbers of the channels, for trends and comparisons across channels and periods.
Without "id" it returns every channel of the organization. Days without a row have no stored value.
`,
      inputSchema: z.object({
        id: z.string().optional().describe('The "id" of one channel'),
        days: z.number().int().min(1).max(730).optional().describe('Defaults to 30'),
      }),
      outputSchema: z.object({
        output: z.array(
          z.object({
            channelId: z.string(),
            channel: z.string(),
            platform: z.string(),
            metric: z.string(),
            date: z.string(),
            value: z.number(),
          })
        ),
      }),
      execute: async (inputData, context) => {
        checkAuth(inputData, context);
        const org = JSON.parse(
          (context?.requestContext as any)?.get('organization') as string
        );
        const rows = await this._metricsService.getHistory(
          org.id,
          inputData.days || 30,
          inputData.id
        );

        return {
          output: rows.map((r) => ({
            channelId: r.integration.id,
            channel: r.integration.name,
            platform: r.integration.providerIdentifier,
            metric: r.metric,
            date: r.date,
            value: r.value,
          })),
        };
      },
    });
  }
}
