import { jsPDF } from 'jspdf';
import type { CalculationRecord, ProjectExportBundle } from '../types/math';

export function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportProjectJson(bundle: ProjectExportBundle, filename = 'mathsphere-project.json') {
  downloadTextFile(filename, JSON.stringify(bundle, null, 2), 'application/json;charset=utf-8');
}

export function exportCalculationsAsText(records: CalculationRecord[], title = 'MathSphere Calculation Report') {
  const lines: string[] = [
    title,
    `Exported: ${new Date().toLocaleString()}`,
    '='.repeat(60),
    '',
  ];

  records.forEach((rec, index) => {
    lines.push(`${index + 1}. ${rec.title} [${rec.module.toUpperCase()}]`);
    lines.push(`   Expression: ${rec.expression}`);
    lines.push(`   Result:     ${rec.result} (${rec.isExact ? 'Exact' : 'Numerical Approximation'})`);
    if (rec.steps && rec.steps.length > 0) {
      lines.push('   Steps:');
      rec.steps.forEach((s) => lines.push(`     - ${s}`));
    }
    lines.push(`   Timestamp:  ${new Date(rec.createdAt).toLocaleString()}`);
    lines.push('');
  });

  downloadTextFile('mathsphere-calculations.txt', lines.join('\n'));
}

export function exportCalculationsAsPDF(records: CalculationRecord[], title = 'MathSphere Calculation Report') {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const marginX = 48;
  const maxWidth = 500;
  let y = 56;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(79, 70, 229);
  doc.text(title, marginX, y);
  y += 20;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(100, 116, 139);
  doc.text(`Generated ${new Date().toLocaleString()} · ${records.length} record(s)`, marginX, y);
  y += 24;

  doc.setDrawColor(226, 232, 240);
  doc.line(marginX, y, marginX + maxWidth, y);
  y += 20;

  records.forEach((rec, idx) => {
    if (y > 740) {
      doc.addPage();
      y = 56;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text(`${idx + 1}. ${rec.title} (${rec.module})`, marginX, y);
    y += 16;

    doc.setFont('courier', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(51, 65, 85);
    const exprLines = doc.splitTextToSize(`Expr: ${rec.expression}`, maxWidth);
    doc.text(exprLines, marginX + 10, y);
    y += exprLines.length * 13 + 4;

    doc.setFont('courier', 'bold');
    doc.setTextColor(109, 40, 217);
    const resLines = doc.splitTextToSize(
      `Result: ${rec.result} [${rec.isExact ? 'Exact' : 'Numerical'}]`,
      maxWidth
    );
    doc.text(resLines, marginX + 10, y);
    y += resLines.length * 13 + 8;

    if (rec.steps && rec.steps.length > 0) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(71, 85, 105);
      rec.steps.slice(0, 4).forEach((step) => {
        if (y > 760) {
          doc.addPage();
          y = 56;
        }
        const sLines = doc.splitTextToSize(`• ${step}`, maxWidth - 20);
        doc.text(sLines, marginX + 18, y);
        y += sLines.length * 12;
      });
      y += 6;
    }

    doc.setDrawColor(241, 245, 249);
    doc.line(marginX, y, marginX + maxWidth, y);
    y += 16;
  });

  doc.save('mathsphere-calculations.pdf');
}
