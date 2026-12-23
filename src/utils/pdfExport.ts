import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Expense, Group, Member, Settlement } from '../types';
import { calculateNetBalances, simplifyDebts } from './debtSimplification';

/**
 * Formats currency amounts using ASCII/Latin-1 safe prefix strings so standard
 * PDF Helvetica fonts render cleanly without missing glyphs (e.g. ₹ -> INR).
 */
function formatPdfMoney(amount: number, currencySymbol = '$'): string {
  const safeMap: Record<string, string> = {
    '$': '$',
    '€': 'EUR ',
    '£': 'GBP ',
    '₹': 'INR ',
    '¥': 'JPY ',
    '₩': 'KRW ',
    '฿': 'THB ',
    '₱': 'PHP ',
    '₫': 'VND ',
    'CHF': 'CHF ',
    'C$': 'CAD ',
    'A$': 'AUD ',
    'S$': 'SGD ',
  };
  const prefix = safeMap[currencySymbol] ?? (/^[\x20-\x7E]+$/.test(currencySymbol) ? currencySymbol : '$');
  const abs = Math.abs(amount);
  const formatted = abs.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return amount < -0.005 ? `-${prefix}${formatted}` : `${prefix}${formatted}`;
}

function formatPdfSignedMoney(amount: number, currencySymbol = '$'): string {
  if (amount > 0.005) return `+${formatPdfMoney(amount, currencySymbol)}`;
  if (amount < -0.005) return formatPdfMoney(amount, currencySymbol);
  return formatPdfMoney(0, currencySymbol);
}

function formatDateLabel(raw?: string): string {
  if (!raw) return '-';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return raw;
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function slugifyFileName(value: string): string {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'group'
  );
}

export interface ExportGroupPdfParams {
  group: Group;
  expenses: Expense[];
  settlements: Settlement[];
  resolveMemberName?: (memberId: string) => string;
}

export function exportGroupLedgerPdf({
  group,
  expenses,
  settlements,
  resolveMemberName,
}: ExportGroupPdfParams): string {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 40;
  const contentWidth = pageWidth - marginX * 2;
  const currency = group.currency || '$';

  const memberMap = new Map<string, Member>(group.members.map((m) => [m.id, m]));
  const nameOf = (id: string) =>
    memberMap.get(id)?.name || resolveMemberName?.(id) || 'Member';

  const sortedExpenses = [...expenses].sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
  );
  const sortedSettlements = [...settlements].sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
  );

  const netBalances = calculateNetBalances(group.members, sortedExpenses, sortedSettlements);
  const { simplifiedDebts } = simplifyDebts(group.members, sortedExpenses, sortedSettlements);

  // Per-member paid & share breakdown
  const paidByMember: Record<string, number> = {};
  const shareByMember: Record<string, number> = {};
  for (const m of group.members) {
    paidByMember[m.id] = 0;
    shareByMember[m.id] = 0;
  }
  for (const exp of sortedExpenses) {
    if (exp.multiplePayers && exp.multiplePayers.length > 0) {
      for (const p of exp.multiplePayers) {
        paidByMember[p.memberId] = (paidByMember[p.memberId] || 0) + p.amount;
      }
    } else if (exp.payerId) {
      paidByMember[exp.payerId] = (paidByMember[exp.payerId] || 0) + exp.amount;
    }
    for (const split of exp.splits || []) {
      shareByMember[split.memberId] = (shareByMember[split.memberId] || 0) + split.amount;
    }
  }

  const totalSpend = sortedExpenses.reduce((sum, e) => sum + e.amount, 0);
  const totalSettled = sortedSettlements.reduce((sum, s) => sum + s.amount, 0);
  const generatedDate = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  // ------------------------------------------------------------------
  // 1. Executive Header Band
  // ------------------------------------------------------------------
  doc.setFillColor(13, 122, 114); // Refined FareShare jewel teal (#0d7a72)
  doc.rect(0, 0, pageWidth, 88, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('FARESHARE  ·  GROUP LEDGER & BALANCE REPORT', marginX, 30);

  doc.setFontSize(21);
  doc.text(group.name, marginX, 56);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(220, 245, 242);
  const metaParts = [
    group.category ? `Category: ${group.category}` : null,
    `${group.members.length} Members`,
    `Generated ${generatedDate}`,
  ].filter(Boolean);
  doc.text(metaParts.join('   ·   '), marginX, 74);

  // ------------------------------------------------------------------
  // 2. KPI Summary Strip (4 clean vector cards)
  // ------------------------------------------------------------------
  let cursorY = 108;
  const cardGap = 10;
  const cardWidth = (contentWidth - cardGap * 3) / 4;
  const cardHeight = 56;

  const kpis = [
    {
      label: 'TOTAL GROUP SPEND',
      value: formatPdfMoney(totalSpend, currency),
      sub: `${sortedExpenses.length} expense${sortedExpenses.length === 1 ? '' : 's'}`,
    },
    {
      label: 'RECORDED PAYMENTS',
      value: formatPdfMoney(totalSettled, currency),
      sub: `${sortedSettlements.length} settlement${sortedSettlements.length === 1 ? '' : 's'}`,
    },
    {
      label: 'PENDING TRANSFERS',
      value: `${simplifiedDebts.length}`,
      sub: simplifiedDebts.length === 0 ? 'All settled up' : 'Optimized transfers',
    },
    group.budgetGoal
      ? {
          label: 'BUDGET USAGE',
          value: `${Math.round((totalSpend / group.budgetGoal) * 100)}%`,
          sub: `of ${formatPdfMoney(group.budgetGoal, currency)}`,
        }
      : {
          label: 'AVG PER MEMBER',
          value: formatPdfMoney(
            group.members.length > 0 ? totalSpend / group.members.length : 0,
            currency
          ),
          sub: `${group.members.length} active members`,
        },
  ];

  kpis.forEach((kpi, idx) => {
    const x = marginX + idx * (cardWidth + cardGap);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.75);
    doc.roundedRect(x, cursorY, cardWidth, cardHeight, 6, 6, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text(kpi.label, x + 10, cursorY + 16);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(15, 23, 42);
    doc.text(kpi.value, x + 10, cursorY + 34);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(kpi.sub, x + 10, cursorY + 47);
  });

  cursorY += cardHeight + 24;

  // Helper for consistent section headings
  const drawSectionHeading = (title: string, subtitle?: string) => {
    if (cursorY > pageHeight - 110) {
      doc.addPage();
      cursorY = 48;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text(title, marginX, cursorY);
    if (subtitle) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(100, 116, 139);
      doc.text(subtitle, marginX, cursorY + 13);
      cursorY += 22;
    } else {
      cursorY += 12;
    }
  };

  // ------------------------------------------------------------------
  // 3. Member Balance Summary Table
  // ------------------------------------------------------------------
  drawSectionHeading(
    'Member Balance Summary',
    'Net position after all shared expenses and recorded settlements.'
  );

  const memberRows = group.members.map((m) => {
    const paid = paidByMember[m.id] || 0;
    const share = shareByMember[m.id] || 0;
    const net = netBalances[m.id] || 0;
    const status = net > 0.01 ? 'Owed' : net < -0.01 ? 'Owes' : 'Settled';
    const contact = m.email || m.phone || '-';
    return [
      m.name,
      contact,
      formatPdfMoney(paid, currency),
      formatPdfMoney(share, currency),
      formatPdfSignedMoney(net, currency),
      status,
    ];
  });

  autoTable(doc, {
    startY: cursorY,
    margin: { left: marginX, right: marginX },
    head: [['Member', 'Contact', 'Paid', 'Share', 'Net Balance', 'Status']],
    body: memberRows,
    theme: 'grid',
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5,
      cellPadding: 7,
    },
    styles: {
      font: 'helvetica',
      fontSize: 8.5,
      cellPadding: 6.5,
      textColor: [30, 41, 59],
      lineColor: [226, 232, 240],
      lineWidth: 0.5,
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles: {
      2: { halign: 'right' },
      3: { halign: 'right' },
      4: { halign: 'right', fontStyle: 'bold' },
      5: { halign: 'center' },
    },
    didParseCell: (hookData) => {
      if (hookData.section === 'body' && hookData.column.index === 4) {
        const text = String(hookData.cell.raw || '');
        if (text.startsWith('+')) {
          hookData.cell.styles.textColor = [4, 120, 87]; // Emerald
        } else if (text.startsWith('-')) {
          hookData.cell.styles.textColor = [190, 18, 60]; // Rose
        }
      }
    },
  });

  cursorY = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || cursorY) + 24;

  // ------------------------------------------------------------------
  // 4. Suggested Settlements (Simplified Debts)
  // ------------------------------------------------------------------
  drawSectionHeading(
    'Suggested Settlements',
    'Minimum number of transfers required to settle all group balances.'
  );

  if (simplifiedDebts.length === 0) {
    doc.setFillColor(236, 253, 245);
    doc.setDrawColor(167, 243, 208);
    doc.roundedRect(marginX, cursorY, contentWidth, 30, 5, 5, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(4, 120, 87);
    doc.text('All members are completely settled up. No transfers are needed.', marginX + 12, cursorY + 19);
    cursorY += 46;
  } else {
    autoTable(doc, {
      startY: cursorY,
      margin: { left: marginX, right: marginX },
      head: [['From (Debtor)', 'To (Creditor)', 'Amount to Transfer']],
      body: simplifiedDebts.map((d) => [
        d.from.name,
        d.to.name,
        formatPdfMoney(d.amount, currency),
      ]),
      theme: 'grid',
      headStyles: {
        fillColor: [13, 122, 114],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 8.5,
        cellPadding: 7,
      },
      styles: {
        font: 'helvetica',
        fontSize: 8.5,
        cellPadding: 6.5,
        textColor: [30, 41, 59],
        lineColor: [226, 232, 240],
        lineWidth: 0.5,
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252],
      },
      columnStyles: {
        2: { halign: 'right', fontStyle: 'bold', textColor: [13, 122, 114] },
      },
    });
    cursorY = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || cursorY) + 24;
  }

  // ------------------------------------------------------------------
  // 5. Complete Expense Ledger
  // ------------------------------------------------------------------
  drawSectionHeading(
    'Expense Ledger',
    `${sortedExpenses.length} recorded group expense${sortedExpenses.length === 1 ? '' : 's'}, newest first.`
  );

  if (sortedExpenses.length === 0) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.text('No expenses have been recorded in this group yet.', marginX, cursorY + 10);
    cursorY += 28;
  } else {
    const expenseRows = sortedExpenses.map((exp) => {
      const splitCount = exp.splits?.filter((s) => s.amount > 0).length || 0;
      const splitSummary = `${exp.splitType} (${splitCount})`;
      const titleLine = exp.notes ? `${exp.title}\n${exp.notes}` : exp.title;
      return [
        formatDateLabel(exp.date),
        titleLine,
        exp.category,
        nameOf(exp.payerId),
        splitSummary,
        formatPdfMoney(exp.amount, exp.currency || currency),
      ];
    });

    autoTable(doc, {
      startY: cursorY,
      margin: { left: marginX, right: marginX },
      head: [['Date', 'Expense & Notes', 'Category', 'Paid By', 'Split', 'Amount']],
      body: expenseRows,
      foot: [['', 'Total Group Expenses', '', '', '', formatPdfMoney(totalSpend, currency)]],
      theme: 'grid',
      headStyles: {
        fillColor: [15, 23, 42],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 8.5,
        cellPadding: 7,
      },
      footStyles: {
        fillColor: [241, 245, 249],
        textColor: [15, 23, 42],
        fontStyle: 'bold',
        fontSize: 9,
        cellPadding: 7,
      },
      styles: {
        font: 'helvetica',
        fontSize: 8.2,
        cellPadding: 6,
        textColor: [30, 41, 59],
        lineColor: [226, 232, 240],
        lineWidth: 0.5,
        overflow: 'linebreak',
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252],
      },
      columnStyles: {
        0: { cellWidth: 68 },
        1: { cellWidth: 165 },
        2: { cellWidth: 74 },
        3: { cellWidth: 72 },
        4: { cellWidth: 62 },
        5: { halign: 'right', fontStyle: 'bold' },
      },
    });
    cursorY = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || cursorY) + 24;
  }

  // ------------------------------------------------------------------
  // 6. Recorded Settlements History (if any)
  // ------------------------------------------------------------------
  if (sortedSettlements.length > 0) {
    drawSectionHeading(
      'Recorded Payments',
      `${sortedSettlements.length} payment${sortedSettlements.length === 1 ? '' : 's'} logged in this group.`
    );

    autoTable(doc, {
      startY: cursorY,
      margin: { left: marginX, right: marginX },
      head: [['Date', 'Paid By', 'Received By', 'Method', 'Notes', 'Amount']],
      body: sortedSettlements.map((s) => [
        formatDateLabel(s.date),
        nameOf(s.fromMemberId),
        nameOf(s.toMemberId),
        s.paymentMethod,
        s.notes || '-',
        formatPdfMoney(s.amount, s.currency || currency),
      ]),
      theme: 'grid',
      headStyles: {
        fillColor: [51, 65, 85],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 8.5,
        cellPadding: 7,
      },
      styles: {
        font: 'helvetica',
        fontSize: 8.2,
        cellPadding: 6,
        textColor: [30, 41, 59],
        lineColor: [226, 232, 240],
        lineWidth: 0.5,
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252],
      },
      columnStyles: {
        5: { halign: 'right', fontStyle: 'bold', textColor: [4, 120, 87] },
      },
    });
  }

  // ------------------------------------------------------------------
  // 7. Page Footers on Every Page
  // ------------------------------------------------------------------
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.5);
    doc.line(marginX, pageHeight - 36, pageWidth - marginX, pageHeight - 36);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `FareShare · ${group.name} · Generated ${generatedDate}`,
      marginX,
      pageHeight - 22
    );
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - marginX, pageHeight - 22, {
      align: 'right',
    });
  }

  const fileName = `fareshare-${slugifyFileName(group.name)}-report-${new Date().toISOString().split('T')[0]}.pdf`;
  doc.save(fileName);
  return fileName;
}
