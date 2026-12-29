import { anthropic } from '@ai-sdk/anthropic';
import { openai } from '@ai-sdk/openai';
import type { LanguageModel } from 'ai';
import { ChatAnthropic } from '@langchain/anthropic';
import { ChatOpenAI } from '@langchain/openai';
import { BaseChatModel } from '@langchain/core/language_models/chat_models';
import { AnthropicAdapter, OpenAIAdapter } from '@copilotkit/runtime';

// Text generation runs on Claude when ANTHROPIC_API_KEY is set, otherwise on OpenAI
export const useClaude = () => !!process.env.ANTHROPIC_API_KEY;
export const hasTextAiKey = () => useClaude() || !!process.env.OPENAI_API_KEY;

const claudeModel = () => process.env.CLAUDE_MODEL || 'claude-sonnet-5-6';
const OPENAI_MODEL = 'gpt-6.2-sol';

export const agentModel = (): LanguageModel =>
  useClaude() ? anthropic(claudeModel()) : openai(OPENAI_MODEL);

export const chatModel = (useResponsesApi = false): BaseChatModel =>
  useClaude()
    ? new ChatAnthropic({ model: claudeModel() })
    : new ChatOpenAI({
        apiKey: process.env.OPENAI_API_KEY || 'sk-proj-',
        model: OPENAI_MODEL,
        ...(useResponsesApi ? { useResponsesApi: true } : {}),
      });

export const copilotAdapter = () =>
  useClaude()
    ? new AnthropicAdapter({ model: claudeModel() })
    : new OpenAIAdapter({ model: OPENAI_MODEL });
