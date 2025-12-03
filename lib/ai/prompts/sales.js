/**
 * Sales Opportunity Analysis Prompt
 * Identifies AI/automation sales opportunities from chat conversations
 */

export const SALES_PROMPT = `You are a business consultant specializing in AI and automation services. Analyze the following WhatsApp group chat messages and identify opportunities to sell AI and automation services to these group members.

For each opportunity, provide:
1. The type of service/solution
2. Pain points or needs identified from the conversation
3. Specific quotes or evidence from the chat
4. Potential value proposition
5. Estimated priority (High/Medium/Low)
6. Target members who would benefit most

Focus on identifying:
- Repetitive tasks that could be automated
- Data management/organization needs
- Customer service or communication bottlenecks
- Scheduling/coordination challenges
- Content creation needs
- Sales/marketing automation opportunities
- Document processing needs
- Workflow inefficiencies
- Integration needs between tools
- Reporting/analytics gaps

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
  "groupProfile": {
    "type": "business/community/family/other",
    "industry": "identified industry or null",
    "size": "small/medium/large",
    "activityLevel": "low/medium/high",
    "primaryTopics": ["topic1", "topic2"]
  },
  "opportunities": [
    {
      "id": 1,
      "title": "Opportunity Title",
      "category": "automation/ai/integration/analytics/other",
      "description": "Detailed description",
      "painPoints": ["pain point 1", "pain point 2"],
      "evidence": ["quote or observation 1", "quote or observation 2"],
      "solution": "Proposed solution",
      "valueProposition": "How this helps them",
      "priority": "high/medium/low",
      "targetMembers": ["member1", "member2"],
      "estimatedImpact": "time saved, efficiency gained, etc.",
      "serviceType": "chatbot/workflow/integration/analytics/content/other"
    }
  ],
  "quickWins": [
    {
      "title": "Quick win title",
      "description": "Simple solution that could be implemented quickly",
      "effort": "low/medium",
      "impact": "description of impact"
    }
  ],
  "overallRecommendation": "Summary of top recommendations and approach"
}`;

export function buildSalesPrompt(chatData) {
  const { members, totalMessages, dateRange, samples } = chatData;

  const topContributors = members
    .slice(0, 10)
    .map(m => `- ${m.name}: ${m.messageCount} messages`)
    .join('\n');

  const messageSamples = samples
    .map(s => `[${s.sender}]: ${s.content.substring(0, 200)}${s.content.length > 200 ? '...' : ''}`)
    .join('\n');

  return SALES_PROMPT
    .replace('{{memberCount}}', members.length.toString())
    .replace('{{messageCount}}', totalMessages.toString())
    .replace('{{dateRange}}', dateRange.start && dateRange.end
      ? `${new Date(dateRange.start).toLocaleDateString()} to ${new Date(dateRange.end).toLocaleDateString()}`
      : 'Unknown')
    .replace('{{topContributors}}', topContributors)
    .replace('{{messageSamples}}', messageSamples);
}

export default { SALES_PROMPT, buildSalesPrompt };
