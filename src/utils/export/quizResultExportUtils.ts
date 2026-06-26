/**
 * Quiz Result Export Utilities
 *
 * Comprehensive utilities for exporting quiz results to PDF, CSV, email, and certificates
 */

import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system';
import { QuizResultExportData, QuizExportOptions, QuizExportResult, QuizCertificateData, PDFTemplateOptions } from '@/types/quizResultExport';

class QuizResultExportUtils {
  /**
   * Export quiz results to PDF
   */
  async exportToPDF(
    data: QuizResultExportData,
    options: QuizExportOptions = {}
  ): Promise<QuizExportResult> {
    try {
      const html = this.generateHTMLContent(data, options);

      const { uri } = await Print.printToFileAsync({
        html,
        // Note: PageSize options are limited in expo-print
        // Most formatting is controlled via HTML/CSS
      });

      // If sharing is available and we want to share the file
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, {
          mimeType: 'application/pdf',
          dialogTitle: `Export Quiz Results: ${data.quizTitle}`,
        });
      }

      return {
        success: true,
        uri,
        method: 'pdf',
      };
    } catch (error: any) {
      return {
        success: false,
        error: error.message || 'Failed to export PDF',
        method: 'pdf',
      };
    }
  }

  /**
   * Generate HTML content for PDF export
   */
  private generateHTMLContent(data: QuizResultExportData, options: QuizExportOptions): string {
    const {
      includeQuestions = true,
      includeStatistics = true,
      includeTimestamp = true,
      includeUserInfo = true,
    } = options;

    return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${data.quizTitle} - Quiz Results</title>
  <style>
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }

    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
      line-height: 1.6;
      color: #333;
      padding: 40px;
      background: #f9fafb;
    }

    .container {
      max-width: 800px;
      margin: 0 auto;
      background: white;
      padding: 40px;
      border-radius: 8px;
      box-shadow: 0 2px 8px rgba(0,0,0,0.1);
    }

    .header {
      border-bottom: 3px solid #3b82f6;
      padding-bottom: 20px;
      margin-bottom: 30px;
    }

    .header h1 {
      font-size: 32px;
      color: #1e40af;
      margin-bottom: 10px;
    }

    .header .subtitle {
      font-size: 18px;
      color: #64748b;
      margin-bottom: 8px;
    }

    .header .date {
      font-size: 14px;
      color: #94a3b8;
    }

    .score-card {
      background: linear-gradient(135deg, #3b82f6 0%, #1e40af 100%);
      color: white;
      padding: 30px;
      border-radius: 8px;
      margin-bottom: 30px;
      text-align: center;
    }

    .score-card .score {
      font-size: 64px;
      font-weight: bold;
      margin-bottom: 10px;
    }

    .score-card .details {
      font-size: 18px;
      opacity: 0.9;
    }

    .info-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 20px;
      margin-bottom: 30px;
    }

    .info-item {
      padding: 15px;
      background: #f1f5f9;
      border-radius: 6px;
      border-left: 4px solid #3b82f6;
    }

    .info-item .label {
      font-size: 12px;
      color: #64748b;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      margin-bottom: 5px;
    }

    .info-item .value {
      font-size: 16px;
      font-weight: 500;
      color: #1e293b;
    }

    .questions-section {
      margin-top: 30px;
    }

    .section-title {
      font-size: 24px;
      color: #1e40af;
      margin-bottom: 20px;
      padding-bottom: 10px;
      border-bottom: 2px solid #e2e8f0;
    }

    .question {
      margin-bottom: 25px;
      padding: 20px;
      background: #f8fafc;
      border-radius: 6px;
      border-left: 4px solid #cbd5e1;
    }

    .question.correct {
      border-left-color: #22c55e;
      background: #f0fdf4;
    }

    .question.incorrect {
      border-left-color: #ef4444;
      background: #fef2f2;
    }

    .question-number {
      font-size: 14px;
      color: #64748b;
      margin-bottom: 8px;
      font-weight: 600;
    }

    .question-text {
      font-size: 16px;
      color: #1e293b;
      margin-bottom: 15px;
      font-weight: 500;
    }

    .answer-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 15px;
      margin-bottom: 10px;
    }

    .answer-item {
      padding: 10px;
      background: white;
      border-radius: 4px;
    }

    .answer-item .label {
      font-size: 12px;
      color: #64748b;
      margin-bottom: 5px;
    }

    .answer-item .value {
      font-size: 14px;
      color: #1e293b;
    }

    .answer-item.correct .value {
      color: #22c55e;
      font-weight: 600;
    }

    .answer-item.incorrect .value {
      color: #ef4444;
      font-weight: 600;
    }

    .explanation {
      margin-top: 15px;
      padding: 15px;
      background: #fffbeb;
      border-radius: 4px;
      border-left: 3px solid #f59e0b;
    }

    .explanation .label {
      font-size: 12px;
      color: #92400e;
      font-weight: 600;
      margin-bottom: 5px;
    }

    .explanation .text {
      font-size: 14px;
      color: #78350f;
      line-height: 1.5;
    }

    .statistics-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
      gap: 20px;
      margin-top: 20px;
    }

    .stat-item {
      text-align: center;
      padding: 20px;
      background: #f1f5f9;
      border-radius: 6px;
    }

    .stat-item .value {
      font-size: 32px;
      font-weight: bold;
      color: #3b82f6;
      margin-bottom: 5px;
    }

    .stat-item .label {
      font-size: 12px;
      color: #64748b;
      text-transform: uppercase;
    }

    .footer {
      margin-top: 40px;
      padding-top: 20px;
      border-top: 1px solid #e2e8f0;
      text-align: center;
      color: #94a3b8;
      font-size: 12px;
    }

    .page-break {
      page-break-before: always;
      margin-top: 40px;
    }

    .no-break {
      page-break-inside: avoid;
    }

    @media print {
      body {
        padding: 0;
        background: white;
      }

      .container {
        box-shadow: none;
        border-radius: 0;
        max-width: 100%;
        padding: 20px;
      }

      .score-card {
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }

      .question {
        page-break-inside: avoid;
        margin-bottom: 30px;
      }

      .section-title {
        page-break-after: avoid;
      }

      .statistics-grid {
        page-break-inside: avoid;
      }

      .info-grid {
        page-break-inside: avoid;
      }

      .answer-grid {
        page-break-inside: avoid;
      }

      .explanation {
        page-break-inside: avoid;
      }
    }

    @media print and (max-width: 8.5in) {
      body {
        font-size: 12px;
      }

      .header h1 {
        font-size: 24px;
      }

      .score-card .score {
        font-size: 48px;
      }

      .question {
        padding: 15px;
      }
    }
  </style>
</head>
<body>
  <div class="container">
    <!-- Header -->
    <div class="header">
      <h1>Quiz Results Report</h1>
      <div class="subtitle">${this.escapeHtml(data.courseName)}${data.topicName ? ` - ${this.escapeHtml(data.topicName)}` : ''}</div>
      <div class="subtitle">${this.escapeHtml(data.quizTitle)}</div>
      ${includeTimestamp ? `<div class="date">Completed: ${this.escapeHtml(data.completedAtFormatted || data.completedAt)}</div>` : ''}
    </div>

    <!-- Score Card -->
    <div class="score-card">
      <div class="score">${data.percentage.toFixed(1)}%</div>
      <div class="details">
        ${data.score} out of ${data.totalQuestions} questions correct
      </div>
    </div>

    <!-- User Information -->
    ${includeUserInfo && data.userName ? `
    <div class="info-grid">
      <div class="info-item">
        <div class="label">Student Name</div>
        <div class="value">${this.escapeHtml(data.userName)}</div>
      </div>
      ${data.userEmail ? `
      <div class="info-item">
        <div class="label">Email</div>
        <div class="value">${this.escapeHtml(data.userEmail)}</div>
      </div>
      ` : ''}
      <div class="info-item">
        <div class="label">Quiz Type</div>
        <div class="value">${data.quizType === 'topic' ? 'Topic Quiz' : 'Comprehensive Quiz'}</div>
      </div>
      ${data.timeSpentFormatted ? `
      <div class="info-item">
        <div class="label">Time Spent</div>
        <div class="value">${this.escapeHtml(data.timeSpentFormatted)}</div>
      </div>
      ` : ''}
    </div>
    ` : ''}

    ${includeStatistics && data.statistics ? `
    <!-- Statistics -->
    <div class="section-title">Performance Statistics</div>
    <div class="statistics-grid">
      <div class="stat-item">
        <div class="value">${data.statistics.correctAnswers}</div>
        <div class="label">Correct</div>
      </div>
      <div class="stat-item">
        <div class="value">${data.statistics.incorrectAnswers}</div>
        <div class="label">Incorrect</div>
      </div>
      ${data.statistics.skippedAnswers !== undefined ? `
      <div class="stat-item">
        <div class="value">${data.statistics.skippedAnswers}</div>
        <div class="label">Skipped</div>
      </div>
      ` : ''}
      ${data.statistics.averageTimePerQuestion ? `
      <div class="stat-item">
        <div class="value">${this.formatTime(data.statistics.averageTimePerQuestion)}</div>
        <div class="label">Avg. Time/Question</div>
      </div>
      ` : ''}
    </div>
    ` : ''}

    ${includeQuestions && data.questions && data.questions.length > 0 ? `
    <!-- Questions Breakdown -->
    <div class="section-title">Questions Breakdown</div>
    <div class="questions-section">
      ${data.questions.map((question, index) => `
      <div class="question ${question.isCorrect ? 'correct' : 'incorrect'}">
        <div class="question-number">Question ${question.questionNumber}</div>
        <div class="question-text">${this.escapeHtml(question.question)}</div>
        <div class="answer-grid">
          <div class="answer-item ${question.isCorrect ? 'correct' : 'incorrect'}">
            <div class="label">Your Answer</div>
            <div class="value">${this.escapeHtml(question.userAnswer)}</div>
          </div>
          <div class="answer-item correct">
            <div class="label">Correct Answer</div>
            <div class="value">${this.escapeHtml(question.correctAnswer)}</div>
          </div>
        </div>
        ${question.explanation ? `
        <div class="explanation">
          <div class="label">Explanation</div>
          <div class="text">${this.escapeHtml(question.explanation)}</div>
        </div>
        ` : ''}
      </div>
      `).join('')}
    </div>
    ` : ''}

    <!-- Footer -->
    <div class="footer">
      Generated by Learnrithm - AI-Powered Learning Platform
      ${includeTimestamp ? `<br>Report generated on ${new Date().toLocaleString()}` : ''}
    </div>
  </div>
</body>
</html>
    `;
  }

  /**
   * Generate certificate HTML
   */
  generateCertificateHTML(data: QuizCertificateData): string {
    return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Certificate of Completion</title>
  <style>
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }

    body {
      font-family: 'Georgia', serif;
      background: #f9fafb;
      padding: 40px;
      display: flex;
      justify-content: center;
      align-items: center;
      min-height: 100vh;
    }

    .certificate {
      width: 100%;
      max-width: 800px;
      background: white;
      padding: 60px 50px;
      border: 10px solid #1e40af;
      position: relative;
      box-shadow: 0 10px 40px rgba(0,0,0,0.15);
    }

    .certificate::before {
      content: '';
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: linear-gradient(135deg, rgba(59, 130, 246, 0.03) 0%, rgba(30, 64, 175, 0.05) 100%);
      pointer-events: none;
    }

    .certificate-header {
      text-align: center;
      margin-bottom: 40px;
      position: relative;
      z-index: 1;
    }

    .certificate-header h1 {
      font-size: 48px;
      color: #1e40af;
      margin-bottom: 10px;
      font-weight: bold;
      letter-spacing: 2px;
    }

    .certificate-header .subtitle {
      font-size: 18px;
      color: #64748b;
      font-style: italic;
    }

    .certificate-body {
      text-align: center;
      margin-bottom: 40px;
      position: relative;
      z-index: 1;
    }

    .certificate-body .presented-to {
      font-size: 16px;
      color: #64748b;
      margin-bottom: 10px;
      text-transform: uppercase;
      letter-spacing: 1px;
    }

    .certificate-body .student-name {
      font-size: 42px;
      color: #1e293b;
      margin-bottom: 30px;
      font-weight: bold;
      font-family: 'Georgia', serif;
    }

    .certificate-body .description {
      font-size: 18px;
      color: #475569;
      line-height: 1.6;
      margin-bottom: 20px;
    }

    .certificate-body .course-name {
      font-size: 24px;
      color: #1e40af;
      font-weight: bold;
      margin-bottom: 30px;
    }

    .certificate-body .quiz-title {
      font-size: 20px;
      color: #475569;
      margin-bottom: 30px;
    }

    .certificate-body .score {
      font-size: 36px;
      color: #22c55e;
      font-weight: bold;
      margin-bottom: 10px;
    }

    .certificate-body .score-details {
      font-size: 16px;
      color: #64748b;
    }

    .certificate-footer {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      margin-top: 60px;
      position: relative;
      z-index: 1;
    }

    .signature-block {
      text-align: center;
      flex: 1;
    }

    .signature-block .signature-line {
      width: 200px;
      height: 2px;
      background: #cbd5e1;
      margin-bottom: 10px;
    }

    .signature-block .label {
      font-size: 14px;
      color: #64748b;
      text-transform: uppercase;
      letter-spacing: 1px;
    }

    .certificate-id {
      text-align: center;
      padding: 10px;
      background: #f1f5f9;
      border-radius: 4px;
      font-size: 12px;
      color: #94a3b8;
    }

    .seal {
      position: absolute;
      bottom: 60px;
      right: 50px;
      width: 100px;
      height: 100px;
      background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%);
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 4px 12px rgba(245, 158, 11, 0.3);
      z-index: 1;
    }

    .seal-inner {
      width: 80px;
      height: 80px;
      border: 3px solid white;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 24px;
      color: white;
      font-weight: bold;
    }

    @media print {
      body {
        padding: 0;
        background: white;
      }

      .certificate {
        box-shadow: none;
        page-break-inside: avoid;
        margin: 0;
        max-width: 100%;
      }

      .certificate-header {
        page-break-after: avoid;
      }

      .certificate-body {
        page-break-inside: avoid;
      }

      .seal {
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }

      @page {
        margin: 0.5cm;
        size: A4 landscape;
      }
    }

    @media print and (max-width: 11in) {
      .certificate {
        padding: 40px 30px;
      }

      .certificate-header h1 {
        font-size: 36px;
      }

      .certificate-body .student-name {
        font-size: 32px;
      }
    }
  </style>
</head>
<body>
  <div class="certificate">
    <div class="certificate-header">
      <h1>CERTIFICATE OF COMPLETION</h1>
      <div class="subtitle">This is to certify that</div>
    </div>

    <div class="certificate-body">
      <div class="presented-to">Presented to</div>
      <div class="student-name">${this.escapeHtml(data.userName)}</div>
      <div class="description">
        has successfully completed the quiz
      </div>
      <div class="course-name">${this.escapeHtml(data.courseName)}</div>
      <div class="quiz-title">${this.escapeHtml(data.quizTitle)}</div>
      <div class="score">${data.percentage.toFixed(1)}%</div>
      <div class="score-details">
        ${data.score} out of ${data.totalQuestions} questions correct
      </div>
    </div>

    <div class="certificate-footer">
      <div class="signature-block">
        <div class="signature-line"></div>
        <div class="label">Date</div>
        <div class="label">${new Date(data.completedAt).toLocaleDateString()}</div>
      </div>
      <div class="signature-block">
        <div class="signature-line"></div>
        <div class="label">Learnrithm Director</div>
      </div>
    </div>

    <div class="certificate-id">
      Certificate ID: ${data.certificateId}
    </div>

    <div class="seal">
      <div class="seal-inner">✓</div>
    </div>
  </div>
</body>
</html>
    `;
  }

  /**
   * Export certificate to PDF
   */
  async exportCertificate(data: QuizCertificateData): Promise<QuizExportResult> {
    try {
      const html = this.generateCertificateHTML(data);

      const { uri } = await Print.printToFileAsync({ html });

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, {
          mimeType: 'application/pdf',
          dialogTitle: `Certificate: ${data.courseName}`,
        });
      }

      return {
        success: true,
        uri,
        method: 'certificate',
      };
    } catch (error: any) {
      return {
        success: false,
        error: error.message || 'Failed to export certificate',
        method: 'certificate',
      };
    }
  }

  /**
   * Export quiz results to CSV
   */
  async exportToCSV(
    data: QuizResultExportData,
    options: QuizExportOptions = {}
  ): Promise<QuizExportResult> {
    try {
      const csv = this.generateCSVContent(data, options);

      // Create a temporary file path
      const timestamp = Date.now();
      const sanitizedTitle = data.quizTitle.replace(/[^a-z0-9]/gi, '_').toLowerCase();
      const filename = `quiz_${sanitizedTitle}_${timestamp}.csv`;
      const fileUri = `${FileSystem.Paths.document.uri}${filename}`;

      // Write CSV content to file
      await FileSystem.writeAsStringAsync(fileUri, csv);

      // Share the file if sharing is available
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(fileUri, {
          mimeType: 'text/csv',
          dialogTitle: `Export Quiz Results: ${data.quizTitle}`,
        });
      }

      return {
        success: true,
        uri: fileUri,
        method: 'csv',
      };
    } catch (error: any) {
      return {
        success: false,
        error: error.message || 'Failed to export CSV',
        method: 'csv',
      };
    }
  }

  /**
   * Generate CSV content for export
   */
  private generateCSVContent(data: QuizResultExportData, options: QuizExportOptions): string {
    const { includeQuestions = false } = options;

    // Main summary section
    let csv = 'Quiz Results Summary\n';
    csv += 'Quiz ID,Quiz Title,Course Name,Topic,Quiz Type,Score,Total Questions,Percentage,Time Spent,Completed At,User Name,User Email\n';

    const summaryRow = [
      this.escapeCSV(data.quizId),
      this.escapeCSV(data.quizTitle),
      this.escapeCSV(data.courseName),
      this.escapeCSV(data.topicName || 'N/A'),
      this.escapeCSV(data.quizType === 'topic' ? 'Topic Quiz' : 'Comprehensive Quiz'),
      data.score,
      data.totalQuestions,
      data.percentage.toFixed(1),
      this.escapeCSV(data.timeSpentFormatted || 'N/A'),
      this.escapeCSV(data.completedAtFormatted || data.completedAt),
      this.escapeCSV(data.userName || 'N/A'),
      this.escapeCSV(data.userEmail || 'N/A'),
    ];

    csv += summaryRow.join(',') + '\n';

    // Statistics section
    if (data.statistics) {
      csv += '\nStatistics\n';
      csv += 'Total Questions,Correct Answers,Incorrect Answers,Skipped Answers,Average Time Per Question\n';

      const statsRow = [
        data.statistics.totalQuestions,
        data.statistics.correctAnswers,
        data.statistics.incorrectAnswers,
        data.statistics.skippedAnswers ?? 'N/A',
        this.escapeCSV(data.statistics.averageTimePerQuestion ? this.formatTime(data.statistics.averageTimePerQuestion) : 'N/A'),
      ];

      csv += statsRow.join(',') + '\n';
    }

    // Questions section
    if (includeQuestions && data.questions && data.questions.length > 0) {
      csv += '\nQuestions Breakdown\n';
      csv += 'Question Number,Question,User Answer,Correct Answer,Result,Difficulty,Time Spent,Explanation\n';

      data.questions.forEach((question) => {
        const questionRow = [
          question.questionNumber,
          this.escapeCSV(question.question),
          this.escapeCSV(question.userAnswer),
          this.escapeCSV(question.correctAnswer),
          this.escapeCSV(question.isCorrect ? 'Correct' : 'Incorrect'),
          this.escapeCSV(question.difficulty || 'N/A'),
          this.escapeCSV(question.timeSpent ? this.formatTime(question.timeSpent) : 'N/A'),
          this.escapeCSV(question.explanation || 'N/A'),
        ];

        csv += questionRow.join(',') + '\n';
      });
    }

    return csv;
  }

  /**
   * Escape CSV values
   */
  private escapeCSV(value: any): string {
    const stringValue = String(value);
    // If value contains comma, quote, or newline, wrap in quotes and escape quotes
    if (stringValue.includes(',') || stringValue.includes('"') || stringValue.includes('\n')) {
      return `"${stringValue.replace(/"/g, '""')}"`;
    }
    return stringValue;
  }

  /**
   * Generate email report content
   */
  generateEmailContent(data: QuizResultExportData, options: QuizExportOptions = {}): {
    subject: string;
    body: string;
  } {
    const subject = `Quiz Results: ${data.courseName} - ${data.quizTitle}`;

    const body = `
Quiz Results Report
==================

Course: ${data.courseName}${data.topicName ? `\nTopic: ${data.topicName}` : ''}
Quiz: ${data.quizTitle}
Type: ${data.quizType === 'topic' ? 'Topic Quiz' : 'Comprehensive Quiz'}

Score Summary
-------------
Score: ${data.score}/${data.totalQuestions}
Accuracy: ${data.percentage.toFixed(1)}%
${data.timeSpentFormatted ? `Time Spent: ${data.timeSpentFormatted}` : ''}
Completed: ${data.completedAtFormatted || data.completedAt}

${data.userName ? `
Student Information
-------------------
Name: ${data.userName}
${data.userEmail ? `Email: ${data.userEmail}` : ''}
` : ''}

${data.statistics && options.includeStatistics ? `
Performance Statistics
-----------------------
Total Questions: ${data.statistics.totalQuestions}
Correct Answers: ${data.statistics.correctAnswers}
Incorrect Answers: ${data.statistics.incorrectAnswers}
${data.statistics.skippedAnswers !== undefined ? `Skipped: ${data.statistics.skippedAnswers}` : ''}
${data.statistics.averageTimePerQuestion ? `Avg. Time per Question: ${this.formatTime(data.statistics.averageTimePerQuestion)}` : ''}
` : ''}

${options.includeQuestions && data.questions && data.questions.length > 0 ? `
Questions Breakdown
-------------------
${data.questions.map((q, i) => `
Q${q.questionNumber}: ${q.question}
Your Answer: ${q.userAnswer} ${q.isCorrect ? '✓' : '✗'}
Correct Answer: ${q.correctAnswer}
${q.explanation ? `Explanation: ${q.explanation}` : ''}`).join('\n')}
` : ''}

---
Generated by Learnrithm - AI-Powered Learning Platform
    `.trim();

    return { subject, body };
  }

  /**
   * Prepare quiz result data from API response
   */
  prepareExportData(data: any): QuizResultExportData {
    return {
      quizId: data.id || data.quizId,
      quizTitle: data.quizTitle || data.title || 'Quiz',
      quizType: data.quizType || 'topic',
      topicName: data.topicName,
      courseName: data.courseName || 'Unknown Course',
      courseId: data.courseId || '',
      score: data.score || 0,
      totalQuestions: data.totalQuestions || 0,
      accuracy: data.accuracy || 0,
      percentage: data.percentage || data.accuracy || 0,
      timeSpent: data.timeSpent,
      timeSpentFormatted: data.timeSpent ? this.formatTime(data.timeSpent) : undefined,
      completedAt: data.completedAt || new Date().toISOString(),
      completedAtFormatted: data.completedAt ? this.formatDate(data.completedAt) : undefined,
      userName: data.userName,
      userEmail: data.userEmail,
      userId: data.userId,
      questions: data.questions?.map((q: any, index: number) => ({
        id: q.id,
        questionNumber: index + 1,
        question: q.question || q.text,
        userAnswer: q.userAnswer || q.selectedAnswer,
        correctAnswer: q.correctAnswer || q.answer,
        isCorrect: q.isCorrect ?? q.correct,
        explanation: q.explanation,
        difficulty: q.difficulty,
        timeSpent: q.timeSpent,
      })),
      statistics: data.statistics ? {
        totalQuestions: data.statistics.totalQuestions,
        correctAnswers: data.statistics.correctAnswers,
        incorrectAnswers: data.statistics.incorrectAnswers,
        skippedAnswers: data.statistics.skippedAnswers,
        averageTimePerQuestion: data.statistics.averageTimePerQuestion,
        accuracyByDifficulty: data.statistics.accuracyByDifficulty,
      } : this.calculateStatistics(data.questions, data.score, data.totalQuestions),
    };
  }

  /**
   * Prepare certificate data from quiz result
   */
  prepareCertificateData(data: any): QuizCertificateData {
    return {
      userName: data.userName || 'Student',
      courseName: data.courseName || 'Course',
      quizTitle: data.quizTitle || data.title || 'Quiz',
      score: data.score || 0,
      totalQuestions: data.totalQuestions || 0,
      percentage: data.percentage || data.accuracy || 0,
      completedAt: data.completedAt || new Date().toISOString(),
      certificateId: this.generateCertificateId(data.id || data.quizId),
    };
  }

  /**
   * Calculate statistics from questions
   */
  private calculateStatistics(questions: any[] | undefined, score: number, total: number): any {
    if (!questions) return undefined;

    const correct = questions.filter((q) => q.isCorrect ?? q.correct).length;
    const incorrect = questions.filter((q) => !(q.isCorrect ?? q.correct)).length;
    const totalQuestions = questions.length;

    return {
      totalQuestions,
      correctAnswers: correct,
      incorrectAnswers: incorrect,
    };
  }

  /**
   * Generate unique certificate ID
   */
  private generateCertificateId(quizId: string): string {
    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(2, 8).toUpperCase();
    return `CERT-${quizId.substring(0, 8).toUpperCase()}-${timestamp}-${random}`;
  }

  /**
   * Format time in seconds to readable string
   */
  private formatTime(seconds: number): string {
    const minutes = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return minutes > 0 ? `${minutes}m ${secs}s` : `${secs}s`;
  }

  /**
   * Format date string
   */
  private formatDate(dateString: string): string {
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return dateString;
    }
  }

  /**
   * Export quiz results to JSON
   */
  async exportToJSON(
    data: QuizResultExportData,
    options: QuizExportOptions = {}
  ): Promise<QuizExportResult> {
    try {
      const json = this.generateJSONContent(data, options);

      // Create a temporary file path
      const timestamp = Date.now();
      const sanitizedTitle = data.quizTitle.replace(/[^a-z0-9]/gi, '_').toLowerCase();
      const filename = `quiz_${sanitizedTitle}_${timestamp}.json`;
      const fileUri = `${FileSystem.Paths.document.uri}${filename}`;

      // Write JSON content to file
      await FileSystem.writeAsStringAsync(fileUri, json);

      // Share the file if sharing is available
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(fileUri, {
          mimeType: 'application/json',
          dialogTitle: `Export Quiz Results: ${data.quizTitle}`,
        });
      }

      return {
        success: true,
        uri: fileUri,
        method: 'json',
      };
    } catch (error: any) {
      return {
        success: false,
        error: error.message || 'Failed to export JSON',
        method: 'json',
      };
    }
  }

  /**
   * Generate JSON content for export
   */
  private generateJSONContent(data: QuizResultExportData, options: QuizExportOptions): string {
    const {
      includeQuestions = true,
      includeStatistics = true,
      includeTimestamp = true,
      includeUserInfo = true,
    } = options;

    const jsonContent: any = {
      version: '1.0',
      exportDate: includeTimestamp ? new Date().toISOString() : undefined,
      quiz: {
        id: data.quizId,
        title: data.quizTitle,
        type: data.quizType,
        courseName: data.courseName,
        courseId: data.courseId,
        topicName: data.topicName,
      },
      results: {
        score: data.score,
        totalQuestions: data.totalQuestions,
        accuracy: data.accuracy,
        percentage: data.percentage,
        timeSpent: data.timeSpent,
        timeSpentFormatted: data.timeSpentFormatted,
        completedAt: data.completedAt,
        completedAtFormatted: data.completedAtFormatted,
      },
      user: includeUserInfo ? {
        name: data.userName,
        email: data.userEmail,
        id: data.userId,
      } : undefined,
    };

    if (includeStatistics && data.statistics) {
      jsonContent.statistics = {
        totalQuestions: data.statistics.totalQuestions,
        correctAnswers: data.statistics.correctAnswers,
        incorrectAnswers: data.statistics.incorrectAnswers,
        skippedAnswers: data.statistics.skippedAnswers,
        averageTimePerQuestion: data.statistics.averageTimePerQuestion,
        accuracyByDifficulty: data.statistics.accuracyByDifficulty,
      };
    }

    if (includeQuestions && data.questions && data.questions.length > 0) {
      jsonContent.questions = data.questions.map((q) => ({
        id: q.id,
        number: q.questionNumber,
        question: q.question,
        userAnswer: q.userAnswer,
        correctAnswer: q.correctAnswer,
        isCorrect: q.isCorrect,
        explanation: q.explanation,
        difficulty: q.difficulty,
        timeSpent: q.timeSpent,
      }));
    }

    // Remove undefined values
    const cleanContent = JSON.parse(JSON.stringify(jsonContent, (key, value) => {
      return value === undefined ? null : value;
    }));

    return JSON.stringify(cleanContent, null, 2);
  }

  /**
   * Escape HTML to prevent XSS
   */
  private escapeHtml(text: string): string {
    const map: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#039;',
    };
    return text.replace(/[&<>"']/g, (m) => map[m]);
  }
}

// Export both class and singleton instance
export { QuizResultExportUtils };
export const quizResultExportUtils = new QuizResultExportUtils();
export default quizResultExportUtils;