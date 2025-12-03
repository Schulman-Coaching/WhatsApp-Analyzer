/**
 * Google Sheets Integration API
 * Exports analysis data to Google Sheets
 */

import { google } from 'googleapis';

// OAuth2 configuration
const oauth2Client = new google.auth.OAuth2(
  process.env.GOOGLE_CLIENT_ID,
  process.env.GOOGLE_CLIENT_SECRET,
  process.env.GOOGLE_REDIRECT_URI || `${process.env.VERCEL_URL || 'http://localhost:3000'}/api/crm/google-sheets/callback`
);

// Google Sheets API
const sheets = google.sheets({ version: 'v4' });

export default async function handler(req, res) {
  const { method } = req;

  switch (method) {
    case 'GET':
      // Check auth status or initiate OAuth
      return handleAuth(req, res);
    case 'POST':
      // Export data to Google Sheets
      return handleExport(req, res);
    default:
      return res.status(405).json({ error: 'Method not allowed' });
  }
}

/**
 * Handle OAuth authentication
 */
async function handleAuth(req, res) {
  const { action, code } = req.query;

  if (action === 'check') {
    // Check if user has valid tokens
    const accessToken = req.cookies?.google_access_token;
    return res.json({ authenticated: !!accessToken });
  }

  if (code) {
    // Handle OAuth callback
    try {
      const { tokens } = await oauth2Client.getToken(code);
      oauth2Client.setCredentials(tokens);

      // Set cookies for tokens (in production, use secure session storage)
      res.setHeader('Set-Cookie', [
        `google_access_token=${tokens.access_token}; Path=/; HttpOnly; Max-Age=3600`,
        tokens.refresh_token ? `google_refresh_token=${tokens.refresh_token}; Path=/; HttpOnly; Max-Age=604800` : '',
      ].filter(Boolean));

      // Redirect back to app
      return res.redirect('/?google_auth=success');
    } catch (error) {
      console.error('OAuth callback error:', error);
      return res.redirect('/?google_auth=error');
    }
  }

  // Initiate OAuth flow
  const authUrl = oauth2Client.generateAuthUrl({
    access_type: 'offline',
    scope: [
      'https://www.googleapis.com/auth/spreadsheets',
      'https://www.googleapis.com/auth/drive.file',
    ],
    prompt: 'consent',
  });

  return res.redirect(authUrl);
}

/**
 * Handle export to Google Sheets
 */
async function handleExport(req, res) {
  try {
    const { data } = req.body;

    if (!data) {
      return res.status(400).json({ error: 'No data provided' });
    }

    // Get access token from cookies or request
    const accessToken = req.cookies?.google_access_token || req.headers['x-google-token'];

    if (!accessToken) {
      return res.status(401).json({
        error: 'Not authenticated with Google',
        authUrl: '/api/crm/google-sheets?action=auth',
      });
    }

    oauth2Client.setCredentials({ access_token: accessToken });

    // Create new spreadsheet
    const spreadsheet = await sheets.spreadsheets.create({
      auth: oauth2Client,
      requestBody: {
        properties: {
          title: `WhatsApp Analysis - ${new Date().toLocaleDateString()}`,
        },
        sheets: [
          { properties: { title: 'Summary' } },
          { properties: { title: 'Members' } },
          { properties: { title: 'Opportunities' } },
          { properties: { title: 'Topics' } },
          { properties: { title: 'Keywords' } },
        ],
      },
    });

    const spreadsheetId = spreadsheet.data.spreadsheetId;
    const spreadsheetUrl = spreadsheet.data.spreadsheetUrl;

    // Prepare data for each sheet
    const batchUpdateData = [];

    // Summary sheet
    const summary = data.summary || {};
    batchUpdateData.push({
      range: 'Summary!A1:B10',
      values: [
        ['Metric', 'Value'],
        ['Total Members', summary.totalMembers || 0],
        ['Total Messages', summary.totalMessages || 0],
        ['Opportunities Found', summary.opportunitiesFound || 0],
        ['Analysis Type', data.analysisType || 'sales'],
        ['Date Range Start', summary.dateRange?.start ? new Date(summary.dateRange.start).toLocaleDateString() : 'N/A'],
        ['Date Range End', summary.dateRange?.end ? new Date(summary.dateRange.end).toLocaleDateString() : 'N/A'],
        ['Overall Recommendation', data.opportunities?.overallRecommendation || ''],
      ],
    });

    // Members sheet
    const members = data.memberDirectory || [];
    const memberRows = [
      ['Name', 'Phone', 'Messages', 'Engagement', 'Last Active', 'Sentiment'],
      ...members.map(m => [
        m.name,
        m.phone || '',
        m.messageCount,
        m.engagementLevel || '',
        m.lastActive ? new Date(m.lastActive).toLocaleDateString() : '',
        m.sentiment_score || m.sentimentScore || '',
      ]),
    ];
    batchUpdateData.push({
      range: 'Members!A1',
      values: memberRows,
    });

    // Opportunities sheet
    const opportunities = data.opportunities?.opportunities || [];
    const oppRows = [
      ['Title', 'Category', 'Priority', 'Description', 'Pain Points', 'Solution', 'Value Proposition', 'Target Members'],
      ...opportunities.map(o => [
        o.title,
        o.category || o.serviceType || '',
        o.priority,
        o.description,
        (o.painPoints || []).join('; '),
        o.solution || '',
        o.valueProposition || '',
        (o.targetMembers || []).join(', '),
      ]),
    ];
    batchUpdateData.push({
      range: 'Opportunities!A1',
      values: oppRows,
    });

    // Topics sheet (if available)
    if (data.pythonAnalysis?.topics?.topics) {
      const topicRows = [
        ['Topic', 'Keywords', 'Weight'],
        ...data.pythonAnalysis.topics.topics.map((t, i) => [
          t.name || `Topic ${i + 1}`,
          (t.words || []).join(', '),
          t.weight || t.score || '',
        ]),
      ];
      batchUpdateData.push({
        range: 'Topics!A1',
        values: topicRows,
      });
    }

    // Keywords sheet (if available)
    if (data.pythonAnalysis?.keywords?.keywords) {
      const keywordRows = [
        ['Keyword', 'Score'],
        ...data.pythonAnalysis.keywords.keywords.slice(0, 100).map(k => [
          k.word || k.keyword,
          k.weight || k.score || k.count || '',
        ]),
      ];
      batchUpdateData.push({
        range: 'Keywords!A1',
        values: keywordRows,
      });
    }

    // Batch update all sheets
    await sheets.spreadsheets.values.batchUpdate({
      auth: oauth2Client,
      spreadsheetId,
      requestBody: {
        valueInputOption: 'USER_ENTERED',
        data: batchUpdateData,
      },
    });

    // Format header rows
    const formatRequests = [
      // Summary header
      createHeaderFormatRequest(0, 0, 1, 2),
      // Members header
      createHeaderFormatRequest(1, 0, 1, 6),
      // Opportunities header
      createHeaderFormatRequest(2, 0, 1, 8),
      // Topics header
      createHeaderFormatRequest(3, 0, 1, 3),
      // Keywords header
      createHeaderFormatRequest(4, 0, 1, 2),
    ];

    await sheets.spreadsheets.batchUpdate({
      auth: oauth2Client,
      spreadsheetId,
      requestBody: {
        requests: formatRequests,
      },
    });

    return res.json({
      success: true,
      spreadsheetId,
      url: spreadsheetUrl,
    });

  } catch (error) {
    console.error('Google Sheets export error:', error);

    if (error.code === 401) {
      return res.status(401).json({
        error: 'Google authentication expired',
        authUrl: '/api/crm/google-sheets?action=auth',
      });
    }

    return res.status(500).json({ error: error.message });
  }
}

/**
 * Create header format request for Google Sheets API
 */
function createHeaderFormatRequest(sheetId, startRow, endRow, columnCount) {
  return {
    repeatCell: {
      range: {
        sheetId,
        startRowIndex: startRow,
        endRowIndex: endRow,
        startColumnIndex: 0,
        endColumnIndex: columnCount,
      },
      cell: {
        userEnteredFormat: {
          backgroundColor: { red: 0.027, green: 0.369, blue: 0.329 }, // #075E54
          textFormat: {
            foregroundColor: { red: 1, green: 1, blue: 1 },
            bold: true,
          },
          horizontalAlignment: 'CENTER',
          verticalAlignment: 'MIDDLE',
        },
      },
      fields: 'userEnteredFormat(backgroundColor,textFormat,horizontalAlignment,verticalAlignment)',
    },
  };
}
