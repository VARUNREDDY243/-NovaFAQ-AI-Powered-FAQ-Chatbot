import { jsPDF } from 'jspdf';
import type { ChatMessage } from '../types/chat';

const PROJECT_NAME = 'AI FAQ Assistant — NovaFAQ';

function buildSafeFilename(extension: 'txt' | 'pdf'): string {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const hh = String(now.getHours()).padStart(2, '0');
  const min = String(now.getMinutes()).padStart(2, '0');
  return `ai-faq-chat-${yyyy}-${mm}-${dd}-${hh}${min}.${extension}`;
}

function formatReadableDate(isoString?: string): string {
  const date = isoString ? new Date(isoString) : new Date();
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getExportableMessages(messages: ChatMessage[]): ChatMessage[] {
  return messages.filter((m) => !m.isWelcome);
}

export function exportChatAsTxt(messages: ChatMessage[], conversationTitle?: string): string {
  const items = getExportableMessages(messages);
  const exportedAt = formatReadableDate();
  const title = conversationTitle?.trim() || 'FAQ Chat Session';

  const lines: string[] = [
    '============================================================',
    `PROJECT: ${PROJECT_NAME}`,
    `CONVERSATION: ${title}`,
    `EXPORTED: ${exportedAt}`,
    `TOTAL MESSAGES: ${items.length}`,
    '============================================================',
    '',
  ];

  for (const msg of items) {
    const time = formatReadableDate(msg.timestamp);
    const speaker = msg.sender === 'user' ? 'USER' : 'AI ASSISTANT';
    lines.push(`[${time}] ${speaker}:`);
    lines.push(msg.text);
    if (msg.sender === 'bot' && typeof msg.similarity === 'number') {
      const pct = Math.round(msg.similarity * 100);
      const cat = msg.category ? ` | Category: ${msg.category}` : '';
      lines.push(`  (Cosine Similarity: ${pct}%${cat})`);
    }
    lines.push('');
  }

  const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
  const filename = buildSafeFilename('txt');
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);

  return filename;
}

export function exportChatAsPdf(messages: ChatMessage[], conversationTitle?: string): string {
  const items = getExportableMessages(messages);
  const exportedAt = formatReadableDate();
  const title = conversationTitle?.trim() || 'FAQ Chat Session';

  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 44;
  const maxWidth = pageWidth - marginX * 2;
  let y = 48;

  const ensureSpace = (neededHeight: number) => {
    if (y + neededHeight > pageHeight - 50) {
      doc.addPage();
      y = 48;
    }
  };

  // Title Header Block
  doc.setFillColor(18, 26, 56);
  doc.roundedRect(marginX, y - 18, maxWidth, 74, 8, 8, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(PROJECT_NAME, marginX + 16, y + 6);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(199, 210, 254);
  const safeTitle = title.length > 78 ? `${title.slice(0, 75)}...` : title;
  doc.text(`Conversation: ${safeTitle}`, marginX + 16, y + 25);
  doc.text(`Date: ${exportedAt}   |   Messages: ${items.length}`, marginX + 16, y + 41);

  y += 82;

  for (const msg of items) {
    const isUser = msg.sender === 'user';
    const time = formatReadableDate(msg.timestamp);
    const label = isUser ? `User  •  ${time}` : `AI Assistant  •  ${time}`;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    const wrappedText = doc.splitTextToSize(msg.text, maxWidth - 20) as string[];
    const blockHeight = 24 + wrappedText.length * 14 + (msg.sender === 'bot' ? 16 : 6);
    ensureSpace(blockHeight + 12);

    if (isUser) {
      doc.setTextColor(79, 70, 229);
    } else {
      doc.setTextColor(37, 99, 235);
    }
    doc.text(label, marginX, y);
    y += 14;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10.5);
    doc.setTextColor(30, 41, 59);
    for (const line of wrappedText) {
      ensureSpace(16);
      doc.text(line, marginX + 6, y);
      y += 14;
    }

    if (!isUser && typeof msg.similarity === 'number') {
      const pct = Math.round(msg.similarity * 100);
      const metaLine = msg.category
        ? `Category: ${msg.category}   |   Cosine Similarity: ${pct}%`
        : `Cosine Similarity: ${pct}%`;
      doc.setFontSize(9);
      doc.setTextColor(100, 116, 139);
      doc.text(metaLine, marginX + 6, y + 2);
      y += 14;
    }

    // Subtle divider
    doc.setDrawColor(226, 232, 240);
    doc.line(marginX, y + 4, pageWidth - marginX, y + 4);
    y += 18;
  }

  const filename = buildSafeFilename('pdf');
  doc.save(filename);
  return filename;
}
