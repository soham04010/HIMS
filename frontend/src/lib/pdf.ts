import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Appointment, Bill, Consultation, Discharge } from '@/lib/types';

export function downloadBillPdf(bill: Bill) {
  const doc = new jsPDF();

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 30, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.text('ArogyaCare HIMS — Hospital Invoice', 14, 15);
  doc.setFontSize(10);
  doc.setTextColor(45, 212, 191);
  doc.text(`Bill #: ${bill.billNumber}   |   Status: ${bill.paymentStatus}`, 14, 23);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10);
  doc.text(`Patient: ${bill.patient?.fullName || 'N/A'} (${bill.patient?.uhid || ''})`, 14, 40);
  doc.text(`Phone: ${bill.patient?.phone || 'N/A'}`, 14, 46);
  doc.text(`Date: ${new Date(bill.createdAt).toLocaleDateString('en-IN')}`, 140, 40);
  if (bill.admission?.bed) {
    doc.text(
      `Ward/Bed: ${bill.admission.bed.wardName} (${bill.admission.bed.bedNumber})`,
      140,
      46
    );
  }

  autoTable(doc, {
    startY: 54,
    head: [['Category', 'Description', 'Qty', 'Unit Price (INR)', 'Total (INR)']],
    body: (bill.items || []).map((item) => [
      item.category,
      item.description,
      String(item.quantity),
      item.unitPrice.toFixed(2),
      item.total.toFixed(2),
    ]),
    headStyles: { fillColor: [15, 23, 42] },
  });

  const finalY = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 110;
  doc.setFontSize(10);
  doc.text(`Subtotal: INR ${bill.subtotal.toFixed(2)}`, 135, finalY + 12);
  doc.text(`Discount: INR ${bill.discount.toFixed(2)}`, 135, finalY + 18);
  doc.text(`Tax (${bill.taxPercent}%): INR ${bill.taxAmount.toFixed(2)}`, 135, finalY + 24);
  doc.setFontSize(12);
  doc.text(`Grand Total: INR ${bill.grandTotal.toFixed(2)}`, 135, finalY + 32);
  doc.text(`Paid: INR ${bill.paidAmount.toFixed(2)}`, 135, finalY + 39);
  doc.text(`Balance Due: INR ${bill.balance.toFixed(2)}`, 135, finalY + 46);

  doc.save(`${bill.billNumber}.pdf`);
}

export function downloadDischargePdf(discharge: Discharge) {
  const doc = new jsPDF();
  const patient = discharge.admission?.patient;
  const doctor = discharge.admission?.doctor;
  const bed = discharge.admission?.bed;

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 30, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.text('ArogyaCare HIMS — Discharge Summary', 14, 15);
  doc.setFontSize(10);
  doc.setTextColor(45, 212, 191);
  doc.text(`Status: ${discharge.finalStatus}`, 14, 23);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10);
  doc.text(`Patient: ${patient?.fullName || 'N/A'} (${patient?.uhid || ''})`, 14, 42);
  doc.text(`Age/Gender: ${patient?.age ?? '-'} / ${patient?.gender || '-'}`, 14, 48);
  doc.text(`Attending Doctor: ${doctor?.name || 'N/A'} (${doctor?.department || ''})`, 14, 54);
  doc.text(`Ward / Bed: ${bed ? `${bed.wardName} / ${bed.bedNumber}` : 'N/A'}`, 14, 60);
  doc.text(
    `Admitted: ${discharge.admission?.admittedAt ? new Date(discharge.admission.admittedAt).toLocaleString('en-IN') : 'N/A'}`,
    14,
    66
  );
  doc.text(`Discharged: ${new Date(discharge.dischargeAt).toLocaleString('en-IN')}`, 14, 72);

  doc.setFontSize(12);
  doc.text('Final Diagnosis', 14, 86);
  doc.setFontSize(10);
  doc.text(doc.splitTextToSize(discharge.finalDiagnosis, 180), 14, 93);

  doc.setFontSize(12);
  doc.text('Clinical Summary', 14, 114);
  doc.setFontSize(10);
  doc.text(doc.splitTextToSize(discharge.summary, 180), 14, 121);

  doc.setFontSize(12);
  doc.text('Discharge Advice & Follow-Up', 14, 155);
  doc.setFontSize(10);
  doc.text(doc.splitTextToSize(discharge.advice, 180), 14, 162);
  if (discharge.followUpDate) {
    doc.text(
      `Follow-up Date: ${new Date(discharge.followUpDate).toLocaleDateString('en-IN')}`,
      14,
      188
    );
  }
  if (discharge.adminOverride) {
    doc.setTextColor(180, 83, 9);
    doc.text(`Admin Override Applied: ${discharge.overrideReason || ''}`, 14, 198);
  }

  doc.save(`Discharge-${patient?.uhid || discharge.id}.pdf`);
}

export function downloadPrescriptionPdf(appointment: Appointment, consultation: Consultation) {
  const doc = new jsPDF();
  const patient = appointment.patient;
  const doctor = appointment.doctor;

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 30, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.text('ArogyaCare HIMS — OPD Prescription', 14, 15);
  doc.setFontSize(10);
  doc.setTextColor(45, 212, 191);
  doc.text(
    `${doctor?.name || 'Doctor'} (${doctor?.department || ''})   |   Date: ${appointment.appointmentDate}`,
    14,
    23
  );

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10);
  doc.text(`Patient: ${patient?.fullName || 'N/A'} (${patient?.uhid || ''})`, 14, 40);
  doc.text(`Age/Gender: ${patient?.age ?? '-'} / ${patient?.gender || '-'}`, 14, 46);
  if (consultation.vitals) {
    const v = consultation.vitals;
    doc.text(
      `Vitals: BP ${v.bp || '-'} | Pulse ${v.pulse || '-'} | Temp ${v.temp || '-'} | SpO2 ${v.spo2 || '-'}`,
      14,
      52
    );
  }

  doc.setFontSize(11);
  doc.text(`Diagnosis: ${consultation.diagnosis}`, 14, 62);
  doc.setFontSize(10);
  doc.text(`Symptoms: ${consultation.symptoms}`, 14, 69);

  autoTable(doc, {
    startY: 77,
    head: [['Medicine', 'Dosage', 'Frequency', 'Duration', 'Instructions']],
    body: (consultation.prescription || []).map((item) => [
      item.medicine,
      item.dosage,
      item.frequency,
      item.duration,
      item.instructions || '—',
    ]),
    headStyles: { fillColor: [15, 23, 42] },
  });

  const finalY = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 125;
  doc.setFontSize(10);
  doc.text('Advice & Follow-Up:', 14, finalY + 12);
  doc.text(doc.splitTextToSize(consultation.advice || 'Follow up as advised.', 180), 14, finalY + 18);

  doc.save(`Rx-${patient?.uhid || appointment.id}.pdf`);
}
