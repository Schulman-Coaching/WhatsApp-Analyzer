/**
 * Support Triage Analysis Prompt
 * Analyzes support conversations for issue tracking and FAQ generation
 */

export const SUPPORT_PROMPT = `You are a customer support analyst. Analyze the following WhatsApp conversation to identify support issues, common questions, and generate FAQ content.

Focus on:
1. **Issue Identification**
   - What problems are being reported?
   - Which issues are most common?
   - Which issues are unresolved?

2. **Question Patterns**
   - What questions are asked repeatedly?
   - What information do users commonly need?
   - What causes confusion?

3. **Resolution Analysis**
   - How quickly are issues resolved?
   - What solutions work best?
   - Are there gaps in support?

4. **User Sentiment**
   - Are users satisfied with support?
   - What frustrations are expressed?
   - What positive feedback is given?

5. **Knowledge Base Opportunities**
   - What articles could prevent common questions?
   - What tutorials would help users?
   - What documentation is missing?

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
  "issues": [
    {
      "id": 1,
      "title": "Issue title",
      "description": "What the issue is about",
      "category": "technical/billing/feature/onboarding/other",
      "frequency": "how often this comes up",
      "severity": "critical/high/medium/low",
      "status": "resolved/unresolved/recurring",
      "affectedUsers": ["member names"],
      "resolution": "how it was resolved if applicable",
      "preventionSuggestion": "how to prevent this"
    }
  ],
  "faqCandidates": [
    {
      "question": "The common question",
      "answer": "Best answer based on chat history",
      "frequency": "how often asked",
      "category": "category of question"
    }
  ],
  "unresolvedQuestions": [
    {
      "question": "Question that wasn't answered",
      "askedBy": "member name",
      "context": "surrounding context",
      "suggestedAnswer": "recommended response"
    }
  ],
  "supportMetrics": {
    "totalIssues": 0,
    "resolvedIssues": 0,
    "averageResolutionTime": "estimated time",
    "satisfactionIndicators": "positive/negative signals",
    "topCategories": ["most common issue categories"]
  },
  "agentPerformance": {
    "topResponders": ["who answers most"],
    "responseQuality": "assessment of response quality",
    "gaps": ["areas needing improvement"]
  },
  "recommendations": [
    {
      "type": "documentation/automation/training/process",
      "suggestion": "specific recommendation",
      "impact": "expected improvement",
      "effort": "low/medium/high"
    }
  ],
  "automationOpportunities": [
    {
      "trigger": "what triggers this",
      "response": "automated response suggestion",
      "savings": "time/effort saved"
    }
  ],
  "summary": "Overall support analysis summary"
}`;

export function buildSupportPrompt(chatData) {
  const { members, totalMessages, dateRange, samples } = chatData;

  const topContributors = members
    .slice(0, 10)
    .map(m => `- ${m.name}: ${m.messageCount} messages`)
    .join('\n');

  const messageSamples = samples
    .map(s => `[${s.sender}]: ${s.content.substring(0, 200)}${s.content.length > 200 ? '...' : ''}`)
    .join('\n');

  return SUPPORT_PROMPT
    .replace('{{memberCount}}', members.length.toString())
    .replace('{{messageCount}}', totalMessages.toString())
    .replace('{{dateRange}}', dateRange.start && dateRange.end
      ? `${new Date(dateRange.start).toLocaleDateString()} to ${new Date(dateRange.end).toLocaleDateString()}`
      : 'Unknown')
    .replace('{{topContributors}}', topContributors)
    .replace('{{messageSamples}}', messageSamples);
}

export default { SUPPORT_PROMPT, buildSupportPrompt };
