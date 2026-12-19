import type { Invoice } from '@/src/types';
import {
  formatBillingMonth,
  formatCurrency,
  formatDate,
  getInvoiceStatusLabel,
} from '@/src/utils/format';

function escapeHtml(value: string | number | null | undefined): string {
  const raw = value === null || value === undefined ? '' : String(value);
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildInvoiceHtml(invoice: Invoice): string {
  const outstanding = Math.max(0, invoice.total_amount - invoice.paid_amount);
  const monthLabel = formatBillingMonth(invoice.billing_month);
  const rows = [
    ['Tiền thuê phòng', invoice.room_fee],
    ['Tiền điện', invoice.electric_fee],
    ['Tiền nước', invoice.water_fee],
    ['Phí dịch vụ', invoice.service_fee],
  ]
    .map(
      ([label, amount]) =>
        `<tr><td class="label">${escapeHtml(label)}</td><td class="amount">${escapeHtml(
          formatCurrency(Number(amount)),
        )}</td></tr>`,
    )
    .join('');

  return `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Hóa đơn ${escapeHtml(invoice.room_code || invoice.room_id)} - ${escapeHtml(invoice.billing_month)}</title>
<style>
  @page { size: A4; margin: 16mm; }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; }
  body {
    font-family: "Arial", "Times New Roman", "DejaVu Sans", sans-serif;
    color: #0f172a;
    font-size: 13px;
    line-height: 1.5;
    background: #ffffff;
  }
  .toolbar {
    max-width: 190mm;
    margin: 12px auto 0;
    padding: 10px 14px;
    border: 1px solid #cbd5e1;
    border-radius: 8px;
    background: #f8fafc;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    font-family: "Arial", sans-serif;
  }
  .toolbar button {
    border: 0;
    border-radius: 6px;
    background: #059669;
    color: #ffffff;
    padding: 8px 14px;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
  }
  .sheet { max-width: 190mm; margin: 16px auto; padding: 8px; }
  .header { display: flex; justify-content: space-between; gap: 24px; border-bottom: 2px solid #0f172a; padding-bottom: 12px; }
  .brand { font-size: 18px; font-weight: 700; letter-spacing: 0.02em; }
  .muted { color: #475569; font-size: 12px; }
  .title { margin-top: 18px; text-align: center; }
  .title h1 { margin: 0; font-size: 20px; letter-spacing: 0.04em; }
  .title p { margin: 4px 0 0; color: #475569; font-size: 12px; }
  .meta { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 24px; margin-top: 18px; }
  .meta div { display: flex; gap: 6px; }
  .meta span:first-child { color: #475569; min-width: 110px; }
  table { width: 100%; border-collapse: collapse; margin-top: 18px; }
  th, td { border: 1px solid #cbd5e1; padding: 8px 10px; }
  th { background: #f1f5f9; text-align: left; font-size: 12px; text-transform: uppercase; letter-spacing: 0.02em; }
  td.label { width: 70%; }
  td.amount { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
  tr.total td { font-weight: 700; background: #f8fafc; }
  .summary { margin-top: 14px; display: flex; justify-content: flex-end; }
  .summary table { width: 60%; margin-top: 0; }
  .signatures { display: grid; grid-template-columns: 1fr 1fr; gap: 32px; margin-top: 40px; text-align: center; }
  .signatures .line { margin-top: 70px; border-top: 1px dashed #94a3b8; padding-top: 8px; font-size: 12px; color: #475569; }
  .note { margin-top: 24px; font-size: 12px; color: #475569; }
  @media print {
    body { background: #ffffff; }
    .no-print { display: none !important; }
    .sheet { max-width: none; margin: 0; padding: 0; }
    th { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    tr.total td { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  }
</style>
</head>
<body>
  <div class="toolbar no-print">
    <span>Mẫu in hóa đơn sạch · Chọn "Save as PDF" trong hộp thoại in để xuất PDF.</span>
    <button type="button" onclick="window.print()">In ngay</button>
  </div>
  <div class="sheet">
    <div class="header">
      <div>
        <div class="brand">NHÀ TRỌ PRO</div>
        <div class="muted">${escapeHtml(invoice.building_name || 'Khu trọ')}</div>
      </div>
      <div style="text-align: right">
        <div class="muted">Mã hóa đơn</div>
        <div style="font-weight: 700">HD-${escapeHtml(invoice.id)}</div>
        <div class="muted">Ngày tạo: ${escapeHtml(formatDate(invoice.created_at))}</div>
      </div>
    </div>

    <div class="title">
      <h1>HÓA ĐƠN TIỀN THUÊ PHÒNG VÀ DỊCH VỤ</h1>
      <p>Kỳ thanh toán: ${escapeHtml(monthLabel)} (${escapeHtml(invoice.billing_month)})</p>
    </div>

    <div class="meta">
      <div><span>Phòng:</span><strong>${escapeHtml(invoice.room_code || invoice.room_id)}</strong></div>
      <div><span>Khu trọ:</span><strong>${escapeHtml(invoice.building_name || 'Khu trọ')}</strong></div>
      <div><span>Người thuê:</span><strong>${escapeHtml(invoice.tenant_name || '—')}</strong></div>
      <div><span>Hạn thanh toán:</span><strong>${escapeHtml(formatDate(invoice.due_date))}</strong></div>
      <div><span>Trạng thái:</span><strong>${escapeHtml(getInvoiceStatusLabel(invoice.status))}</strong></div>
      <div><span>Tài khoản:</span><strong>${escapeHtml(invoice.tenant_username || '—')}</strong></div>
    </div>

    <table>
      <thead>
        <tr><th>Khoản mục</th><th style="text-align: right">Số tiền</th></tr>
      </thead>
      <tbody>
        ${rows}
        <tr class="total">
          <td>Tổng cộng</td>
          <td class="amount">${escapeHtml(formatCurrency(invoice.total_amount))}</td>
        </tr>
      </tbody>
    </table>

    <div class="summary">
      <table>
        <tbody>
          <tr><td>Đã thanh toán</td><td class="amount">${escapeHtml(formatCurrency(invoice.paid_amount))}</td></tr>
          <tr><td>Còn phải thu</td><td class="amount">${escapeHtml(formatCurrency(outstanding))}</td></tr>
        </tbody>
      </table>
    </div>

    <div class="signatures">
      <div>
        <strong>Chủ trọ / Ban quản lý</strong>
        <div class="line">(Ký, ghi rõ họ tên)</div>
      </div>
      <div>
        <strong>Người thuê</strong>
        <div class="line">(Ký, ghi rõ họ tên)</div>
      </div>
    </div>

    <p class="note">Vui lòng kiểm tra kỹ thông tin hóa đơn và thanh toán trước hạn. Hóa đơn được xuất từ hệ thống quản lý nhà trọ.</p>
  </div>
</body>
</html>`;
}

export function printInvoice(invoice: Invoice): void {
  const html = buildInvoiceHtml(invoice);
  const printWindow = window.open('', '_blank', 'width=920,height=760');
  if (printWindow) {
    printWindow.document.open();
    printWindow.document.write(html);
    printWindow.document.close();
    printWindow.focus();
    const triggerPrint = () => {
      printWindow.print();
    };
    if (printWindow.document.readyState === 'complete') {
      window.setTimeout(triggerPrint, 300);
    } else {
      printWindow.addEventListener('load', () => {
        window.setTimeout(triggerPrint, 300);
      });
    }
    return;
  }

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);
  const frameDocument = iframe.contentWindow?.document;
  if (!frameDocument) {
    iframe.remove();
    return;
  }
  frameDocument.open();
  frameDocument.write(html);
  frameDocument.close();
  window.setTimeout(() => {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    window.setTimeout(() => iframe.remove(), 1500);
  }, 300);
}
