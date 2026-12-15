const PDFDocument = require('pdfkit');
const dayjs = require('dayjs');

const formatINR = (amount) => `INR ${Number(amount || 0).toLocaleString('en-IN')}`;

const streamChallanPdf = (res, challan) => {
  const doc = new PDFDocument({ size: 'A4', margin: 45 });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="TrafficGuard-Challan-${challan.challanNumber}.pdf"`
  );
  doc.pipe(res);

  // Header Banner
  doc.rect(0, 0, doc.page.width, 95).fill('#0B1F3A');
  doc
    .fillColor('#FFFFFF')
    .fontSize(20)
    .font('Helvetica-Bold')
    .text('TRAFFICGUARD E-CHALLAN', 45, 28);
  doc
    .fontSize(10)
    .font('Helvetica')
    .fillColor('#CBD5E1')
    .text('Traffic Violation Registration, Fine & Challan Management Portal', 45, 55);
  doc
    .fillColor('#F59E0B')
    .font('Helvetica-Bold')
    .fontSize(11)
    .text(`STATUS: ${(challan.paymentStatus || 'UNPAID').toUpperCase()}`, 400, 40, {
      align: 'right',
    });

  doc.moveDown(3);
  doc.fillColor('#0F172A').fontSize(12).font('Helvetica-Bold').text('Challan Details', 45, 115);
  doc.moveTo(45, 132).lineTo(550, 132).strokeColor('#CBD5E1').stroke();

  const rows = [
    ['Challan Number', challan.challanNumber],
    ['Report Reference', challan.report?.reportNumber || 'N/A'],
    ['Vehicle Registration', challan.vehicleNumber],
    ['Vehicle Type', challan.vehicleType || 'N/A'],
    ['Violation Category', challan.violationCategory?.name || 'N/A'],
    ['Violation Date', dayjs(challan.violationDate).format('DD MMM YYYY')],
    ['Incident Location', challan.location || 'N/A'],
    ['Region / District', challan.region ? `${challan.region.name} (${challan.region.district})` : 'N/A'],
    ['Issued By', challan.issuedBy ? `${challan.issuedBy.name} (${challan.issuedBy.badgeNumber || 'Officer'})` : 'Traffic Officer'],
    ['Issue Date', dayjs(challan.issueDate).format('DD MMM YYYY')],
    ['Due Date', dayjs(challan.dueDate).format('DD MMM YYYY')],
    ['Citizen Name', challan.citizen?.name || 'N/A'],
  ];

  let y = 145;
  rows.forEach(([label, val]) => {
    doc.font('Helvetica-Bold').fontSize(10).fillColor('#475569').text(label, 45, y, { width: 170 });
    doc.font('Helvetica').fontSize(10).fillColor('#0F172A').text(String(val), 220, y, { width: 325 });
    y += 20;
  });

  // Fee Breakdown Box
  y += 10;
  doc.rect(45, y, 505, 95).fillAndStroke('#F8FAFC', '#CBD5E1');
  doc.fillColor('#0B1F3A').font('Helvetica-Bold').fontSize(11).text('Fine & Penalty Breakdown', 60, y + 12);
  doc.font('Helvetica').fontSize(10).fillColor('#334155');
  doc.text(`Base Fine Amount:`, 60, y + 34);
  doc.text(formatINR(challan.fineAmount), 400, y + 34, { align: 'right', width: 130 });
  doc.text(`Applicable Late Fee (${challan.daysOverdue || 0} overdue days):`, 60, y + 52);
  doc.text(formatINR(challan.lateFee), 400, y + 52, { align: 'right', width: 130 });
  doc.font('Helvetica-Bold').fontSize(12).fillColor('#0B1F3A');
  doc.text(`Total Payable Amount:`, 60, y + 72);
  doc.text(formatINR(challan.totalPayable), 400, y + 72, { align: 'right', width: 130 });

  doc
    .font('Helvetica-Oblique')
    .fontSize(8.5)
    .fillColor('#64748B')
    .text(
      'Note: Fine amounts are generated from administrator-configured sample/demonstration schedules. ' +
        'For disputes or payment verification, quote the Challan Number above.',
      45,
      y + 115,
      { width: 505 }
    );

  doc.end();
};

const streamPaymentReceiptPdf = (res, payment) => {
  const doc = new PDFDocument({ size: 'A4', margin: 45 });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="TrafficGuard-Receipt-${payment.receiptNumber}.pdf"`
  );
  doc.pipe(res);

  doc.rect(0, 0, doc.page.width, 95).fill('#0B1F3A');
  doc
    .fillColor('#FFFFFF')
    .fontSize(20)
    .font('Helvetica-Bold')
    .text('TRAFFICGUARD PAYMENT RECEIPT', 45, 28);
  doc
    .fontSize(10)
    .font('Helvetica')
    .fillColor('#CBD5E1')
    .text('Official Electronic Challan Payment Confirmation', 45, 55);
  doc
    .fillColor('#34D399')
    .font('Helvetica-Bold')
    .fontSize(11)
    .text(`PAYMENT ${(payment.status || '').toUpperCase()}`, 400, 40, { align: 'right' });

  doc.fillColor('#0F172A').fontSize(12).font('Helvetica-Bold').text('Transaction Summary', 45, 118);
  doc.moveTo(45, 135).lineTo(550, 135).strokeColor('#CBD5E1').stroke();

  const rows = [
    ['Receipt Number', payment.receiptNumber],
    ['Transaction ID', payment.transactionId],
    ['Payment Gateway', payment.gateway || 'Razorpay Test Mode'],
    ['Razorpay Order ID', payment.razorpayOrderId || 'N/A'],
    ['Razorpay Payment ID', payment.razorpayPaymentId || 'N/A'],
    ['Challan Number', payment.challan?.challanNumber || 'N/A'],
    ['Vehicle Number', payment.challan?.vehicleNumber || 'N/A'],
    ['Violation Category', payment.challan?.violationCategory?.name || 'N/A'],
    ['Citizen Name', payment.citizen?.name || 'N/A'],
    ['Payment Method', payment.paymentMethod],
    ['Paid On', dayjs(payment.paidAt || payment.createdAt).format('DD MMM YYYY, hh:mm A')],
  ];

  let y = 148;
  rows.forEach(([label, val]) => {
    doc.font('Helvetica-Bold').fontSize(10).fillColor('#475569').text(label, 45, y, { width: 170 });
    doc.font('Helvetica').fontSize(10).fillColor('#0F172A').text(String(val), 220, y, { width: 325 });
    y += 20;
  });

  y += 12;
  doc.rect(45, y, 505, 85).fillAndStroke('#ECFDF5', '#10B981');
  doc.font('Helvetica').fontSize(10).fillColor('#065F46');
  doc.text('Base Fine:', 60, y + 16);
  doc.text(formatINR(payment.fineAmount), 400, y + 16, { align: 'right', width: 130 });
  doc.text('Late Fee:', 60, y + 34);
  doc.text(formatINR(payment.lateFee), 400, y + 34, { align: 'right', width: 130 });
  doc.font('Helvetica-Bold').fontSize(12);
  doc.text('Total Amount Paid:', 60, y + 55);
  doc.text(formatINR(payment.totalAmount), 400, y + 55, { align: 'right', width: 130 });

  doc
    .font('Helvetica-Oblique')
    .fontSize(8.5)
    .fillColor('#64748B')
    .text(
      'Generated electronically by TrafficGuard. No card numbers, CVV, or UPI PINs are stored on TrafficGuard servers.',
      45,
      y + 105,
      { width: 505 }
    );

  doc.end();
};

module.exports = { streamChallanPdf, streamPaymentReceiptPdf };
