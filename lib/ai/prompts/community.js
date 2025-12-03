/**
 * Community Health Analysis Prompt
 * Analyzes community engagement, health, and dynamics
 */

export const COMMUNITY_PROMPT = `You are a community management expert. Analyze the following WhatsApp group chat to assess the community's health, engagement patterns, and provide recommendations for improvement.

Focus on:
1. **Engagement Distribution**
   - Are there a few dominant voices or is participation spread?
   - Who are the community champions?
   - Are there inactive members who could be re-engaged?

2. **Conversation Quality**
   - Is discussion substantive or mostly social?
   - Are questions being answered?
   - Is there knowledge sharing?

3. **Community Dynamics**
   - Is the tone positive, negative, or neutral?
   - Are there any conflicts or tensions?
   - Is there a sense of belonging?

4. **Content Themes**
   - What topics drive the most engagement?
   - Are there recurring themes or patterns?
   - What content is missing?

5. **Moderation Needs**
   - Are there any concerning patterns?
   - Is spam or off-topic content an issue?
   - Are community guidelines being followed?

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
  "healthScore": {
    "overall": 0-100,
    "engagement": 0-100,
    "sentiment": 0-100,
    "diversity": 0-100,
    "activity": 0-100
  },
  "memberSegments": {
    "champions": ["members who drive engagement"],
    "active": ["regularly participating members"],
    "lurkers": ["members who rarely participate"],
    "at_risk": ["members who may leave"]
  },
  "engagementPatterns": {
    "peakTimes": ["when is the group most active"],
    "topicsThatDrive": ["topics that generate most discussion"],
    "responseRate": "how often questions get answered"
  },
  "sentimentAnalysis": {
    "overall": "positive/neutral/negative",
    "trends": "improving/stable/declining",
    "concerns": ["any negative patterns noted"]
  },
  "recommendations": [
    {
      "priority": "high/medium/low",
      "area": "engagement/content/moderation/growth",
      "action": "specific recommendation",
      "expectedImpact": "what this will improve"
    }
  ],
  "contentIdeas": [
    {
      "type": "poll/discussion/event/resource",
      "topic": "suggested topic",
      "rationale": "why this would work"
    }
  ],
  "warnings": ["any red flags to address"],
  "summary": "Overall community health summary"
}`;

export function buildCommunityPrompt(chatData) {
  const { members, totalMessages, dateRange, samples } = chatData;

  const topContributors = members
    .slice(0, 10)
    .map(m => `- ${m.name}: ${m.messageCount} messages`)
    .join('\n');

  const messageSamples = samples
    .map(s => `[${s.sender}]: ${s.content.substring(0, 200)}${s.content.length > 200 ? '...' : ''}`)
    .join('\n');

  return COMMUNITY_PROMPT
    .replace('{{memberCount}}', members.length.toString())
    .replace('{{messageCount}}', totalMessages.toString())
    .replace('{{dateRange}}', dateRange.start && dateRange.end
      ? `${new Date(dateRange.start).toLocaleDateString()} to ${new Date(dateRange.end).toLocaleDateString()}`
      : 'Unknown')
    .replace('{{topContributors}}', topContributors)
    .replace('{{messageSamples}}', messageSamples);
}

export default { COMMUNITY_PROMPT, buildCommunityPrompt };
