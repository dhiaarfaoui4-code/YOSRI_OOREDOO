import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, Printer, Scissors } from 'lucide-react';
import { RepairTicket, RepairStatus } from '../types';

const RECEIPT_STATUS_LABELS: Record<RepairStatus, string> = {
  in_progress: 'قيد التصليح',
  waiting_parts: 'ينتظر قطعة',
  ready: 'جاهز للتسليم',
  unrepairable: 'غير قابل للتصليح'
};

interface RepairReceiptModalProps {
  ticket: RepairTicket | null;
  onClose: () => void;
}

function getSafeStatusLabel(status?: string): string {
  if (status === 'waiting_parts' || status === 'ready' || status === 'unrepairable' || status === 'in_progress') {
    return RECEIPT_STATUS_LABELS[status];
  }
  return RECEIPT_STATUS_LABELS.in_progress;
}

export const RepairReceiptModal: React.FC<RepairReceiptModalProps> = ({ ticket, onClose }) => {
  useEffect(() => {
    if (!ticket) return;
    document.body.classList.add('is-printing-repair-receipt');
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.classList.remove('is-printing-repair-receipt');
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [ticket, onClose]);

  if (!ticket) return null;

  const dt = new Date(ticket.createdAt);
  const validDate = !Number.isNaN(dt.getTime());
  const dateStr = validDate
    ? `${dt.toLocaleDateString('fr-TN')} - ${dt.toLocaleTimeString('fr-TN', { hour: '2-digit', minute: '2-digit' })}`
    : '—';

  const safeFaults = Array.isArray(ticket.faults) ? ticket.faults : [];
  const faultsText = safeFaults.join(' · ') || 'غير محدد';
  const statusLabel = getSafeStatusLabel(ticket.status);
  const shortCode = ticket.id ? ticket.id.slice(-8).toUpperCase() : '—';
  const hasPrice = typeof ticket.estimatedPrice === 'number' && Number.isFinite(ticket.estimatedPrice) && ticket.estimatedPrice > 0;
  const paidAmt = typeof ticket.paidAmount === 'number' && Number.isFinite(ticket.paidAmount) && ticket.paidAmount > 0
    ? ticket.paidAmount
    : (ticket.repairIncomeId && hasPrice ? ticket.estimatedPrice! : 0);
  const isFullyPaid = paidAmt > 0 && (!hasPrice || paidAmt >= ticket.estimatedPrice! - 0.0005);
  const remainingAmt = hasPrice && paidAmt > 0 && paidAmt < ticket.estimatedPrice! - 0.0005
    ? Math.max(0, Math.round((ticket.estimatedPrice! - paidAmt + Number.EPSILON) * 1000) / 1000)
    : 0;
  const paymentQrText = isFullyPaid
    ? `الدفع: خالص مسبقاً (${paidAmt.toFixed(3)} د.ت)`
    : paidAmt > 0
      ? `الدفع: مدفوع ${paidAmt.toFixed(3)} د.ت / متبقي ${remainingAmt.toFixed(3)} د.ت`
      : 'الدفع: عند التسليم';

  const qrText = [
    'Yosri GSM - صيانة',
    `الوصل: ${shortCode}`,
    `التاريخ: ${dateStr}`,
    `الهاتف: ${ticket.phoneModel}`,
    ticket.customerPhone ? `رقم الحريف: ${ticket.customerPhone}` : null,
    ticket.customerName ? `الحريف: ${ticket.customerName}` : null,
    `العطل: ${faultsText}`,
    ticket.faultNote ? `ملاحظة: ${ticket.faultNote}` : null,
    hasPrice ? `السعر المتفق: ${ticket.estimatedPrice!.toFixed(3)} د.ت` : null,
    paymentQrText,
    `الحالة: ${statusLabel}`
  ].filter(Boolean).join('\n');

  const qrImgUrl = 'https://api.qrserver.com/v1/create-qr-code/?size=140x140&data=' + encodeURIComponent(qrText);

  const handlePrint = () => {
    window.print();
  };

  return createPortal(
    <div
      id="repair-receipt-portal"
      className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in"
      dir="rtl"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-stone-900 rounded-2xl w-full max-w-2xl max-h-[92vh] overflow-y-auto shadow-2xl flex flex-col border border-stone-200 dark:border-stone-800 print:shadow-none print:border-none print:max-h-none print:overflow-visible print:max-w-none print:rounded-none"
        onClick={e => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between p-4 border-b border-stone-100 dark:border-stone-800 bg-stone-50 dark:bg-stone-900/80 rounded-t-2xl print:hidden">
          <div>
            <h3 className="font-extrabold text-stone-800 dark:text-stone-100 text-sm flex items-center gap-1.5">
              <Printer size={16} className="text-red-700 dark:text-red-400" />
              <span>معاينة وصل الصيانة (الربع العلوي من ورقة A4)</span>
            </h3>
            <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
              يُطبع في أعلى الورقة فقط حتى يمكنك استغلال باقي الورقة لأغراض أخرى
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-full hover:bg-stone-200 dark:hover:bg-stone-800 text-stone-500 dark:text-stone-400 cursor-pointer transition-colors"
            aria-label="إغلاق"
          >
            <X size={18} />
          </button>
        </div>

        {/* Screen Preview Sheet Hint */}
        <div className="p-4 sm:p-5 print:p-0">
          {/* Printable A4 Top-Quarter Receipt Area */}
          <div
            id="printable-repair-receipt-area"
            className="bg-white dark:bg-stone-950 text-stone-900 dark:text-stone-100 border border-stone-300 dark:border-stone-700 rounded-xl p-3.5 sm:p-4 print:rounded-none print:border-0 print:border-b print:border-dashed print:border-black print:p-2"
          >
            {/* 3-Column Horizontal Strip Optimized for Top Quarter of A4 (~68mm max height) */}
            <div className="grid grid-cols-1 sm:grid-cols-[1.15fr_1.65fr_0.8fr] print:grid-cols-[1.15fr_1.65fr_0.8fr] gap-3 items-center">
              {/* Column 1: Shop Brand & Receipt Meta */}
              <div className="space-y-1 sm:border-l sm:pl-3 print:border-l print:pl-2.5 border-dashed border-stone-300 dark:border-stone-700 text-center sm:text-right print:text-right">
                <div className="flex items-center justify-center sm:justify-start print:justify-start gap-1.5 flex-wrap">
                  <h1 className="text-lg font-extrabold text-red-700 dark:text-red-400 tracking-tight leading-none">
                    Yosri GSM
                  </h1>
                  <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded border border-stone-300 dark:border-stone-700">
                    وصل صيانة
                  </span>
                </div>
                <div className="text-[10px] font-semibold text-stone-600 dark:text-stone-400">
                  بيع و تصليح الهاتف الجوال · نبر، الكاف
                </div>
                <div className="text-[10px] text-stone-700 dark:text-stone-300 font-mono font-bold tabular-nums">
                  <span dir="ltr" className="inline-block">41 444 355</span>
                  {' — '}
                  <span dir="ltr" className="inline-block">98 674 871</span>
                </div>
                <div className="pt-1 border-t border-stone-200 dark:border-stone-800 text-[10px] text-stone-500 dark:text-stone-400 space-y-0.5 tabular-nums">
                  <div>
                    رقم الوصل:{' '}
                    <span dir="ltr" className="inline-block font-mono font-bold text-stone-900 dark:text-stone-100">
                      {shortCode}
                    </span>
                  </div>
                  <div>
                    <span dir="ltr" className="inline-block font-mono">
                      {dateStr}
                    </span>
                  </div>
                </div>
              </div>

              {/* Column 2: Phone, Customer, Fault & Price */}
              <div className="space-y-1 text-[11px] leading-snug">
                <div className="flex items-baseline justify-between gap-2 border-b border-stone-100 dark:border-stone-800 pb-0.5">
                  <span className="text-stone-500 dark:text-stone-400 font-semibold shrink-0">نوع الهاتف:</span>
                  <span dir="ltr" className="inline-block font-extrabold text-stone-900 dark:text-stone-100 text-xs text-left break-all">
                    {ticket.phoneModel}
                  </span>
                </div>

                {(ticket.customerPhone || ticket.customerName) && (
                  <div className="flex items-baseline justify-between gap-2 border-b border-stone-100 dark:border-stone-800 pb-0.5">
                    <span className="text-stone-500 dark:text-stone-400 font-semibold shrink-0">
                      {ticket.customerPhone ? 'رقم الحريف:' : 'الحريف:'}
                    </span>
                    <span className="font-bold text-stone-900 dark:text-stone-100 text-left tabular-nums">
                      {ticket.customerPhone && (
                        <span dir="ltr" className="inline-block font-mono font-extrabold text-xs">
                          {ticket.customerPhone}
                        </span>
                      )}
                      {ticket.customerName && (
                        <span className={ticket.customerPhone ? 'text-stone-600 dark:text-stone-400 font-semibold' : ''}>
                          {ticket.customerPhone ? ` — ${ticket.customerName}` : ticket.customerName}
                        </span>
                      )}
                    </span>
                  </div>
                )}

                <div className="flex items-baseline justify-between gap-2 border-b border-stone-100 dark:border-stone-800 pb-0.5">
                  <span className="text-stone-500 dark:text-stone-400 font-semibold shrink-0">نوع العطل:</span>
                  <span className="font-extrabold text-red-800 dark:text-red-300 text-left">
                    {faultsText}
                    {ticket.faultNote ? ` (${ticket.faultNote})` : ''}
                  </span>
                </div>

                <div className="flex items-baseline justify-between gap-2 pt-0.5">
                  <span className="text-[10px] text-stone-600 dark:text-stone-400 font-semibold">
                    الحالة: <span className="font-extrabold text-stone-900 dark:text-stone-100">{statusLabel}</span>
                  </span>
                  <span className="text-[11px] font-bold text-stone-700 dark:text-stone-300 tabular-nums text-left">
                    {isFullyPaid ? (
                      <span className="inline-flex items-center gap-1 font-extrabold text-emerald-700 dark:text-emerald-400">
                        <span>خالص مسبقاً:</span>
                        <span dir="ltr" className="inline-block font-mono">{paidAmt.toFixed(3)}</span>
                        <span>د.ت</span>
                      </span>
                    ) : paidAmt > 0 ? (
                      <span className="inline-flex items-center gap-1 font-extrabold text-amber-700 dark:text-amber-400">
                        <span>مدفوع:</span>
                        <span dir="ltr" className="inline-block font-mono">{paidAmt.toFixed(3)}</span>
                        <span>· باقي:</span>
                        <span dir="ltr" className="inline-block font-mono">{remainingAmt.toFixed(3)}</span>
                        <span>د.ت</span>
                      </span>
                    ) : hasPrice ? (
                      <span>
                        السعر:{' '}
                        <span className="font-extrabold text-red-700 dark:text-red-400">
                          <span dir="ltr" className="inline-block font-mono">{ticket.estimatedPrice!.toFixed(3)}</span> د.ت
                        </span>{' '}
                        <span className="text-[9.5px] font-semibold text-stone-500 dark:text-stone-400">(عند التسليم)</span>
                      </span>
                    ) : (
                      <span className="font-bold text-stone-500 dark:text-stone-400">يُحدّد عند التسليم</span>
                    )}
                  </span>
                </div>
              </div>

              {/* Column 3: Compact QR Code */}
              <div className="flex flex-col items-center justify-center sm:border-r sm:pr-3 print:border-r print:pr-2.5 border-dashed border-stone-300 dark:border-stone-700">
                <img
                  src={qrImgUrl}
                  alt="QR Code"
                  className="w-16 h-16 print:w-[17mm] print:h-[17mm] border border-stone-300 dark:border-stone-700 bg-white p-0.5 rounded"
                />
                <span className="text-[8.5px] font-bold text-stone-600 dark:text-stone-400 text-center mt-1 leading-tight">
                  أحضر الوصل عند الاستلام
                </span>
              </div>
            </div>

            {/* Subtle footer / cut line note */}
            <div className="mt-2 pt-1.5 border-t border-dashed border-stone-300 dark:border-stone-700 flex items-center justify-between text-[9px] text-stone-500 dark:text-stone-400">
              <span>شكراً لثقتكم في Yosri GSM</span>
              <span className="inline-flex items-center gap-1 font-semibold">
                <Scissors size={10} />
                <span>خط القص — الربع العلوي من ورقة A4</span>
              </span>
            </div>
          </div>

          {/* Visual hint of the remaining 3/4 blank A4 sheet (screen only) */}
          <div className="mt-2 px-3 py-2 rounded-xl border border-dashed border-stone-200 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-900/40 text-center text-[10px] text-stone-400 dark:text-stone-500 print:hidden">
            باقي ورقة A4 (الـ 3 أرباع السفلية) ستبقى بيضاء فارغة لاستغلالها لاحقاً
          </div>
        </div>

        {/* Modal Actions */}
        <div className="p-4 border-t border-stone-100 dark:border-stone-800 bg-stone-50 dark:bg-stone-900/80 flex gap-2 rounded-b-2xl print:hidden">
          <button
            type="button"
            onClick={handlePrint}
            className="flex-1 bg-red-700 hover:bg-red-800 text-white font-bold py-2.5 px-4 rounded-xl text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-xs"
          >
            <Printer size={16} />
            <span>طباعة الوصل في الربع العلوي من A4</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="bg-stone-200 hover:bg-stone-300 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-200 font-bold py-2.5 px-4 rounded-xl text-xs transition-colors cursor-pointer"
          >
            إغلاق
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
