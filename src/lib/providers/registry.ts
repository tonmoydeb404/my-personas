import type { ProviderDefinition, ProviderId } from './provider'

/**
 * The providers users can connect. OpenRouter, xAI, Groq and Azure AI Foundry,
 * plus any OpenAI-compatible endpoint. The chat spec adds AI SDK model factories to these.
 */
export const PROVIDERS: Record<ProviderId, ProviderDefinition> = {
  openrouter: {
    id: 'openrouter',
    name: 'OpenRouter',
    keyHelp: 'Create a key at openrouter.ai/keys.',
    baseUrl: 'https://openrouter.ai/api/v1',
    authHeader: 'authorization',
    canCheckKey: true,
    // Web plugin on chat requests (spec 20, Verify).
    webSearch: true,
  },
  xai: {
    id: 'xai',
    name: 'xAI (Grok)',
    keyHelp: 'Create a key in the xAI console.',
    baseUrl: 'https://api.x.ai/v1',
    authHeader: 'authorization',
    canCheckKey: true,
    // Live Search via `search_parameters` on chat requests (spec 20, Verify).
    webSearch: true,
  },
  groq: {
    id: 'groq',
    name: 'Groq',
    keyHelp: 'Create a key at console.groq.com/keys.',
    baseUrl: 'https://api.groq.com/openai/v1',
    authHeader: 'authorization',
    canCheckKey: true,
  },
  azure: {
    id: 'azure',
    name: 'Azure AI Foundry',
    keyHelp: 'Use the key and endpoint from your Azure resource.',
    baseUrl: null,
    baseUrlPlaceholder: 'https://your-resource.openai.azure.com',
    authHeader: 'api-key',
    // Browser access to Azure endpoints is unverified (spec 06), so keys are saved unchecked.
    canCheckKey: false,
  },
  'openai-compatible': {
    id: 'openai-compatible',
    name: 'Other (OpenAI-compatible)',
    keyHelp: 'Any service that follows the OpenAI API.',
    baseUrl: null,
    baseUrlPlaceholder: 'https://example.com/v1',
    authHeader: 'authorization',
    canCheckKey: true,
  },
}

export const PROVIDER_LIST: Array<ProviderDefinition> = Object.values(PROVIDERS)

export function isProviderId(value: string): value is ProviderId {
  return value in PROVIDERS
}
