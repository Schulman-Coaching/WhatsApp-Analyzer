/**
 * WhatsApp Chat Parser
 * Parses exported WhatsApp chat text files and extracts member information
 */

// Common WhatsApp export formats:
// iOS: [DD/MM/YYYY, HH:MM:SS] Sender: Message
// Android: DD/MM/YYYY, HH:MM - Sender: Message
// Alternative: MM/DD/YY, HH:MM AM/PM - Sender: Message

const MESSAGE_PATTERNS = [
  // iOS format: [DD/MM/YYYY, HH:MM:SS] Sender: Message
  /^\[(\d{1,2}\/\d{1,2}\/\d{2,4}),?\s*(\d{1,2}:\d{2}(?::\d{2})?(?:\s*[APap][Mm])?)\]\s*([^:]+):\s*(.*)$/,
  // Android format: DD/MM/YYYY, HH:MM - Sender: Message
  /^(\d{1,2}\/\d{1,2}\/\d{2,4}),?\s*(\d{1,2}:\d{2}(?::\d{2})?(?:\s*[APap][Mm])?)\s*-\s*([^:]+):\s*(.*)$/,
  // Alternative format with dash
  /^(\d{1,2}\/\d{1,2}\/\d{2,4}),?\s*(\d{1,2}:\d{2}(?:\s*[APap][Mm])?)\s*-\s*([^:]+):\s*(.*)$/,
];

// System messages to filter out
const SYSTEM_MESSAGE_INDICATORS = [
  'Messages and calls are end-to-end encrypted',
  'created group',
  'added you',
  'removed you',
  'left the group',
  'changed the subject',
  'changed this group',
  'changed the group',
  'deleted this message',
  'This message was deleted',
  'joined using this group',
  'security code changed',
  'changed their phone number',
  'You joined using',
  'added',
  'removed',
  'now an admin',
  'no longer an admin',
];

export function parseWhatsAppChat(chatText) {
  const lines = chatText.split('\n');
  const messages = [];
  const members = new Map();

  let currentMessage = null;

  for (const line of lines) {
    let matched = false;

    for (const pattern of MESSAGE_PATTERNS) {
      const match = line.match(pattern);
      if (match) {
        // Save previous message if exists
        if (currentMessage) {
          messages.push(currentMessage);
        }

        const [, date, time, sender, content] = match;
        const senderName = sender.trim();

        // Check if it's a system message
        const isSystemMessage = SYSTEM_MESSAGE_INDICATORS.some(indicator =>
          senderName.toLowerCase().includes(indicator.toLowerCase()) ||
          content.toLowerCase().includes(indicator.toLowerCase())
        );

        if (!isSystemMessage && senderName) {
          currentMessage = {
            date,
            time,
            sender: senderName,
            content: content.trim(),
            timestamp: parseDate(date, time),
          };

          // Track member
          if (!members.has(senderName)) {
            members.set(senderName, {
              name: senderName,
              messageCount: 0,
              firstMessage: currentMessage.timestamp,
              lastMessage: currentMessage.timestamp,
              messages: [],
            });
          }

          const member = members.get(senderName);
          member.messageCount++;
          member.lastMessage = currentMessage.timestamp;
          member.messages.push({
            content: content.trim(),
            timestamp: currentMessage.timestamp,
          });
        }

        matched = true;
        break;
      }
    }

    // If no pattern matched and we have a current message, this is a continuation
    if (!matched && currentMessage && line.trim()) {
      currentMessage.content += '\n' + line.trim();
      const member = members.get(currentMessage.sender);
      if (member && member.messages.length > 0) {
        member.messages[member.messages.length - 1].content += '\n' + line.trim();
      }
    }
  }

  // Don't forget the last message
  if (currentMessage) {
    messages.push(currentMessage);
  }

  return {
    messages,
    members: Array.from(members.values()),
    totalMessages: messages.length,
    dateRange: getDateRange(messages),
  };
}

function parseDate(dateStr, timeStr) {
  try {
    // Try to parse various date formats
    const dateParts = dateStr.split('/');
    let day, month, year;

    if (dateParts[0].length === 4) {
      // YYYY/MM/DD format
      [year, month, day] = dateParts;
    } else if (parseInt(dateParts[0]) > 12) {
      // DD/MM/YYYY format
      [day, month, year] = dateParts;
    } else {
      // MM/DD/YYYY format (US)
      [month, day, year] = dateParts;
    }

    // Handle 2-digit years
    if (year.length === 2) {
      year = parseInt(year) > 50 ? '19' + year : '20' + year;
    }

    // Parse time
    let hours = 0, minutes = 0;
    const timeParts = timeStr.replace(/[APap][Mm]/, '').trim().split(':');
    hours = parseInt(timeParts[0]);
    minutes = parseInt(timeParts[1]);

    // Handle AM/PM
    if (timeStr.toLowerCase().includes('pm') && hours !== 12) {
      hours += 12;
    } else if (timeStr.toLowerCase().includes('am') && hours === 12) {
      hours = 0;
    }

    return new Date(parseInt(year), parseInt(month) - 1, parseInt(day), hours, minutes);
  } catch (e) {
    return new Date();
  }
}

function getDateRange(messages) {
  if (messages.length === 0) {
    return { start: null, end: null };
  }

  const timestamps = messages
    .map(m => m.timestamp)
    .filter(t => t instanceof Date && !isNaN(t));

  if (timestamps.length === 0) {
    return { start: null, end: null };
  }

  return {
    start: new Date(Math.min(...timestamps)),
    end: new Date(Math.max(...timestamps)),
  };
}

export function extractMemberDirectory(members) {
  return members.map(member => {
    // Try to extract phone number from name if present
    const phoneMatch = member.name.match(/\+?\d{10,}/);
    const phone = phoneMatch ? phoneMatch[0] : null;

    // Clean name (remove phone if it was the entire name)
    const displayName = phone && member.name === phone
      ? `Member ${phone.slice(-4)}`
      : member.name;

    return {
      name: displayName,
      phone,
      messageCount: member.messageCount,
      firstSeen: member.firstMessage,
      lastActive: member.lastMessage,
      engagementLevel: getEngagementLevel(member.messageCount),
      recentMessages: member.messages.slice(-5).map(m => m.content),
    };
  }).sort((a, b) => b.messageCount - a.messageCount);
}

function getEngagementLevel(messageCount) {
  if (messageCount >= 100) return 'Very High';
  if (messageCount >= 50) return 'High';
  if (messageCount >= 20) return 'Medium';
  if (messageCount >= 5) return 'Low';
  return 'Minimal';
}

export function getMessageSamples(members, sampleSize = 50) {
  // Get a representative sample of messages for AI analysis
  const allMessages = [];

  for (const member of members) {
    allMessages.push(...member.messages.map(m => ({
      sender: member.name,
      content: m.content,
      timestamp: m.timestamp,
    })));
  }

  // Sort by timestamp and sample
  allMessages.sort((a, b) => a.timestamp - b.timestamp);

  // Get evenly distributed samples
  const step = Math.max(1, Math.floor(allMessages.length / sampleSize));
  const samples = [];

  for (let i = 0; i < allMessages.length && samples.length < sampleSize; i += step) {
    samples.push(allMessages[i]);
  }

  return samples;
}
