/**
 * @license
 * Copyright 2025 Qwen
 * SPDX-License-Identifier: Apache-2.0
 */
import { OpenAIContentGenerator } from './openaiContentGenerator.ts';
import { DashScopeOpenAICompatibleProvider, DeepSeekOpenAICompatibleProvider, ModelScopeOpenAICompatibleProvider, OpenRouterOpenAICompatibleProvider, DefaultOpenAICompatibleProvider, } from './provider/index.ts';
export { OpenAIContentGenerator } from './openaiContentGenerator.ts';
export { ContentGenerationPipeline } from './pipeline.ts';
export { DashScopeOpenAICompatibleProvider, DeepSeekOpenAICompatibleProvider, OpenRouterOpenAICompatibleProvider, } from './provider/index.ts';
export { OpenAIContentConverter } from './converter.ts';
/**
 * Create an OpenAI-compatible content generator with the appropriate provider
 */
export function createOpenAIContentGenerator(contentGeneratorConfig, cliConfig) {
    const provider = determineProvider(contentGeneratorConfig, cliConfig);
    return new OpenAIContentGenerator(contentGeneratorConfig, cliConfig, provider);
}
/**
 * Determine the appropriate provider based on configuration
 */
export function determineProvider(contentGeneratorConfig, cliConfig) {
    const config = contentGeneratorConfig || cliConfig.getContentGeneratorConfig();
    // Check for DashScope provider
    if (DashScopeOpenAICompatibleProvider.isDashScopeProvider(config)) {
        return new DashScopeOpenAICompatibleProvider(contentGeneratorConfig, cliConfig);
    }
    if (DeepSeekOpenAICompatibleProvider.isDeepSeekProvider(config)) {
        return new DeepSeekOpenAICompatibleProvider(contentGeneratorConfig, cliConfig);
    }
    // Check for OpenRouter provider
    if (OpenRouterOpenAICompatibleProvider.isOpenRouterProvider(config)) {
        return new OpenRouterOpenAICompatibleProvider(contentGeneratorConfig, cliConfig);
    }
    // Check for ModelScope provider
    if (ModelScopeOpenAICompatibleProvider.isModelScopeProvider(config)) {
        return new ModelScopeOpenAICompatibleProvider(contentGeneratorConfig, cliConfig);
    }
    // Default provider for standard OpenAI-compatible APIs
    return new DefaultOpenAICompatibleProvider(contentGeneratorConfig, cliConfig);
}
// Services
export { DefaultTelemetryService, } from './telemetryService.ts';
export { EnhancedErrorHandler } from './errorHandler.ts';
//# sourceMappingURL=index.js.map