/**
 * AI-powered analyzer for identifying automation and AI service opportunities
 */

import OpenAI from 'openai';

const ANALYSIS_PROMPT = `You are a business consultant specializing in AI and automation services. Analyze the following WhatsApp group chat messages and identify opportunities to sell AI and automation services to these group members.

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

export async function analyzeForOpportunities(chatData, apiKey) {
  if (!apiKey) {
    // Return mock analysis if no API key
    return getMockAnalysis(chatData);
  }

  const openai = new OpenAI({ apiKey });

  const { messages, members, totalMessages, dateRange } = chatData;

  // Prepare message samples
  const samples = getRepresentativeSamples(members, 40);
  const topContributors = members
    .slice(0, 10)
    .map(m => `- ${m.name}: ${m.messageCount} messages`)
    .join('\n');

  const prompt = ANALYSIS_PROMPT
    .replace('{{memberCount}}', members.length.toString())
    .replace('{{messageCount}}', totalMessages.toString())
    .replace('{{dateRange}}', dateRange.start && dateRange.end
      ? `${dateRange.start.toLocaleDateString()} to ${dateRange.end.toLocaleDateString()}`
      : 'Unknown')
    .replace('{{topContributors}}', topContributors)
    .replace('{{messageSamples}}', samples.map(s =>
      `[${s.sender}]: ${s.content.substring(0, 200)}${s.content.length > 200 ? '...' : ''}`
    ).join('\n'));

  try {
    const response = await openai.chat.completions.create({
      model: 'gpt-4o',
      messages: [
        {
          role: 'system',
          content: 'You are a business consultant. Always respond with valid JSON only, no markdown formatting.',
        },
        { role: 'user', content: prompt },
      ],
      temperature: 0.7,
      max_tokens: 4000,
    });

    const content = response.choices[0].message.content;
    // Clean up potential markdown code blocks
    const jsonContent = content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
    return JSON.parse(jsonContent);
  } catch (error) {
    console.error('AI Analysis error:', error);
    // Fall back to mock analysis
    return getMockAnalysis(chatData);
  }
}

function getRepresentativeSamples(members, count) {
  const allMessages = [];

  for (const member of members) {
    allMessages.push(...member.messages.map(m => ({
      sender: member.name,
      content: m.content,
      timestamp: m.timestamp,
    })));
  }

  // Filter out very short messages and media placeholders
  const meaningfulMessages = allMessages.filter(m =>
    m.content.length > 20 &&
    !m.content.includes('<Media omitted>') &&
    !m.content.includes('image omitted') &&
    !m.content.includes('video omitted') &&
    !m.content.includes('audio omitted') &&
    !m.content.includes('sticker omitted')
  );

  // Get evenly distributed samples
  meaningfulMessages.sort((a, b) => a.timestamp - b.timestamp);
  const step = Math.max(1, Math.floor(meaningfulMessages.length / count));
  const samples = [];

  for (let i = 0; i < meaningfulMessages.length && samples.length < count; i += step) {
    samples.push(meaningfulMessages[i]);
  }

  return samples;
}

function getMockAnalysis(chatData) {
  const { members, totalMessages } = chatData;

  return {
    groupProfile: {
      type: 'business',
      industry: 'Unable to determine without AI analysis',
      size: members.length > 50 ? 'large' : members.length > 15 ? 'medium' : 'small',
      activityLevel: totalMessages > 1000 ? 'high' : totalMessages > 200 ? 'medium' : 'low',
      primaryTopics: ['Analysis requires OpenAI API key'],
    },
    opportunities: [
      {
        id: 1,
        title: 'Automated Group Communication',
        category: 'automation',
        description: 'Set up automated responses and notifications for common queries',
        painPoints: ['Manual responses to repetitive questions', 'Delayed responses'],
        evidence: ['Based on message volume patterns'],
        solution: 'WhatsApp Business API integration with chatbot',
        valueProposition: 'Reduce response time and free up admin time',
        priority: 'high',
        targetMembers: members.slice(0, 3).map(m => m.name),
        estimatedImpact: '50% reduction in response time',
        serviceType: 'chatbot',
      },
      {
        id: 2,
        title: 'Content Organization System',
        category: 'automation',
        description: 'Automated system to categorize and archive shared content',
        painPoints: ['Information gets lost in chat history', 'Difficult to find past discussions'],
        evidence: ['High message volume indicates need for organization'],
        solution: 'AI-powered content categorization and search system',
        valueProposition: 'Easy retrieval of important information',
        priority: 'medium',
        targetMembers: members.slice(0, 5).map(m => m.name),
        estimatedImpact: 'Improved information accessibility',
        serviceType: 'integration',
      },
      {
        id: 3,
        title: 'Meeting/Event Coordination',
        category: 'automation',
        description: 'Automated scheduling and reminder system',
        painPoints: ['Manual coordination of group activities'],
        evidence: ['Group communication patterns'],
        solution: 'Calendar integration with automated reminders',
        valueProposition: 'Streamlined event management',
        priority: 'medium',
        targetMembers: members.slice(0, 3).map(m => m.name),
        estimatedImpact: 'Reduced coordination overhead',
        serviceType: 'workflow',
      },
    ],
    quickWins: [
      {
        title: 'Add OpenAI API key for detailed analysis',
        description: 'Enable full AI-powered analysis by adding your OpenAI API key',
        effort: 'low',
        impact: 'Unlock comprehensive opportunity identification',
      },
    ],
    overallRecommendation: 'For a complete analysis with specific opportunities tailored to your group\'s conversations, please add an OpenAI API key. The AI will analyze message content to identify specific automation and AI service opportunities based on actual pain points discussed in the group.',
    note: 'This is a basic analysis. Add an OpenAI API key for detailed, content-aware opportunity identification.',
  };
}

export function generateSalesReport(analysis, memberDirectory) {
  const report = {
    executiveSummary: analysis.overallRecommendation,
    groupProfile: analysis.groupProfile,
    memberDirectory: memberDirectory.map(m => ({
      name: m.name,
      phone: m.phone,
      engagement: m.engagementLevel,
      messageCount: m.messageCount,
      lastActive: m.lastActive,
    })),
    opportunities: analysis.opportunities.map(opp => ({
      ...opp,
      targetedOutreach: opp.targetMembers.map(name => {
        const member = memberDirectory.find(m => m.name === name);
        return {
          name,
          phone: member?.phone,
          engagement: member?.engagementLevel,
        };
      }),
    })),
    quickWins: analysis.quickWins,
    nextSteps: [
      'Review identified opportunities',
      'Prioritize based on group needs and your service offerings',
      'Reach out to high-engagement members first',
      'Prepare customized proposals based on identified pain points',
    ],
  };

  return report;
}
