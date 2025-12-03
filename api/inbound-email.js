import Busboy from 'busboy';
import { Resend } from 'resend';

export const config = {
  api: {
    bodyParser: false,
  },
};

// Parse raw MIME email to extract text and attachments
function parseRawEmail(rawEmail) {
  const result = {
    from: null,
    subject: null,
    textBody: '',
    attachments: []
  };

  // Extract headers
  const headerMatch = rawEmail.match(/^From:\s*(.+)$/mi);
  if (headerMatch) {
    const fromMatch = headerMatch[1].match(/<([^>]+)>/) || [null, headerMatch[1].trim()];
    result.from = fromMatch[1];
  }

  const subjectMatch = rawEmail.match(/^Subject:\s*(.+)$/mi);
  if (subjectMatch) {
    result.subject = subjectMatch[1].trim();
  }

  // Check for multipart content
  const boundaryMatch = rawEmail.match(/boundary="?([^"\r\n]+)"?/i);

  if (boundaryMatch) {
    const boundary = boundaryMatch[1];
    const parts = rawEmail.split(new RegExp(`--${boundary.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`));

    for (const part of parts) {
      if (part.trim() === '' || part.trim() === '--') continue;

      // Check for attachment
      const filenameMatch = part.match(/filename="?([^"\r\n]+)"?/i);
      const contentTypeMatch = part.match(/Content-Type:\s*([^\r\n;]+)/i);
      const transferEncodingMatch = part.match(/Content-Transfer-Encoding:\s*(\S+)/i);

      // Split headers from body in this part
      const partSplit = part.split(/\r?\n\r?\n/);
      const partHeaders = partSplit[0] || '';
      const partBody = partSplit.slice(1).join('\n\n').trim();

      if (filenameMatch && filenameMatch[1].endsWith('.txt')) {
        // This is a .txt attachment
        let content = partBody;
        const encoding = transferEncodingMatch ? transferEncodingMatch[1].toLowerCase() : '';

        if (encoding === 'base64') {
          try {
            content = Buffer.from(partBody.replace(/\s/g, ''), 'base64').toString('utf-8');
          } catch (e) {
            console.error('Base64 decode error:', e);
          }
        } else if (encoding === 'quoted-printable') {
          content = content.replace(/=\r?\n/g, '').replace(/=([0-9A-F]{2})/gi, (_, hex) =>
            String.fromCharCode(parseInt(hex, 16))
          );
        }

        result.attachments.push({
          filename: filenameMatch[1],
          content: content
        });
      } else if (contentTypeMatch && contentTypeMatch[1].includes('text/plain') && !filenameMatch) {
        // Plain text body
        let content = partBody;
        const encoding = transferEncodingMatch ? transferEncodingMatch[1].toLowerCase() : '';

        if (encoding === 'base64') {
          try {
            content = Buffer.from(partBody.replace(/\s/g, ''), 'base64').toString('utf-8');
          } catch (e) {
            console.error('Base64 decode error:', e);
          }
        } else if (encoding === 'quoted-printable') {
          content = content.replace(/=\r?\n/g, '').replace(/=([0-9A-F]{2})/gi, (_, hex) =>
            String.fromCharCode(parseInt(hex, 16))
          );
        }

        result.textBody += content + '\n';
      }
    }
  } else {
    // Not multipart - just extract body after headers
    const bodySplit = rawEmail.split(/\r?\n\r?\n/);
    result.textBody = bodySplit.slice(1).join('\n\n');
  }

  return result;
}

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
  "opportunities": [{ "id": 1, "title": "string", "category": "automation/ai/integration/analytics/other", "description": "string", "painPoints": ["string"], "solution": "string", "valueProposition": "string", "priority": "high/medium/low", "targetMembers": ["name"], "estimatedImpact": "string" }],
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
    return null;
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

function generateEmailReport(chatData, memberDirectory, opportunities) {
  const { totalMessages, dateRange } = chatData;

  let html = `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; max-width: 800px; margin: 0 auto; padding: 20px; }
    h1 { color: #075E54; border-bottom: 2px solid #25D366; padding-bottom: 10px; }
    h2 { color: #128C7E; margin-top: 30px; }
    h3 { color: #075E54; }
    .stat-box { display: inline-block; background: #f0f2f5; padding: 15px 25px; border-radius: 8px; margin: 5px; text-align: center; }
    .stat-box .number { font-size: 24px; font-weight: bold; color: #075E54; }
    .stat-box .label { font-size: 12px; color: #667781; text-transform: uppercase; }
    .opportunity { background: #f8f9fa; border-left: 4px solid #25D366; padding: 15px; margin: 15px 0; border-radius: 0 8px 8px 0; }
    .opportunity.high { border-left-color: #FF3B30; }
    .opportunity.medium { border-left-color: #FFB800; }
    .priority { display: inline-block; padding: 2px 8px; border-radius: 12px; font-size: 11px; font-weight: bold; text-transform: uppercase; }
    .priority.high { background: #fee2e2; color: #991b1b; }
    .priority.medium { background: #fef3c7; color: #92400e; }
    .priority.low { background: #d1fae5; color: #047857; }
    .member-table { width: 100%; border-collapse: collapse; margin: 15px 0; }
    .member-table th, .member-table td { padding: 10px; text-align: left; border-bottom: 1px solid #e9edef; }
    .member-table th { background: #f0f2f5; font-weight: 600; }
    .engagement { padding: 2px 8px; border-radius: 12px; font-size: 11px; }
    .engagement.very-high { background: #dcfce7; color: #166534; }
    .engagement.high { background: #d1fae5; color: #047857; }
    .engagement.medium { background: #fef3c7; color: #92400e; }
    .engagement.low { background: #fee2e2; color: #991b1b; }
    .quick-win { background: #fef3c7; padding: 12px; border-radius: 8px; margin: 10px 0; }
    .footer { margin-top: 40px; padding-top: 20px; border-top: 1px solid #e9edef; color: #667781; font-size: 13px; }
  </style>
</head>
<body>
  <h1>WhatsApp Chat Analysis Report</h1>

  <div style="margin: 20px 0;">
    <div class="stat-box">
      <div class="number">${memberDirectory.length}</div>
      <div class="label">Members</div>
    </div>
    <div class="stat-box">
      <div class="number">${totalMessages.toLocaleString()}</div>
      <div class="label">Messages</div>
    </div>
    <div class="stat-box">
      <div class="number">${opportunities?.opportunities?.length || 0}</div>
      <div class="label">Opportunities</div>
    </div>
  </div>

  ${dateRange.start && dateRange.end ? `
  <p><strong>Date Range:</strong> ${new Date(dateRange.start).toLocaleDateString()} - ${new Date(dateRange.end).toLocaleDateString()}</p>
  ` : ''}
`;

  // Group Profile
  if (opportunities?.groupProfile) {
    const profile = opportunities.groupProfile;
    html += `
  <h2>Group Profile</h2>
  <ul>
    <li><strong>Type:</strong> ${profile.type || 'Unknown'}</li>
    <li><strong>Industry:</strong> ${profile.industry || 'Unknown'}</li>
    <li><strong>Size:</strong> ${profile.size || 'Unknown'}</li>
    <li><strong>Activity Level:</strong> ${profile.activityLevel || 'Unknown'}</li>
    ${profile.primaryTopics?.length ? `<li><strong>Primary Topics:</strong> ${profile.primaryTopics.join(', ')}</li>` : ''}
  </ul>
`;
  }

  // Recommendation
  if (opportunities?.overallRecommendation) {
    html += `
  <h2>Overall Recommendation</h2>
  <p style="background: linear-gradient(135deg, #075E54, #128C7E); color: white; padding: 20px; border-radius: 8px;">
    ${opportunities.overallRecommendation}
  </p>
`;
  }

  // Quick Wins
  if (opportunities?.quickWins?.length) {
    html += `
  <h2>Quick Wins</h2>
`;
    opportunities.quickWins.forEach(win => {
      html += `
  <div class="quick-win">
    <strong>${win.title}</strong><br>
    ${win.description}<br>
    <small>Effort: ${win.effort} | Impact: ${win.impact}</small>
  </div>
`;
    });
  }

  // Opportunities
  if (opportunities?.opportunities?.length) {
    html += `
  <h2>Identified Opportunities</h2>
`;
    opportunities.opportunities.forEach((opp, i) => {
      html += `
  <div class="opportunity ${opp.priority}">
    <h3>${i + 1}. ${opp.title} <span class="priority ${opp.priority}">${opp.priority}</span></h3>
    <p>${opp.description}</p>
    ${opp.painPoints?.length ? `<p><strong>Pain Points:</strong> ${opp.painPoints.join(', ')}</p>` : ''}
    <p><strong>Solution:</strong> ${opp.solution}</p>
    <p><strong>Value:</strong> ${opp.valueProposition}</p>
    ${opp.estimatedImpact ? `<p><strong>Impact:</strong> ${opp.estimatedImpact}</p>` : ''}
    ${opp.targetMembers?.length ? `<p><strong>Target Members:</strong> ${opp.targetMembers.join(', ')}</p>` : ''}
  </div>
`;
    });
  }

  // Member Directory
  html += `
  <h2>Member Directory (Top 20)</h2>
  <table class="member-table">
    <tr>
      <th>Name</th>
      <th>Phone</th>
      <th>Messages</th>
      <th>Engagement</th>
    </tr>
`;

  memberDirectory.slice(0, 20).forEach(member => {
    const engagementClass = member.engagementLevel.toLowerCase().replace(' ', '-');
    html += `
    <tr>
      <td>${member.name}</td>
      <td>${member.phone || '-'}</td>
      <td>${member.messageCount}</td>
      <td><span class="engagement ${engagementClass}">${member.engagementLevel}</span></td>
    </tr>
`;
  });

  html += `
  </table>

  <div class="footer">
    <p>This report was automatically generated by WhatsApp Chat Analyzer.</p>
    <p>For interactive analysis, visit: <a href="https://whatsapp-analyzer-7ka7ecfox-elie-cohortlearnis-projects.vercel.app">WhatsApp Chat Analyzer</a></p>
  </div>
</body>
</html>
`;

  return html;
}

function generateCSV(memberDirectory) {
  const headers = ['Name', 'Phone', 'Messages', 'Engagement', 'Last Active'];
  const rows = memberDirectory.map(m => [
    `"${m.name}"`,
    m.phone || '',
    m.messageCount,
    m.engagementLevel,
    m.lastActive ? new Date(m.lastActive).toLocaleDateString() : ''
  ]);

  return [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const resendKey = process.env.RESEND_API_KEY;
  const openaiKey = process.env.OPENAI_API_KEY;
  const fromEmail = process.env.FROM_EMAIL || 'WhatsApp Analyzer <onboarding@resend.dev>';

  if (!resendKey) {
    console.error('RESEND_API_KEY not configured');
    return res.status(500).json({ error: 'Email service not configured' });
  }

  const resend = new Resend(resendKey);

  try {
    const fields = {};
    const attachments = [];

    await new Promise((resolve, reject) => {
      const busboy = Busboy({ headers: req.headers });

      busboy.on('field', (name, val) => {
        fields[name] = val;
      });

      busboy.on('file', (name, file, info) => {
        const chunks = [];
        file.on('data', (chunk) => chunks.push(chunk));
        file.on('end', () => {
          attachments.push({
            filename: info.filename,
            content: Buffer.concat(chunks),
          });
        });
      });

      busboy.on('finish', resolve);
      busboy.on('error', reject);

      req.pipe(busboy);
    });

    let senderEmail = fields.from || fields.sender;
    let subject = fields.subject || 'WhatsApp Chat Analysis';
    let chatText = null;

    // First check for directly uploaded attachments (from form-data)
    for (const attachment of attachments) {
      if (attachment.filename?.endsWith('.txt')) {
        chatText = attachment.content.toString('utf-8');
        break;
      }
    }

    // If no direct attachment, parse the raw email from Cloudflare Worker
    if (!chatText && fields.text) {
      const parsedEmail = parseRawEmail(fields.text);

      // Use parsed email info if available
      if (parsedEmail.from && !senderEmail) {
        senderEmail = parsedEmail.from;
      }
      if (parsedEmail.subject && subject === 'WhatsApp Chat Analysis') {
        subject = parsedEmail.subject;
      }

      // Check for .txt attachments in parsed email
      for (const attachment of parsedEmail.attachments) {
        if (attachment.filename?.endsWith('.txt')) {
          chatText = attachment.content;
          console.log('Found attachment:', attachment.filename, 'length:', chatText.length);
          break;
        }
      }

      // If still no chat, check if body looks like WhatsApp export
      if (!chatText && parsedEmail.textBody) {
        const bodyLines = parsedEmail.textBody.split('\n');
        const hasWhatsAppFormat = bodyLines.some(line =>
          MESSAGE_PATTERNS.some(pattern => pattern.test(line))
        );
        if (hasWhatsAppFormat) {
          chatText = parsedEmail.textBody;
          console.log('Found WhatsApp format in email body');
        }
      }

      // Last resort: check raw text field directly
      if (!chatText) {
        const bodyLines = fields.text.split('\n');
        const hasWhatsAppFormat = bodyLines.some(line =>
          MESSAGE_PATTERNS.some(pattern => pattern.test(line))
        );
        if (hasWhatsAppFormat) {
          chatText = fields.text;
          console.log('Found WhatsApp format in raw text');
        }
      }
    }

    console.log('Sender:', senderEmail, 'Subject:', subject, 'Chat found:', !!chatText);

    if (!chatText) {
      // Send error response email
      if (senderEmail) {
        await resend.emails.send({
          from: fromEmail,
          to: senderEmail,
          subject: 'Re: ' + subject + ' - Error',
          html: `
            <h2>Unable to Process WhatsApp Chat</h2>
            <p>We couldn't find a WhatsApp chat export in your email.</p>
            <h3>How to export your WhatsApp chat:</h3>
            <ol>
              <li>Open the WhatsApp group or chat</li>
              <li>Tap the group/contact name at the top</li>
              <li>Scroll down and tap "Export chat"</li>
              <li>Choose "Without Media"</li>
              <li>Email the resulting .txt file to this address</li>
            </ol>
            <p>Or you can paste the chat content directly in the email body.</p>
          `,
        });
      }
      return res.status(400).json({ error: 'No WhatsApp chat found' });
    }

    // Parse and analyze
    console.log('Processing inbound email from:', senderEmail);
    const chatData = parseWhatsAppChat(chatText);

    if (chatData.members.length === 0) {
      if (senderEmail) {
        await resend.emails.send({
          from: fromEmail,
          to: senderEmail,
          subject: 'Re: ' + subject + ' - Error',
          html: `
            <h2>Could Not Parse Chat</h2>
            <p>The file you sent doesn't appear to be a valid WhatsApp chat export.</p>
            <p>Please make sure you're exporting the chat directly from WhatsApp.</p>
          `,
        });
      }
      return res.status(400).json({ error: 'Invalid chat format' });
    }

    const memberDirectory = extractMemberDirectory(chatData.members);
    const opportunities = openaiKey ? await analyzeWithAI(chatData, openaiKey) : null;

    // Generate reports
    const htmlReport = generateEmailReport(chatData, memberDirectory, opportunities);
    const csvReport = generateCSV(memberDirectory);

    // Send analysis email
    if (senderEmail) {
      await resend.emails.send({
        from: fromEmail,
        to: senderEmail,
        subject: `Re: ${subject} - Analysis Complete (${memberDirectory.length} members, ${chatData.totalMessages} messages)`,
        html: htmlReport,
        attachments: [
          {
            filename: 'member-directory.csv',
            content: Buffer.from(csvReport).toString('base64'),
          },
          {
            filename: 'full-analysis.json',
            content: Buffer.from(JSON.stringify({ memberDirectory, opportunities }, null, 2)).toString('base64'),
          },
        ],
      });
      console.log('Analysis sent to:', senderEmail);
    }

    res.status(200).json({
      success: true,
      message: 'Analysis complete and sent',
      stats: {
        members: memberDirectory.length,
        messages: chatData.totalMessages,
        opportunities: opportunities?.opportunities?.length || 0,
      }
    });
  } catch (error) {
    console.error('Inbound email error:', error);
    res.status(500).json({ error: error.message });
  }
}
