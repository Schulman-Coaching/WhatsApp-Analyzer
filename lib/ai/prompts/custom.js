/**
 * Custom Analysis Prompt Builder
 * Allows users to define their own analysis focus
 */

export const CUSTOM_PROMPT_TEMPLATE = `You are an expert analyst. The user has provided a custom analysis request for a WhatsApp group chat.

User's Analysis Request:
{{userPrompt}}

Please analyze the chat according to the user's request and provide insights, findings, and recommendations.

Group Information:
- Total Members: {{memberCount}}
- Total Messages: {{messageCount}}
- Date Range: {{dateRange}}

Top Contributors:
{{topContributors}}

Sample Messages:
{{messageSamples}}

Provide your analysis in the following JSON format:
{
  "analysisType": "description of what was analyzed",
  "keyFindings": [
    {
      "finding": "main finding",
      "evidence": ["supporting evidence from chat"],
      "significance": "why this matters"
    }
  ],
  "detailedAnalysis": {
    "section1Title": {
      "content": "detailed analysis content",
      "examples": ["relevant examples"]
    }
  },
  "dataPoints": [
    {
      "metric": "what was measured",
      "value": "the value",
      "interpretation": "what this means"
    }
  ],
  "recommendations": [
    {
      "priority": "high/medium/low",
      "recommendation": "specific action",
      "rationale": "why this is recommended",
      "expectedOutcome": "what to expect"
    }
  ],
  "additionalInsights": ["any other relevant observations"],
  "summary": "Executive summary of the analysis"
}`;

/**
 * Build a custom analysis prompt
 * @param {string} userPrompt - The user's custom analysis request
 * @param {object} chatData - The chat data
 * @returns {string} - The complete prompt
 */
export function buildCustomPrompt(userPrompt, chatData) {
  const { members, totalMessages, dateRange, samples } = chatData;

  const topContributors = members
    .slice(0, 10)
    .map(m => `- ${m.name}: ${m.messageCount} messages`)
    .join('\n');

  const messageSamples = samples
    .map(s => `[${s.sender}]: ${s.content.substring(0, 200)}${s.content.length > 200 ? '...' : ''}`)
    .join('\n');

  return CUSTOM_PROMPT_TEMPLATE
    .replace('{{userPrompt}}', userPrompt)
    .replace('{{memberCount}}', members.length.toString())
    .replace('{{messageCount}}', totalMessages.toString())
    .replace('{{dateRange}}', dateRange.start && dateRange.end
      ? `${new Date(dateRange.start).toLocaleDateString()} to ${new Date(dateRange.end).toLocaleDateString()}`
      : 'Unknown')
    .replace('{{topContributors}}', topContributors)
    .replace('{{messageSamples}}', messageSamples);
}

/**
 * Predefined custom analysis templates
 */
export const CUSTOM_TEMPLATES = {
  competitorAnalysis: {
    name: 'Competitor Analysis',
    prompt: `Identify any mentions of competitors, alternative products, or comparisons.
    Look for: brand mentions, product comparisons, switching discussions, feature requests that mention competitors.
    Provide insights on competitive positioning and threats.`
  },

  actionItems: {
    name: 'Action Item Extraction',
    prompt: `Extract all action items, tasks, and commitments mentioned in the chat.
    For each: identify what needs to be done, who is responsible, any deadlines mentioned, and current status.
    Flag any overdue or forgotten items.`
  },

  eventPlanning: {
    name: 'Event/Meeting Analysis',
    prompt: `Identify all events, meetings, and gatherings discussed in the chat.
    Extract: event names, dates/times, locations, attendees, agendas, and outcomes.
    Highlight any scheduling conflicts or planning issues.`
  },

  decisionHistory: {
    name: 'Decision History',
    prompt: `Document all decisions made in this chat history.
    For each decision: what was decided, who made it, what alternatives were considered, and the rationale.
    Track any decisions that were later changed or revisited.`
  },

  resourceSharing: {
    name: 'Resource Analysis',
    prompt: `Catalog all resources shared in the chat: links, documents, tools, recommendations.
    Organize by category and assess which resources were most valuable based on follow-up discussion.
    Identify resource gaps.`
  },

  influencerMapping: {
    name: 'Influence Mapping',
    prompt: `Analyze the influence dynamics in this group.
    Identify: who drives discussions, whose opinions are valued, who has expertise in what areas.
    Map the informal leadership structure.`
  },

  conflictAnalysis: {
    name: 'Conflict Analysis',
    prompt: `Identify any conflicts, disagreements, or tensions in the chat.
    Analyze: what caused them, who was involved, how they were resolved (if at all).
    Provide recommendations for conflict prevention.`
  },

  productFeedback: {
    name: 'Product Feedback',
    prompt: `Extract all product or service feedback from the chat.
    Categorize into: bugs, feature requests, complaints, praise, suggestions.
    Prioritize based on frequency and sentiment intensity.`
  }
};

export default {
  CUSTOM_PROMPT_TEMPLATE,
  buildCustomPrompt,
  CUSTOM_TEMPLATES
};
