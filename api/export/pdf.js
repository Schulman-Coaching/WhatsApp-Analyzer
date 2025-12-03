/**
 * PDF Export API
 * Generates formatted PDF reports from analysis data
 */

import PDFDocument from 'pdfkit';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { data } = req.body;

    if (!data) {
      return res.status(400).json({ error: 'No data provided' });
    }

    // Create PDF document
    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: 50, bottom: 50, left: 50, right: 50 },
      info: {
        Title: 'WhatsApp Chat Analysis Report',
        Author: 'WhatsApp Analyzer',
        Subject: 'Chat Analysis Report',
      },
    });

    // Collect PDF chunks
    const chunks = [];
    doc.on('data', chunk => chunks.push(chunk));

    // Colors
    const colors = {
      primary: '#25D366',
      secondary: '#075E54',
      text: '#1a1a1a',
      textLight: '#667781',
      danger: '#FF3B30',
      warning: '#FFB800',
    };

    // ============================================
    // Title Page
    // ============================================
    doc.fontSize(28)
      .fillColor(colors.secondary)
      .text('WhatsApp Chat Analysis', { align: 'center' });

    doc.moveDown(0.5);
    doc.fontSize(14)
      .fillColor(colors.textLight)
      .text('Comprehensive Analysis Report', { align: 'center' });

    doc.moveDown(2);

    // Summary box
    const summary = data.summary || {};
    doc.fontSize(12)
      .fillColor(colors.text);

    const summaryData = [
      ['Total Members', summary.totalMembers || 0],
      ['Total Messages', summary.totalMessages?.toLocaleString() || 0],
      ['Opportunities Found', summary.opportunitiesFound || 0],
      ['Analysis Type', (data.analysisType || 'sales').toUpperCase()],
    ];

    if (summary.dateRange?.start && summary.dateRange?.end) {
      const start = new Date(summary.dateRange.start).toLocaleDateString();
      const end = new Date(summary.dateRange.end).toLocaleDateString();
      summaryData.push(['Date Range', `${start} - ${end}`]);
    }

    // Draw summary table
    let tableY = doc.y;
    const tableX = 100;
    const colWidth = 200;

    summaryData.forEach(([label, value], i) => {
      doc.fontSize(11)
        .fillColor(colors.textLight)
        .text(label + ':', tableX, tableY + (i * 25), { width: colWidth });

      doc.fontSize(12)
        .fillColor(colors.secondary)
        .font('Helvetica-Bold')
        .text(String(value), tableX + colWidth, tableY + (i * 25));

      doc.font('Helvetica');
    });

    doc.moveDown(4);

    // ============================================
    // Overall Recommendation
    // ============================================
    if (data.opportunities?.overallRecommendation) {
      doc.fontSize(14)
        .fillColor(colors.secondary)
        .font('Helvetica-Bold')
        .text('Overall Recommendation');

      doc.font('Helvetica');
      doc.moveDown(0.5);

      // Draw recommendation box
      const recY = doc.y;
      doc.rect(50, recY, 495, 60)
        .fillAndStroke('#f0fff4', colors.primary);

      doc.fontSize(11)
        .fillColor(colors.text)
        .text(data.opportunities.overallRecommendation, 60, recY + 15, {
          width: 475,
          align: 'left',
        });

      doc.y = recY + 70;
    }

    // ============================================
    // Opportunities Section
    // ============================================
    const opportunities = data.opportunities?.opportunities || [];
    if (opportunities.length > 0) {
      doc.addPage();

      doc.fontSize(18)
        .fillColor(colors.secondary)
        .font('Helvetica-Bold')
        .text('Identified Opportunities');

      doc.font('Helvetica');
      doc.moveDown();

      opportunities.forEach((opp, i) => {
        // Check if we need a new page
        if (doc.y > 700) {
          doc.addPage();
        }

        // Priority color
        const priorityColor = opp.priority === 'high' ? colors.danger :
                             opp.priority === 'medium' ? colors.warning : colors.primary;

        // Opportunity header
        doc.fontSize(13)
          .fillColor(colors.secondary)
          .font('Helvetica-Bold')
          .text(`${i + 1}. ${opp.title}`);

        doc.font('Helvetica');

        // Priority badge
        doc.fontSize(9)
          .fillColor(priorityColor)
          .text(`[${opp.priority?.toUpperCase() || 'MEDIUM'}] ${opp.category || opp.serviceType || ''}`, {
            continued: false,
          });

        doc.moveDown(0.3);

        // Description
        doc.fontSize(10)
          .fillColor(colors.text)
          .text(opp.description, { width: 495 });

        doc.moveDown(0.3);

        // Pain points
        if (opp.painPoints?.length > 0) {
          doc.fontSize(10)
            .fillColor(colors.textLight)
            .text('Pain Points:');
          opp.painPoints.forEach(point => {
            doc.fontSize(10)
              .fillColor(colors.text)
              .text(`  - ${point}`, { indent: 10 });
          });
        }

        // Solution
        if (opp.solution) {
          doc.fontSize(10)
            .fillColor(colors.textLight)
            .text('Solution: ', { continued: true })
            .fillColor(colors.text)
            .text(opp.solution);
        }

        // Value proposition
        if (opp.valueProposition) {
          doc.fontSize(10)
            .fillColor(colors.textLight)
            .text('Value: ', { continued: true })
            .fillColor(colors.text)
            .text(opp.valueProposition);
        }

        doc.moveDown();

        // Divider line
        if (i < opportunities.length - 1) {
          doc.moveTo(50, doc.y)
            .lineTo(545, doc.y)
            .strokeColor('#e9edef')
            .stroke();
          doc.moveDown(0.5);
        }
      });
    }

    // ============================================
    // Member Directory Section
    // ============================================
    const members = data.memberDirectory || [];
    if (members.length > 0) {
      doc.addPage();

      doc.fontSize(18)
        .fillColor(colors.secondary)
        .font('Helvetica-Bold')
        .text('Member Directory');

      doc.font('Helvetica');
      doc.moveDown();

      // Table header
      const headers = ['Name', 'Messages', 'Engagement', 'Last Active'];
      const colWidths = [180, 80, 100, 100];
      let tableStartY = doc.y;

      // Header row
      doc.fontSize(10)
        .fillColor(colors.secondary)
        .font('Helvetica-Bold');

      let xPos = 50;
      headers.forEach((header, i) => {
        doc.text(header, xPos, tableStartY, { width: colWidths[i] });
        xPos += colWidths[i];
      });

      doc.font('Helvetica');
      doc.moveDown(0.5);

      // Draw header line
      doc.moveTo(50, doc.y)
        .lineTo(545, doc.y)
        .strokeColor(colors.secondary)
        .stroke();

      doc.moveDown(0.3);

      // Member rows (limit to 50 for PDF)
      members.slice(0, 50).forEach((member, i) => {
        if (doc.y > 750) {
          doc.addPage();
          doc.y = 50;
        }

        const rowY = doc.y;
        xPos = 50;

        doc.fontSize(9)
          .fillColor(colors.text)
          .text(truncate(member.name, 28), xPos, rowY, { width: colWidths[0] });

        xPos += colWidths[0];
        doc.text(String(member.messageCount), xPos, rowY, { width: colWidths[1] });

        xPos += colWidths[1];
        doc.fillColor(getEngagementColor(member.engagementLevel))
          .text(member.engagementLevel || 'Unknown', xPos, rowY, { width: colWidths[2] });

        xPos += colWidths[2];
        doc.fillColor(colors.text)
          .text(member.lastActive ? new Date(member.lastActive).toLocaleDateString() : '-', xPos, rowY, { width: colWidths[3] });

        doc.moveDown(0.3);
      });

      if (members.length > 50) {
        doc.moveDown();
        doc.fontSize(9)
          .fillColor(colors.textLight)
          .text(`... and ${members.length - 50} more members (see Excel export for full list)`);
      }
    }

    // ============================================
    // NLP Insights Section (if available)
    // ============================================
    if (data.pythonAnalysis) {
      doc.addPage();

      doc.fontSize(18)
        .fillColor(colors.secondary)
        .font('Helvetica-Bold')
        .text('NLP Analysis Insights');

      doc.font('Helvetica');
      doc.moveDown();

      const nlp = data.pythonAnalysis;

      // Sentiment
      if (nlp.sentiment?.overall) {
        doc.fontSize(12)
          .fillColor(colors.secondary)
          .text('Sentiment Analysis');

        doc.moveDown(0.3);

        const sentiment = nlp.sentiment.overall;
        const sentimentLabel = sentiment.compound > 0.05 ? 'Positive' :
                              sentiment.compound < -0.05 ? 'Negative' : 'Neutral';

        doc.fontSize(10)
          .fillColor(colors.text)
          .text(`Overall Sentiment: ${sentimentLabel} (score: ${sentiment.compound?.toFixed(3) || 'N/A'})`);

        doc.moveDown();
      }

      // Topics
      if (nlp.topics?.topics?.length > 0) {
        doc.fontSize(12)
          .fillColor(colors.secondary)
          .text('Discovered Topics');

        doc.moveDown(0.3);

        nlp.topics.topics.slice(0, 8).forEach((topic, i) => {
          doc.fontSize(10)
            .fillColor(colors.text)
            .text(`${i + 1}. ${topic.name || 'Topic ' + (i + 1)}: ${(topic.words || []).slice(0, 5).join(', ')}`);
        });

        doc.moveDown();
      }

      // Keywords
      if (nlp.keywords?.keywords?.length > 0) {
        doc.fontSize(12)
          .fillColor(colors.secondary)
          .text('Top Keywords');

        doc.moveDown(0.3);

        const keywords = nlp.keywords.keywords.slice(0, 20).map(k => k.word || k.keyword).join(', ');
        doc.fontSize(10)
          .fillColor(colors.text)
          .text(keywords, { width: 495 });

        doc.moveDown();
      }

      // Language
      if (nlp.language?.primary) {
        doc.fontSize(10)
          .fillColor(colors.textLight)
          .text('Primary Language: ', { continued: true })
          .fillColor(colors.text)
          .text(nlp.language.primary.toUpperCase());
      }
    }

    // ============================================
    // Footer
    // ============================================
    const pageCount = doc.bufferedPageRange().count;
    for (let i = 0; i < pageCount; i++) {
      doc.switchToPage(i);
      doc.fontSize(8)
        .fillColor(colors.textLight)
        .text(
          `Generated by WhatsApp Analyzer | Page ${i + 1} of ${pageCount}`,
          50,
          doc.page.height - 30,
          { align: 'center', width: 495 }
        );
    }

    // Finalize document
    doc.end();

    // Wait for PDF to complete
    await new Promise(resolve => doc.on('end', resolve));

    // Send response
    const pdfBuffer = Buffer.concat(chunks);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename=whatsapp-analysis.pdf');
    res.send(pdfBuffer);

  } catch (error) {
    console.error('PDF export error:', error);
    res.status(500).json({ error: error.message });
  }
}

/**
 * Truncate text to a maximum length
 * @param {string} text - Text to truncate
 * @param {number} maxLength - Maximum length
 * @returns {string} - Truncated text
 */
function truncate(text, maxLength) {
  if (!text || text.length <= maxLength) return text;
  return text.substring(0, maxLength - 3) + '...';
}

/**
 * Get color for engagement level
 * @param {string} level - Engagement level
 * @returns {string} - Color hex code
 */
function getEngagementColor(level) {
  switch (level?.toLowerCase()) {
    case 'very high':
    case 'high':
      return '#166534';
    case 'medium':
      return '#92400e';
    case 'low':
    case 'minimal':
      return '#991b1b';
    default:
      return '#667781';
  }
}
