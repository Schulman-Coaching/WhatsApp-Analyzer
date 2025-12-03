/**
 * Excel Export API
 * Generates multi-sheet Excel workbooks from analysis data
 */

import ExcelJS from 'exceljs';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { data } = req.body;

    if (!data) {
      return res.status(400).json({ error: 'No data provided' });
    }

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'WhatsApp Analyzer';
    workbook.created = new Date();

    // Sheet 1: Summary
    const summarySheet = workbook.addWorksheet('Summary');
    summarySheet.columns = [
      { header: 'Metric', key: 'metric', width: 30 },
      { header: 'Value', key: 'value', width: 40 },
    ];

    const summary = data.summary || {};
    summarySheet.addRows([
      { metric: 'Total Members', value: summary.totalMembers || 0 },
      { metric: 'Total Messages', value: summary.totalMessages || 0 },
      { metric: 'Opportunities Found', value: summary.opportunitiesFound || 0 },
      { metric: 'Analysis Type', value: data.analysisType || 'sales' },
      { metric: 'Date Range Start', value: summary.dateRange?.start ? new Date(summary.dateRange.start).toLocaleDateString() : 'N/A' },
      { metric: 'Date Range End', value: summary.dateRange?.end ? new Date(summary.dateRange.end).toLocaleDateString() : 'N/A' },
    ]);

    // Style header
    styleHeader(summarySheet);

    // Sheet 2: Member Directory
    const membersSheet = workbook.addWorksheet('Members');
    membersSheet.columns = [
      { header: 'Name', key: 'name', width: 25 },
      { header: 'Phone', key: 'phone', width: 18 },
      { header: 'Messages', key: 'messageCount', width: 12 },
      { header: 'Engagement', key: 'engagementLevel', width: 15 },
      { header: 'Last Active', key: 'lastActive', width: 15 },
      { header: 'Sentiment', key: 'sentiment', width: 12 },
    ];

    const members = data.memberDirectory || [];
    members.forEach(member => {
      membersSheet.addRow({
        name: member.name,
        phone: member.phone || '',
        messageCount: member.messageCount,
        engagementLevel: member.engagementLevel || 'Unknown',
        lastActive: member.lastActive ? new Date(member.lastActive).toLocaleDateString() : '',
        sentiment: member.sentiment_score || member.sentimentScore || '',
      });
    });

    styleHeader(membersSheet);

    // Sheet 3: Opportunities
    const opportunitiesSheet = workbook.addWorksheet('Opportunities');
    opportunitiesSheet.columns = [
      { header: 'Title', key: 'title', width: 30 },
      { header: 'Category', key: 'category', width: 15 },
      { header: 'Priority', key: 'priority', width: 12 },
      { header: 'Description', key: 'description', width: 50 },
      { header: 'Pain Points', key: 'painPoints', width: 40 },
      { header: 'Solution', key: 'solution', width: 40 },
      { header: 'Value Proposition', key: 'valueProposition', width: 40 },
      { header: 'Target Members', key: 'targetMembers', width: 30 },
    ];

    const opportunities = data.opportunities?.opportunities || [];
    opportunities.forEach(opp => {
      opportunitiesSheet.addRow({
        title: opp.title,
        category: opp.category || opp.serviceType || '',
        priority: opp.priority,
        description: opp.description,
        painPoints: (opp.painPoints || []).join('; '),
        solution: opp.solution || '',
        valueProposition: opp.valueProposition || '',
        targetMembers: (opp.targetMembers || []).join(', '),
      });
    });

    styleHeader(opportunitiesSheet);

    // Sheet 4: Topics (if available)
    if (data.pythonAnalysis?.topics?.topics) {
      const topicsSheet = workbook.addWorksheet('Topics');
      topicsSheet.columns = [
        { header: 'Topic', key: 'topic', width: 20 },
        { header: 'Keywords', key: 'keywords', width: 50 },
        { header: 'Weight', key: 'weight', width: 12 },
      ];

      data.pythonAnalysis.topics.topics.forEach((topic, i) => {
        topicsSheet.addRow({
          topic: topic.name || `Topic ${i + 1}`,
          keywords: (topic.words || []).join(', '),
          weight: topic.weight || topic.score || '',
        });
      });

      styleHeader(topicsSheet);
    }

    // Sheet 5: Keywords (if available)
    if (data.pythonAnalysis?.keywords?.keywords) {
      const keywordsSheet = workbook.addWorksheet('Keywords');
      keywordsSheet.columns = [
        { header: 'Keyword', key: 'keyword', width: 25 },
        { header: 'Score', key: 'score', width: 15 },
      ];

      data.pythonAnalysis.keywords.keywords.slice(0, 100).forEach(kw => {
        keywordsSheet.addRow({
          keyword: kw.word || kw.keyword,
          score: kw.weight || kw.score || kw.count || '',
        });
      });

      styleHeader(keywordsSheet);
    }

    // Sheet 6: Sentiment (if available)
    if (data.pythonAnalysis?.sentiment?.by_member) {
      const sentimentSheet = workbook.addWorksheet('Sentiment by Member');
      sentimentSheet.columns = [
        { header: 'Member', key: 'member', width: 25 },
        { header: 'Compound', key: 'compound', width: 12 },
        { header: 'Positive', key: 'positive', width: 12 },
        { header: 'Negative', key: 'negative', width: 12 },
        { header: 'Neutral', key: 'neutral', width: 12 },
      ];

      Object.entries(data.pythonAnalysis.sentiment.by_member).forEach(([member, scores]) => {
        sentimentSheet.addRow({
          member,
          compound: scores.compound?.toFixed(3) || '',
          positive: scores.pos?.toFixed(3) || '',
          negative: scores.neg?.toFixed(3) || '',
          neutral: scores.neu?.toFixed(3) || '',
        });
      });

      styleHeader(sentimentSheet);
    }

    // Generate buffer
    const buffer = await workbook.xlsx.writeBuffer();

    // Send response
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename=whatsapp-analysis.xlsx');
    res.send(Buffer.from(buffer));

  } catch (error) {
    console.error('Excel export error:', error);
    res.status(500).json({ error: error.message });
  }
}

/**
 * Style the header row of a worksheet
 * @param {ExcelJS.Worksheet} sheet - The worksheet
 */
function styleHeader(sheet) {
  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  headerRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF075E54' },
  };
  headerRow.alignment = { vertical: 'middle', horizontal: 'center' };
  headerRow.height = 25;

  // Add filters
  sheet.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: 1, column: sheet.columns.length },
  };
}
