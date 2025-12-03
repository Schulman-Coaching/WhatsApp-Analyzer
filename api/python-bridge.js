/**
 * Python Bridge API
 * Proxies requests to the Python NLP service
 */

export const config = {
  api: {
    bodyParser: {
      sizeLimit: '10mb',
    },
  },
};

const PYTHON_SERVICE_URL = process.env.PYTHON_SERVICE_URL || 'http://localhost:8000';

/**
 * Call the Python NLP service
 * @param {string} endpoint - The endpoint to call (e.g., '/analyze', '/analyze/sentiment')
 * @param {object} data - The data to send
 * @returns {Promise<object>} - The response from the Python service
 */
async function callPythonService(endpoint, data) {
  const url = `${PYTHON_SERVICE_URL}${endpoint}`;

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Python service error: ${error}`);
    }

    return await response.json();
  } catch (error) {
    console.error(`Error calling Python service at ${url}:`, error);
    throw error;
  }
}

/**
 * Format messages for Python service
 * @param {Array} messages - Raw messages from parser
 * @returns {Array} - Formatted messages for Python
 */
function formatMessagesForPython(messages) {
  return messages.map(msg => ({
    sender: msg.sender,
    content: msg.content,
    timestamp: msg.timestamp instanceof Date
      ? msg.timestamp.toISOString()
      : msg.timestamp,
  }));
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { messages, options = {}, endpoint = '/analyze' } = req.body;

  if (!messages || !Array.isArray(messages)) {
    return res.status(400).json({ error: 'Messages array is required' });
  }

  try {
    // Check if Python service is available
    const healthCheck = await fetch(`${PYTHON_SERVICE_URL}/health`);
    if (!healthCheck.ok) {
      throw new Error('Python service is not available');
    }

    // Format and send to Python
    const formattedMessages = formatMessagesForPython(messages);
    const result = await callPythonService(endpoint, {
      messages: formattedMessages,
      options,
    });

    res.json({
      success: true,
      ...result,
    });
  } catch (error) {
    console.error('Python bridge error:', error);

    // Return a fallback response if Python service is unavailable
    res.status(503).json({
      error: 'Python NLP service is temporarily unavailable',
      fallback: true,
      message: error.message,
    });
  }
}

// Export helper for use in other API routes
export { callPythonService, formatMessagesForPython, PYTHON_SERVICE_URL };
