/**
 * AI Prompts Index
 * Central export for all analysis prompt templates
 */

import { buildSalesPrompt, SALES_PROMPT } from './sales.js';
import { buildCommunityPrompt, COMMUNITY_PROMPT } from './community.js';
import { buildSupportPrompt, SUPPORT_PROMPT } from './support.js';
import { buildCustomPrompt, CUSTOM_PROMPT_TEMPLATE, CUSTOM_TEMPLATES } from './custom.js';

/**
 * Analysis types available
 */
export const ANALYSIS_TYPES = {
  sales: {
    id: 'sales',
    name: 'Sales Opportunities',
    description: 'Identify AI/automation sales opportunities and pain points',
    icon: 'chart-line',
    buildPrompt: buildSalesPrompt
  },
  community: {
    id: 'community',
    name: 'Community Health',
    description: 'Analyze engagement, sentiment, and community dynamics',
    icon: 'users',
    buildPrompt: buildCommunityPrompt
  },
  support: {
    id: 'support',
    name: 'Support Triage',
    description: 'Extract issues, FAQs, and support insights',
    icon: 'headset',
    buildPrompt: buildSupportPrompt
  },
  custom: {
    id: 'custom',
    name: 'Custom Analysis',
    description: 'Define your own analysis focus',
    icon: 'edit',
    buildPrompt: (chatData, userPrompt) => buildCustomPrompt(userPrompt, chatData)
  }
};

/**
 * Get the prompt builder for an analysis type
 * @param {string} type - The analysis type
 * @returns {function} - The prompt builder function
 */
export function getPromptBuilder(type) {
  const analysisType = ANALYSIS_TYPES[type];
  if (!analysisType) {
    throw new Error(`Unknown analysis type: ${type}`);
  }
  return analysisType.buildPrompt;
}

/**
 * Build a prompt for the given analysis type
 * @param {string} type - The analysis type
 * @param {object} chatData - The chat data
 * @param {string} customPrompt - Optional custom prompt (for custom type)
 * @returns {string} - The complete prompt
 */
export function buildPrompt(type, chatData, customPrompt = null) {
  const builder = getPromptBuilder(type);

  if (type === 'custom' && customPrompt) {
    return builder(chatData, customPrompt);
  }

  return builder(chatData);
}

/**
 * Get all available analysis types
 * @returns {Array} - Array of analysis type objects
 */
export function getAnalysisTypes() {
  return Object.values(ANALYSIS_TYPES);
}

/**
 * Get available custom templates
 * @returns {object} - Object with custom template definitions
 */
export function getCustomTemplates() {
  return CUSTOM_TEMPLATES;
}

export {
  buildSalesPrompt,
  buildCommunityPrompt,
  buildSupportPrompt,
  buildCustomPrompt,
  SALES_PROMPT,
  COMMUNITY_PROMPT,
  SUPPORT_PROMPT,
  CUSTOM_PROMPT_TEMPLATE,
  CUSTOM_TEMPLATES
};

export default {
  ANALYSIS_TYPES,
  getPromptBuilder,
  buildPrompt,
  getAnalysisTypes,
  getCustomTemplates
};
