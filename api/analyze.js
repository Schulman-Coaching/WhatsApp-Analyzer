import { IncomingForm } from 'formidable';
import { readFileSync } from 'fs';

// Disable body parsing, we'll handle it with formidable
export const config = {
  api: {
    bodyParser: false,
  },
};

// WhatsApp message patterns
const MESSAGE_PATTERNS = [
  /^\[(\d{1,2}\/\d{1,2}\/\d{2,4}),?\s*(\d{1,2}:\d{2}(?::\d{2})?(?:\s*[APap][Mm])?)\]\s*([^:]+):\s*(.*)$/,
  /^(\d{1,2}\/\d{1,2}\/\d{2,4}),?\s*(\d{1,2}:\d{2}(?::\d{2})?(?:\s*[APap][Mm])?)\s*-\s*([^:]+):\s*(.*)$/,
  /^(\d{1,2}\/\d{1,2}\/\d{2,4}),?\s*(\d{1,2}:\d{2}(?:\s*[APap][Mm])?)\s*-\s*([^:]+):\s*(.*)$/,
];

const SYSTEM_MESSAGE_INDICATORS = [
  'Messages and calls are end-to-end encrypted',
  'created group', 'added you', 'removed you', 'left the group',
  'changed the subject', 'changed this group', 'changed the group',
  'deleted this message', 'This message was deleted', 'joined using this group',
  'security code changed', 'changed their phone number', 'You joined using',
  'added', 'removed', 'now an admin', 'no longer an admin',
];

function parseWhatsAppChat(chatText) {
  const lines = chatText.split('\n');
  const messages = [];
  const members = new Map();
  let currentMessage = null;

  for (const line of lines) {
    let matched = false;

    for (const pattern of MESSAGE_PATTERNS) {
      const match = line.match(pattern);
      if (match) {
        if (currentMessage) messages.push(currentMessage);

        const [, date, time, sender, content] = match;
        const senderName = sender.trim();

        const isSystemMessage = SYSTEM_MESSAGE_INDICATORS.some(indicator =>
          senderName.toLowerCase().includes(indicator.toLowerCase()) ||
          content.toLowerCase().includes(indicator.toLowerCase())
        );

        if (!isSystemMessage && senderName) {
          const timestamp = parseDate(date, time);
          currentMessage = { date, time, sender: senderName, content: content.trim(), timestamp };

          if (!members.has(senderName)) {
            members.set(senderName, {
              name: senderName, messageCount: 0,
              firstMessage: timestamp, lastMessage: timestamp, messages: [],
            });
          }

          const member = members.get(senderName);
          member.messageCount++;
          member.lastMessage = timestamp;
          member.messages.push({ content: content.trim(), timestamp });
        }
        matched = true;
        break;
      }
    }

    if (!matched && currentMessage && line.trim()) {
      currentMessage.content += '\n' + line.trim();
      const member = members.get(currentMessage.sender);
      if (member?.messages.length > 0) {
        member.messages[member.messages.length - 1].content += '\n' + line.trim();
      }
    }
  }

  if (currentMessage) messages.push(currentMessage);

  return {
    messages,
    members: Array.from(members.values()),
    totalMessages: messages.length,
    dateRange: getDateRange(messages),
  };
}

function parseDate(dateStr, timeStr) {
  try {
    const dateParts = dateStr.split('/');
    let day, month, year;

    if (dateParts[0].length === 4) {
      [year, month, day] = dateParts;
    } else if (parseInt(dateParts[0]) > 12) {
      [day, month, year] = dateParts;
    } else {
      [month, day, year] = dateParts;
    }

    if (year.length === 2) year = parseInt(year) > 50 ? '19' + year : '20' + year;

    let hours = 0, minutes = 0;
    const timeParts = timeStr.replace(/[APap][Mm]/, '').trim().split(':');
    hours = parseInt(timeParts[0]);
    minutes = parseInt(timeParts[1]);

    if (timeStr.toLowerCase().includes('pm') && hours !== 12) hours += 12;
    else if (timeStr.toLowerCase().includes('am') && hours === 12) hours = 0;

    return new Date(parseInt(year), parseInt(month) - 1, parseInt(day), hours, minutes);
  } catch (e) {
    return new Date();
  }
}

function getDateRange(messages) {
  if (messages.length === 0) return { start: null, end: null };
  const timestamps = messages.map(m => m.timestamp).filter(t => t instanceof Date && !isNaN(t));
  if (timestamps.length === 0) return { start: null, end: null };
  return { start: new Date(Math.min(...timestamps)), end: new Date(Math.max(...timestamps)) };
}

function extractMemberDirectory(members) {
  return members.map(member => {
    const phoneMatch = member.name.match(/\+?\d{10,}/);
    const phone = phoneMatch ? phoneMatch[0] : null;
    const displayName = phone && member.name === phone ? `Member ${phone.slice(-4)}` : member.name;

    return {
      name: displayName, phone, messageCount: member.messageCount,
      firstSeen: member.firstMessage, lastActive: member.lastMessage,
      engagementLevel: getEngagementLevel(member.messageCount),
      recentMessages: member.messages.slice(-5).map(m => m.content),
    };
  }).sort((a, b) => b.messageCount - a.messageCount);
}

function getEngagementLevel(count) {
  if (count >= 100) return 'Very High';
  if (count >= 50) return 'High';
  if (count >= 20) return 'Medium';
  if (count >= 5) return 'Low';
  return 'Minimal';
}

async function analyzeWithAI(chatData, apiKey) {
  const { members, totalMessages, dateRange } = chatData;

  const samples = getRepresentativeSamples(members, 40);
  const topContributors = members.slice(0, 10).map(m => `- ${m.name}: ${m.messageCount} messages`).join('\n');

  const prompt = `You are a business consultant specializing in AI and automation services. Analyze the following WhatsApp group chat messages and identify opportunities to sell AI and automation services.

For each opportunity, provide the type of service, pain points identified, evidence from chat, value proposition, priority (High/Medium/Low), and target members.

Focus on: repetitive tasks, data management needs, customer service bottlenecks, scheduling challenges, content creation needs, sales/marketing automation, document processing, workflow inefficiencies, integration needs, reporting gaps.

Group Info: ${members.length} members, ${totalMessages} messages, Date range: ${dateRange.start && dateRange.end ? `${dateRange.start.toLocaleDateString()} to ${dateRange.end.toLocaleDateString()}` : 'Unknown'}

Top Contributors:
${topContributors}

Sample Messages:
${samples.map(s => `[${s.sender}]: ${s.content.substring(0, 200)}${s.content.length > 200 ? '...' : ''}`).join('\n')}

Respond with valid JSON only:
{
  "groupProfile": { "type": "business/community/family/other", "industry": "string or null", "size": "small/medium/large", "activityLevel": "low/medium/high", "primaryTopics": ["topic1"] },
  "opportunities": [{ "id": 1, "title": "string", "category": "automation/ai/integration/analytics/other", "description": "string", "painPoints": ["string"], "evidence": ["string"], "solution": "string", "valueProposition": "string", "priority": "high/medium/low", "targetMembers": ["name"], "estimatedImpact": "string", "serviceType": "chatbot/workflow/integration/analytics/content/other" }],
  "quickWins": [{ "title": "string", "description": "string", "effort": "low/medium", "impact": "string" }],
  "overallRecommendation": "string"
}`;

  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'gpt-4o',
        messages: [
          { role: 'system', content: 'You are a business consultant. Always respond with valid JSON only, no markdown.' },
          { role: 'user', content: prompt },
        ],
        temperature: 0.7,
        max_tokens: 4000,
      }),
    });

    const data = await response.json();
    const content = data.choices[0].message.content;
    return JSON.parse(content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim());
  } catch (error) {
    console.error('AI Analysis error:', error);
    return getMockAnalysis(chatData);
  }
}

function getRepresentativeSamples(members, count) {
  const allMessages = [];
  for (const member of members) {
    allMessages.push(...member.messages.map(m => ({ sender: member.name, content: m.content, timestamp: m.timestamp })));
  }

  const meaningful = allMessages.filter(m =>
    m.content.length > 20 && !m.content.includes('<Media omitted>') &&
    !m.content.includes('image omitted') && !m.content.includes('video omitted')
  );

  meaningful.sort((a, b) => a.timestamp - b.timestamp);
  const step = Math.max(1, Math.floor(meaningful.length / count));
  const samples = [];
  for (let i = 0; i < meaningful.length && samples.length < count; i += step) {
    samples.push(meaningful[i]);
  }
  return samples;
}

function getMockAnalysis(chatData) {
  const { members, totalMessages } = chatData;
  return {
    groupProfile: {
      type: 'business', industry: 'Unable to determine without AI analysis',
      size: members.length > 50 ? 'large' : members.length > 15 ? 'medium' : 'small',
      activityLevel: totalMessages > 1000 ? 'high' : totalMessages > 200 ? 'medium' : 'low',
      primaryTopics: ['Analysis requires OpenAI API key'],
    },
    opportunities: [
      { id: 1, title: 'Automated Group Communication', category: 'automation', description: 'Set up automated responses for common queries', painPoints: ['Manual responses', 'Delayed responses'], evidence: ['Based on message volume'], solution: 'WhatsApp Business API with chatbot', valueProposition: 'Reduce response time', priority: 'high', targetMembers: members.slice(0, 3).map(m => m.name), estimatedImpact: '50% faster responses', serviceType: 'chatbot' },
      { id: 2, title: 'Content Organization System', category: 'automation', description: 'Automated categorization and archive', painPoints: ['Information gets lost'], evidence: ['High message volume'], solution: 'AI-powered categorization', valueProposition: 'Easy info retrieval', priority: 'medium', targetMembers: members.slice(0, 5).map(m => m.name), estimatedImpact: 'Better accessibility', serviceType: 'integration' },
    ],
    quickWins: [{ title: 'Add OpenAI API key', description: 'Enable full AI-powered analysis', effort: 'low', impact: 'Comprehensive opportunity identification' }],
    overallRecommendation: 'Add an OpenAI API key in the Vercel dashboard for detailed, content-aware analysis.',
    note: 'Basic analysis. Add OPENAI_API_KEY environment variable for full analysis.',
  };
}

function generateReport(analysis, memberDirectory) {
  return {
    executiveSummary: analysis.overallRecommendation,
    groupProfile: analysis.groupProfile,
    memberDirectory: memberDirectory.map(m => ({
      name: m.name, phone: m.phone, engagement: m.engagementLevel,
      messageCount: m.messageCount, lastActive: m.lastActive,
    })),
    opportunities: analysis.opportunities,
    quickWins: analysis.quickWins,
    nextSteps: ['Review opportunities', 'Prioritize based on needs', 'Reach out to high-engagement members', 'Prepare customized proposals'],
  };
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const form = new IncomingForm({ maxFileSize: 50 * 1024 * 1024 });

    const [fields, files] = await new Promise((resolve, reject) => {
      form.parse(req, (err, fields, files) => {
        if (err) reject(err);
        else resolve([fields, files]);
      });
    });

    const file = files.chatFile?.[0] || files.chatFile;
    if (!file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const chatText = readFileSync(file.filepath, 'utf-8');
    const apiKey = fields.apiKey?.[0] || fields.apiKey || process.env.OPENAI_API_KEY;

    console.log('Parsing WhatsApp chat...');
    const chatData = parseWhatsAppChat(chatText);

    if (chatData.members.length === 0) {
      return res.status(400).json({ error: 'Could not parse any messages. Please ensure this is a valid WhatsApp chat export.' });
    }

    console.log('Extracting member directory...');
    const memberDirectory = extractMemberDirectory(chatData.members);

    console.log('Analyzing for opportunities...');
    const opportunities = apiKey ? await analyzeWithAI(chatData, apiKey) : getMockAnalysis(chatData);

    const report = generateReport(opportunities, memberDirectory);

    res.json({
      success: true,
      summary: {
        totalMembers: memberDirectory.length,
        totalMessages: chatData.totalMessages,
        dateRange: chatData.dateRange,
        opportunitiesFound: opportunities.opportunities?.length || 0,
      },
      memberDirectory,
      opportunities,
      report,
    });
  } catch (error) {
    console.error('Analysis error:', error);
    res.status(500).json({ error: error.message });
  }
}
