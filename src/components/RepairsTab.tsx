import React, { useState, useMemo, useDeferredValue, useCallback, useRef, useEffect } from 'react';
import {
  Wrench, Smartphone, PhoneCall, Plus, Search, Pencil, Trash2,
  Check, Copy, X, ArrowUpDown, CheckCircle2, Printer, ChevronDown,
  Monitor, PlugZap, BatteryCharging, Mic, LockOpen, Layers,
  Power, Volume2, Camera, Shield, Cpu, Droplets, Banknote, RotateCcw,
  CreditCard, Calendar
} from 'lucide-react';
import { RepairTicket, RepairStatus, AppRole } from '../types';
import { RepairReceiptModal } from './RepairReceiptModal';
import { PhoneModelInput } from './PhoneModelInput';
import { rememberPhoneModel } from '../data/phoneModels';
import { SmartDateInput, DUE_DATE_PRESETS, addDaysISO } from './SmartDateInput';
import { CustomerDebtGroup, findCustomerSuggestionsFromGroups } from '../utils/customerDebtMatcher';

interface FaultItem {
  value: string;
  label: string;
  hint?: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
}

const FAULT_GROUPS: readonly { title: string; items: readonly FaultItem[] }[] = [
  {
    title: 'الأكثر شيوعاً',
    items: [
      { value: 'أفيشار', label: 'أفيشار', hint: 'شاشة كاملة', icon: Monitor },
      { value: 'كونيكتور', label: 'كونيكتور', hint: 'مدخل الشحن', icon: PlugZap },
      { value: 'باتري', label: 'باتري', hint: 'بطارية', icon: BatteryCharging },
      { value: 'ميكرو', label: 'ميكرو', hint: 'المايك', icon: Mic },
      { value: 'أف آر بي (FRP)', label: 'أف آر بي', hint: 'FRP', icon: LockOpen },
      { value: 'بلورة شاشة (Glass)', label: 'بلورة شاشة', hint: 'Glass', icon: Layers }
    ]
  },
  {
    title: 'أعطال أخرى',
    items: [
      { value: 'باور / بوتون', label: 'باور / بوتون', icon: Power },
      { value: 'سبايكر / صوت', label: 'سبايكر / صوت', icon: Volume2 },
      { value: 'كاميرا', label: 'كاميرا', icon: Camera },
      { value: 'ظهر / كاش', label: 'ظهر / كاش', icon: Shield }
    ]
  },
  {
    title: 'سوفتوير وطوارئ',
    items: [
      { value: 'فلاش / سوفتوير', label: 'فلاش / سوفتوير', icon: Cpu },
      { value: 'ماء / رطوبة', label: 'ماء / رطوبة', icon: Droplets }
    ]
  }
];

export const FAULT_SUGGESTIONS: readonly string[] = FAULT_GROUPS.flatMap(g => g.items.map(i => i.value));

const STATUS_META: Record<RepairStatus, { label: string; className: string }> = {
  in_progress: {
    label: 'قيد التصليح',
    className: 'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800'
  },
  waiting_parts: {
    label: 'ينتظر قطعة',
    className: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800'
  },
  ready: {
    label: 'جاهز للتسليم',
    className: 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800'
  },
  unrepairable: {
    label: 'غير قابل للتصليح',
    className: 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800'
  }
};

function normalizeRepairStatus(status?: string): RepairStatus {
  if (status === 'waiting_parts' || status === 'ready' || status === 'unrepairable' || status === 'in_progress') {
    return status;
  }
  return 'in_progress';
}

const REPAIR_NORM_CACHE = new Map<string, string>();
function normalizeSearch(str: string): string {
  if (!str) return '';
  const cached = REPAIR_NORM_CACHE.get(str);
  if (cached !== undefined) return cached;

  const res = str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .normalize('NFC')
    .toLowerCase()
    .replace(/[أإآا]/g, 'ا')
    .replace(/[ىي]/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[\u064B-\u0652]/g, '')
    .trim();

  if (REPAIR_NORM_CACHE.size >= 2000) REPAIR_NORM_CACHE.clear();
  REPAIR_NORM_CACHE.set(str, res);
  return res;
}

function formatDateTimeTN(dateStr?: string): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '—';
  return `${d.toLocaleDateString('fr-TN')} ${d.toLocaleTimeString('fr-TN', { hour: '2-digit', minute: '2-digit' })}`;
}

function getDaysElapsed(dateStr?: string): number {
  if (!dateStr) return 0;
  const ts = new Date(dateStr).getTime();
  if (!ts || Number.isNaN(ts)) return 0;
  return Math.max(0, Math.floor((Date.now() - ts) / (1000 * 60 * 60 * 24)));
}

function formatPriceTND(price?: number): string {
  if (typeof price !== 'number' || !Number.isFinite(price) || price <= 0) return '';
  return `${price.toFixed(3)} د.ت`;
}

function getRepairPaymentInfo(ticket: RepairTicket) {
  const hasEstimated =
    typeof ticket.estimatedPrice === 'number' &&
    Number.isFinite(ticket.estimatedPrice) &&
    ticket.estimatedPrice > 0;
  const estimated = hasEstimated ? ticket.estimatedPrice! : 0;
  const paidAmt =
    typeof ticket.paidAmount === 'number' && Number.isFinite(ticket.paidAmount) && ticket.paidAmount > 0
      ? ticket.paidAmount
      : ticket.repairIncomeId && hasEstimated
        ? estimated
        : 0;
  const isFullyPaid = paidAmt > 0 && (!hasEstimated || paidAmt >= estimated - 0.0005);
  const isPartiallyPaid = paidAmt > 0 && hasEstimated && paidAmt < estimated - 0.0005;
  const remainingAmt = isPartiallyPaid
    ? Math.max(0, Math.round((estimated - paidAmt + Number.EPSILON) * 1000) / 1000)
    : 0;
  return { hasEstimated, estimated, paidAmt, isFullyPaid, isPartiallyPaid, remainingAmt };
}

export interface AddRepairPayload {
  phoneModel: string;
  customerPhone: string;
  customerName?: string;
  faults: string[];
  faultNote?: string;
  estimatedPrice?: number;
  paidAmount?: number;
}

export interface DeliverRepairDebtPayload {
  customerName: string;
  customerPhone?: string;
  dueDate?: string;
  downPayment?: number;
}

const QUICK_REPAIR_PRICES: readonly number[] = [15, 20, 30, 40, 50, 60, 80, 100, 120, 150];

export interface RepairsTabProps {
  repairs: RepairTicket[];
  groupedCustomerDebts: CustomerDebtGroup[];
  currentRole: AppRole;
  onAddRepair: (payload: AddRepairPayload) => Promise<RepairTicket | null>;
  onUpdateRepair: (id: string, updates: Partial<RepairTicket>) => Promise<boolean>;
  onUpdateRepairStatus: (id: string, status: RepairStatus) => Promise<boolean>;
  onRecordRepairPayment: (id: string, amount: number) => Promise<boolean>;
  onDeliverRepair: (
    id: string,
    price: number,
    refundPrepaid?: boolean,
    debtPayload?: DeliverRepairDebtPayload
  ) => Promise<boolean>;
  onDeleteRepair: (id: string) => void;
}

interface FaultSelectorProps {
  selectedFaults: string[];
  onToggleFault: (fault: string) => void;
}

const FaultSelector: React.FC<FaultSelectorProps> = React.memo(({ selectedFaults, onToggleFault }) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey, true);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey, true);
    };
  }, [isOpen]);

  return (
    <div ref={containerRef} className="space-y-1.5">
      {/* Dropdown trigger */}
      <button
        type="button"
        onClick={() => setIsOpen(prev => !prev)}
        aria-expanded={isOpen}
        className={`w-full bg-stone-50 dark:bg-stone-800/80 border px-3 py-2 rounded-xl text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors ${
          isOpen
            ? 'border-red-700 ring-2 ring-red-700/20'
            : 'border-stone-200 dark:border-stone-700 hover:border-stone-300 dark:hover:border-stone-600'
        }`}
      >
        <span
          className={`truncate font-bold ${
            selectedFaults.length > 0
              ? 'text-stone-900 dark:text-stone-100'
              : 'text-stone-400 dark:text-stone-500 font-medium'
          }`}
        >
          {selectedFaults.length > 0
            ? `تم اختيار ${selectedFaults.length} ${selectedFaults.length === 1 ? 'عطل' : 'أعطال'}`
            : 'اختر نوع العطل (واحد أو أكثر)...'}
        </span>
        <ChevronDown
          size={15}
          className={`text-stone-500 dark:text-stone-400 shrink-0 transition-transform duration-150 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {/* Collapsible grouped list */}
      {isOpen && (
        <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-xl shadow-md overflow-hidden">
          <div className="max-h-56 overflow-y-auto divide-y divide-stone-100 dark:divide-stone-800">
            {FAULT_GROUPS.map(group => (
              <div key={group.title}>
                <div className="px-3 py-1 bg-stone-100/80 dark:bg-stone-800/90 text-[10px] font-bold text-stone-500 dark:text-stone-400 sticky top-0">
                  {group.title}
                </div>
                {group.items.map(item => {
                  const active = selectedFaults.includes(item.value);
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.value}
                      type="button"
                      onClick={() => onToggleFault(item.value)}
                      className={`w-full px-3 py-2 text-right flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        active
                          ? 'bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-300'
                          : 'hover:bg-stone-50 dark:hover:bg-stone-800/70 text-stone-800 dark:text-stone-200'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <Icon
                          size={14}
                          className={`shrink-0 ${
                            active
                              ? 'text-red-700 dark:text-red-400'
                              : 'text-stone-400 dark:text-stone-500'
                          }`}
                        />
                        <span className="text-xs font-bold truncate">{item.label}</span>
                        {item.hint && (
                          <span className="text-[10px] text-stone-400 dark:text-stone-500 truncate">
                            ({item.hint})
                          </span>
                        )}
                      </span>
                      <span
                        className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                          active
                            ? 'bg-red-700 border-red-700 text-white'
                            : 'border-stone-300 dark:border-stone-600'
                        }`}
                      >
                        {active && <Check size={11} strokeWidth={3} />}
                      </span>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>

          <div className="px-2.5 py-2 border-t border-stone-100 dark:border-stone-800 bg-stone-50 dark:bg-stone-900 flex items-center justify-between gap-2">
            <span className="text-[10px] text-stone-500 dark:text-stone-400 font-semibold tabular-nums">
              {selectedFaults.length > 0 ? `${selectedFaults.length} محدد` : 'يمكنك اختيار أكثر من عطل'}
            </span>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="px-3 py-1 rounded-lg bg-red-700 hover:bg-red-800 text-white text-[11px] font-bold cursor-pointer transition-colors"
            >
              تم
            </button>
          </div>
        </div>
      )}

      {/* Compact removable tags for selected faults */}
      {selectedFaults.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-0.5">
          {selectedFaults.map(fault => (
            <button
              key={fault}
              type="button"
              onClick={() => onToggleFault(fault)}
              title="إزالة"
              className="px-2 py-0.5 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-300 text-[11px] font-bold flex items-center gap-1 hover:bg-red-100 dark:hover:bg-red-900/50 cursor-pointer transition-colors"
            >
              <span>{fault}</span>
              <X size={11} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
});

interface RepairFormProps {
  onAddRepair: (payload: AddRepairPayload) => Promise<RepairTicket | null>;
  onPrintReceipt: (ticket: RepairTicket) => void;
}

const RepairForm: React.FC<RepairFormProps> = React.memo(({ onAddRepair, onPrintReceipt }) => {
  const [phoneModel, setPhoneModel] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [selectedFaults, setSelectedFaults] = useState<string[]>([]);
  const [faultNote, setFaultNote] = useState('');
  const [estimatedPrice, setEstimatedPrice] = useState('');
  const [paymentTiming, setPaymentTiming] = useState<'on_delivery' | 'prepaid'>('on_delivery');
  const [paidNow, setPaidNow] = useState('');
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const toggleFault = useCallback((fault: string) => {
    setFormError('');
    setSelectedFaults(prev =>
      prev.includes(fault) ? prev.filter(f => f !== fault) : [...prev, fault]
    );
  }, []);

  const handleSelectTiming = (timing: 'on_delivery' | 'prepaid') => {
    setPaymentTiming(timing);
    setFormError('');
    if (timing === 'prepaid' && !paidNow.trim() && estimatedPrice.trim()) {
      setPaidNow(estimatedPrice.trim());
    }
  };

  const submitRepair = async (printAfter: boolean) => {
    if (isSubmitting) return;

    const cleanModel = phoneModel.trim();
    const cleanPhone = customerPhone.trim();
    const cleanNote = faultNote.trim();

    if (!cleanModel) {
      setFormError('الرجاء إدخال نوع الهاتف');
      return;
    }
    if (selectedFaults.length === 0 && !cleanNote) {
      setFormError('اختر نوع العطل من الاقتراحات أو اكتب وصف العطل');
      return;
    }

    let parsedPrice: number | undefined;
    if (estimatedPrice.trim() !== '') {
      const n = parseFloat(estimatedPrice);
      if (!Number.isFinite(n) || n < 0) {
        setFormError('السعر التقديري غير صالح');
        return;
      }
      parsedPrice = Math.round(n * 1000) / 1000;
    }

    let parsedPaid: number | undefined;
    if (paymentTiming === 'prepaid') {
      const rawPaid = paidNow.trim();
      if (!rawPaid) {
        setFormError('أدخل المبلغ الذي دفعه الحريف الآن');
        return;
      }
      const n = parseFloat(rawPaid);
      if (!Number.isFinite(n) || n <= 0) {
        setFormError('المبلغ المدفوع مسبقاً يجب أن يكون أكبر من صفر');
        return;
      }
      parsedPaid = Math.round((n + Number.EPSILON) * 1000) / 1000;
    }

    setFormError('');
    setIsSubmitting(true);
    try {
      const created = await onAddRepair({
        phoneModel: cleanModel,
        customerPhone: cleanPhone,
        customerName: customerName.trim() || undefined,
        faults: selectedFaults.length > 0 ? selectedFaults : [cleanNote],
        faultNote: selectedFaults.length > 0 && cleanNote ? cleanNote : undefined,
        estimatedPrice: parsedPrice,
        paidAmount: parsedPaid
      });
      if (created) {
        rememberPhoneModel(cleanModel);
        setPhoneModel('');
        setCustomerPhone('');
        setCustomerName('');
        setSelectedFaults([]);
        setFaultNote('');
        setEstimatedPrice('');
        setPaymentTiming('on_delivery');
        setPaidNow('');
        if (printAfter) {
          onPrintReceipt(created);
        }
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitRepair(false);
  };

  return (
    <div className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 p-5 shadow-xs h-fit space-y-3">
      <div className="flex items-center justify-between border-b border-stone-100 dark:border-stone-800 pb-2.5">
        <h3 className="font-extrabold text-stone-900 dark:text-stone-100 text-xs flex items-center gap-1.5">
          <Wrench size={15} className="text-red-700 dark:text-red-400" />
          <span>استلام هاتف للصيانة</span>
        </h3>
        <span className="text-[10px] text-stone-400 dark:text-stone-500">تسجيل سريع</span>
      </div>

      {formError && (
        <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300 text-[11px] font-bold">
          {formError}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-3">
        <div>
          <label className="block text-[10px] text-stone-600 dark:text-stone-400 mb-1 font-bold">
            نوع الهاتف <span className="text-red-700">*</span>
          </label>
          <PhoneModelInput
            value={phoneModel}
            onChange={val => {
              setPhoneModel(val);
              if (formError) setFormError('');
            }}
            placeholder="مثال: Samsung A02، Redmi A2، Infinix Hot 8..."
            className="w-full bg-stone-50 dark:bg-stone-800/80 border border-stone-200 dark:border-stone-700 px-3 py-2 rounded-xl text-xs text-stone-900 dark:text-stone-100 font-bold focus:ring-2 focus:ring-red-700/30 focus:border-red-700 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-[10px] text-stone-600 dark:text-stone-400 mb-1 font-medium">
            رقم هاتف الحريف (اختياري)
          </label>
          <input
            type="tel"
            dir="ltr"
            placeholder="98 123 456"
            value={customerPhone}
            onChange={e => {
              setCustomerPhone(e.target.value);
              if (formError) setFormError('');
            }}
            className="w-full bg-stone-50 dark:bg-stone-800/80 border border-stone-200 dark:border-stone-700 px-3 py-2 rounded-xl text-xs text-stone-900 dark:text-stone-100 font-mono text-left focus:ring-2 focus:ring-red-700/30 focus:border-red-700 focus:outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="block text-[10px] text-stone-600 dark:text-stone-400 font-bold">
              نوع العطل (اختر واحد أو أكثر) <span className="text-red-700">*</span>
            </label>
            {selectedFaults.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedFaults([])}
                className="text-[10px] text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 cursor-pointer"
              >
                مسح الاختيار
              </button>
            )}
          </div>
          <FaultSelector selectedFaults={selectedFaults} onToggleFault={toggleFault} />
        </div>

        <div>
          <label className="block text-[10px] text-stone-500 dark:text-stone-400 mb-1 font-medium">
            عطل آخر أو ملاحظة إضافية (اختياري)
          </label>
          <input
            type="text"
            placeholder="مثال: كود القفل، لا يشحن بعد سقوط..."
            value={faultNote}
            onChange={e => {
              setFaultNote(e.target.value);
              if (formError) setFormError('');
            }}
            className="w-full bg-stone-50 dark:bg-stone-800/80 border border-stone-200 dark:border-stone-700 px-3 py-2 rounded-xl text-xs text-stone-900 dark:text-stone-100 focus:ring-2 focus:ring-red-700/30 focus:border-red-700 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-[10px] text-stone-500 dark:text-stone-400 mb-1 font-medium">
              اسم الحريف (اختياري)
            </label>
            <input
              type="text"
              placeholder="الاسم"
              value={customerName}
              onChange={e => setCustomerName(e.target.value)}
              className="w-full bg-stone-50 dark:bg-stone-800/80 border border-stone-200 dark:border-stone-700 px-3 py-2 rounded-xl text-xs text-stone-900 dark:text-stone-100 focus:ring-2 focus:ring-red-700/30 focus:border-red-700 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-[10px] text-stone-500 dark:text-stone-400 mb-1 font-medium">
              السعر المتفق د.ت (اختياري)
            </label>
            <input
              type="number"
              step="0.001"
              min="0"
              placeholder="0.000"
              value={estimatedPrice}
              onChange={e => setEstimatedPrice(e.target.value)}
              className="w-full bg-stone-50 dark:bg-stone-800/80 border border-stone-200 dark:border-stone-700 px-3 py-2 rounded-xl text-xs text-stone-900 dark:text-stone-100 font-mono focus:ring-2 focus:ring-red-700/30 focus:border-red-700 focus:outline-none"
            />
          </div>
        </div>

        {/* Payment timing toggle */}
        <div className="space-y-2">
          <label className="block text-[10px] text-stone-600 dark:text-stone-400 font-bold">
            توقيت الدفع
          </label>
          <div className="grid grid-cols-2 gap-1 p-1 bg-stone-100 dark:bg-stone-800 rounded-xl">
            <button
              type="button"
              onClick={() => handleSelectTiming('on_delivery')}
              className={`py-1.5 px-2 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                paymentTiming === 'on_delivery'
                  ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-xs'
                  : 'text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-200'
              }`}
            >
              بعد التصليح (عند التسليم)
            </button>
            <button
              type="button"
              onClick={() => handleSelectTiming('prepaid')}
              className={`py-1.5 px-2 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                paymentTiming === 'prepaid'
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'text-stone-500 dark:text-stone-400 hover:text-emerald-700 dark:hover:text-emerald-400'
              }`}
            >
              خلص مسبقاً
            </button>
          </div>

          {paymentTiming === 'prepaid' && (
            <div className="p-2.5 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800/80 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-[10px] text-emerald-900 dark:text-emerald-300 font-extrabold">
                  المبلغ المقبوض الآن (د.ت) <span className="text-red-700">*</span>
                </label>
                {estimatedPrice.trim() && Number(estimatedPrice) > 0 && Number(paidNow) !== Number(estimatedPrice) && (
                  <button
                    type="button"
                    onClick={() => setPaidNow(estimatedPrice.trim())}
                    className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                  >
                    كامل ({Number(estimatedPrice).toFixed(3)})
                  </button>
                )}
              </div>
              <input
                type="number"
                step="0.001"
                min="0"
                placeholder="0.000"
                value={paidNow}
                onChange={e => {
                  setPaidNow(e.target.value);
                  if (formError) setFormError('');
                }}
                className="w-full bg-white dark:bg-stone-900 border border-emerald-300 dark:border-emerald-700 px-3 py-1.5 rounded-lg text-xs text-stone-900 dark:text-stone-100 font-mono font-extrabold text-center focus:ring-2 focus:ring-emerald-700/25 focus:border-emerald-700 focus:outline-none"
              />
              {(() => {
                const est = parseFloat(estimatedPrice);
                const pd = parseFloat(paidNow);
                if (Number.isFinite(est) && est > 0 && Number.isFinite(pd) && pd > 0 && pd < est - 0.0005) {
                  return (
                    <p className="text-[10px] font-bold text-amber-700 dark:text-amber-400 text-center tabular-nums">
                      تسبقة — المتبقي عند التسليم: {(est - pd).toFixed(3)} د.ت
                    </p>
                  );
                }
                return (
                  <p className="text-[10px] text-emerald-800/80 dark:text-emerald-400/90 text-center">
                    يُسجَّل المبلغ فوراً في الكاسة والمبيعات
                  </p>
                );
              })()}
            </div>
          )}
        </div>

        <div className="space-y-2">
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full bg-red-700 hover:bg-red-800 disabled:opacity-60 text-white font-bold py-2.5 px-4 rounded-xl text-xs cursor-pointer shadow-xs transition-colors flex items-center justify-center gap-1.5"
          >
            <Plus size={14} />
            <span>{isSubmitting ? 'جاري التسجيل...' : 'تسجيل الهاتف للصيانة'}</span>
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => submitRepair(true)}
            className="w-full bg-stone-900 hover:bg-stone-800 dark:bg-stone-100 dark:hover:bg-white dark:text-stone-900 disabled:opacity-60 text-white font-bold py-2 px-4 rounded-xl text-xs cursor-pointer transition-colors flex items-center justify-center gap-1.5"
          >
            <Printer size={14} />
            <span>تسجيل وطباعة الوصل للحريف</span>
          </button>
        </div>
      </form>
    </div>
  );
});

interface RepairCardProps {
  ticket: RepairTicket;
  currentRole: AppRole;
  isCopied: boolean;
  onCopyPhone: (id: string, phone: string) => void;
  onStatusChange: (id: string, status: RepairStatus) => void;
  onPayClick: (ticket: RepairTicket) => void;
  onDeliverClick: (ticket: RepairTicket) => void;
  onPrint: (ticket: RepairTicket) => void;
  onEdit: (ticket: RepairTicket) => void;
  onDelete: (id: string) => void;
}

const RepairCard: React.FC<RepairCardProps> = React.memo(({
  ticket,
  currentRole,
  isCopied,
  onCopyPhone,
  onStatusChange,
  onPayClick,
  onDeliverClick,
  onPrint,
  onEdit,
  onDelete
}) => {
  const normalizedStatus = normalizeRepairStatus(ticket.status);
  const statusInfo = STATUS_META[normalizedStatus];
  const days = getDaysElapsed(ticket.createdAt);
  const priceText = formatPriceTND(ticket.estimatedPrice);
  const payment = getRepairPaymentInfo(ticket);
  const safeFaults = Array.isArray(ticket.faults) ? ticket.faults : [];
  const faultsText = safeFaults.join(' · ');
  const dialPhone = (ticket.customerPhone || '').replace(/[^\d+]/g, '');

  return (
    <div
      className="p-3.5 rounded-2xl border transition-colors space-y-2.5 bg-stone-50 dark:bg-stone-800/60 border-stone-200/80 dark:border-stone-700/80 hover:bg-stone-100/70 dark:hover:bg-stone-800"
    >
      {/* Top row: Phone model + status selector */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h4 className="font-extrabold text-stone-900 dark:text-stone-100 text-sm flex items-center gap-1.5">
              <Smartphone size={15} className="text-red-700 dark:text-red-400 shrink-0" />
              <span dir="ltr" className="inline-block">{ticket.phoneModel}</span>
            </h4>
            {payment.isFullyPaid ? (
              <span className="font-mono tabular-nums text-[11px] font-extrabold text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 px-2 py-0.5 rounded-lg">
                خالص مسبقاً · {payment.paidAmt.toFixed(3)} د.ت
              </span>
            ) : payment.isPartiallyPaid ? (
              <span className="font-mono tabular-nums text-[11px] font-extrabold text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 px-2 py-0.5 rounded-lg">
                مدفوع {payment.paidAmt.toFixed(3)} · باقي {payment.remainingAmt.toFixed(3)} د.ت
              </span>
            ) : priceText ? (
              <span className="font-mono tabular-nums text-xs font-black text-stone-800 dark:text-stone-200">
                · {priceText}
              </span>
            ) : null}
          </div>

          {/* Faults description (clean unboxed text) */}
          <div className="text-xs font-bold text-stone-700 dark:text-stone-200">
            العطل: <span className="text-red-800 dark:text-red-300">{faultsText || 'غير محدد'}</span>
            {ticket.faultNote && (
              <span className="text-stone-500 dark:text-stone-400 font-normal"> — {ticket.faultNote}</span>
            )}
          </div>

          {/* Unboxed metadata row */}
          <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5 text-[11px] text-stone-500 dark:text-stone-400 tabular-nums">
            {ticket.customerPhone && (
              <>
                <a
                  href={`tel:${dialPhone || ticket.customerPhone}`}
                  className="inline-flex items-center gap-1 font-mono font-bold text-stone-700 dark:text-stone-200 hover:text-red-700 dark:hover:text-red-400 transition-colors"
                  title="اتصال بالحريف"
                >
                  <PhoneCall size={11} />
                  <span dir="ltr">{ticket.customerPhone}</span>
                </a>
                <button
                  type="button"
                  onClick={() => onCopyPhone(ticket.id, ticket.customerPhone)}
                  className="inline-flex items-center gap-0.5 text-[10px] text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 cursor-pointer transition-colors"
                  title="نسخ رقم الهاتف"
                >
                  {isCopied ? <Check size={11} className="text-emerald-600" /> : <Copy size={11} />}
                  <span>{isCopied ? 'تم النسخ' : 'نسخ'}</span>
                </button>
              </>
            )}
            {ticket.customerName && (
              <>
                {ticket.customerPhone && <span aria-hidden="true">·</span>}
                <span>{ticket.customerName}</span>
              </>
            )}
            {(ticket.customerPhone || ticket.customerName) && <span aria-hidden="true">·</span>}
            <span dir="ltr" className="font-mono text-[10px]">{formatDateTimeTN(ticket.createdAt)}</span>
            {days >= 1 && (
              <>
                <span aria-hidden="true">·</span>
                <span className={days >= 5 ? 'text-amber-700 dark:text-amber-400 font-bold' : ''}>
                  منذ {days} يوم
                </span>
              </>
            )}
          </div>
        </div>

        {/* Status selector */}
        <select
          value={normalizedStatus}
          onChange={e => onStatusChange(ticket.id, e.target.value as RepairStatus)}
          aria-label="حالة الهاتف"
          className={`px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold border cursor-pointer shrink-0 self-start focus:outline-none ${statusInfo.className}`}
        >
          <option value="in_progress">قيد التصليح</option>
          <option value="waiting_parts">ينتظر قطعة</option>
          <option value="ready">جاهز للتسليم</option>
          <option value="unrepairable">غير قابل للتصليح</option>
        </select>
      </div>

      {/* Actions row */}
      <div className="flex items-center justify-between gap-2 pt-2 border-t border-stone-200/60 dark:border-stone-700/60 flex-wrap">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onDeliverClick(ticket)}
            className={`px-3 py-1 rounded-lg text-[11px] font-bold text-white cursor-pointer transition-colors whitespace-nowrap shrink-0 flex items-center gap-1 shadow-xs ${
              normalizedStatus === 'unrepairable'
                ? 'bg-stone-700 hover:bg-stone-800 dark:bg-stone-200 dark:hover:bg-white dark:text-stone-900'
                : 'bg-emerald-700 hover:bg-emerald-800'
            }`}
          >
            <CheckCircle2 size={12} />
            <span>
              {normalizedStatus === 'unrepairable'
                ? payment.paidAmt > 0 ? 'إرجاع / تسوية' : 'تسليم / إرجاع'
                : payment.isFullyPaid
                  ? 'تسليم (خالص)'
                  : 'تسليم'}
            </span>
          </button>

          {!payment.isFullyPaid && normalizedStatus !== 'unrepairable' && (
            <button
              type="button"
              onClick={() => onPayClick(ticket)}
              className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 dark:bg-sky-950/60 dark:hover:bg-sky-900/60 dark:text-sky-300 dark:border-sky-800 cursor-pointer transition-colors whitespace-nowrap shrink-0 flex items-center gap-1"
              title="قبض المبلغ قبل التسليم"
            >
              <Banknote size={12} />
              <span>{payment.isPartiallyPaid ? 'دفع باقي' : 'قبض مسبق'}</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onPrint(ticket)}
            className="text-stone-600 hover:text-stone-900 dark:text-stone-300 dark:hover:text-white px-2 py-1 rounded-lg hover:bg-stone-200/70 dark:hover:bg-stone-700 cursor-pointer transition-colors flex items-center gap-1 text-[11px] font-bold whitespace-nowrap shrink-0"
            title="طباعة وصل للحريف"
          >
            <Printer size={13} />
            <span>وصل</span>
          </button>
          <button
            type="button"
            onClick={() => onEdit(ticket)}
            className="text-stone-500 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100 p-1.5 rounded-lg hover:bg-stone-200/70 dark:hover:bg-stone-700 cursor-pointer transition-colors"
            title="تعديل بيانات الهاتف"
          >
            <Pencil size={13} />
          </button>
          {currentRole === 'manager' && (
            <button
              type="button"
              onClick={() => onDelete(ticket.id)}
              className="text-stone-400 hover:text-red-700 dark:hover:text-red-400 p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/60 cursor-pointer transition-colors"
              title="حذف السجل"
            >
              <Trash2 size={13} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
});

export const RepairsTab: React.FC<RepairsTabProps> = React.memo(({
  repairs,
  groupedCustomerDebts,
  currentRole,
  onAddRepair,
  onUpdateRepair,
  onUpdateRepairStatus,
  onRecordRepairPayment,
  onDeliverRepair,
  onDeleteRepair
}) => {
  const [statusFilter, setStatusFilter] = useState<'all' | RepairStatus>('all');
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'ready_first'>('newest');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [receiptTicket, setReceiptTicket] = useState<RepairTicket | null>(null);

  // Prepay modal state (pay before repair is finished / delivered)
  const [payTicket, setPayTicket] = useState<RepairTicket | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payError, setPayError] = useState('');
  const [isRecordingPay, setIsRecordingPay] = useState(false);

  const openPayModal = useCallback((ticket: RepairTicket) => {
    const info = getRepairPaymentInfo(ticket);
    setPayTicket(ticket);
    if (info.isPartiallyPaid && info.remainingAmt > 0) {
      setPayAmount(String(info.remainingAmt));
    } else if (info.hasEstimated) {
      setPayAmount(String(info.estimated));
    } else {
      setPayAmount('');
    }
    setPayError('');
  }, []);

  const closePayModal = useCallback(() => {
    if (isRecordingPay) return;
    setPayTicket(null);
    setPayError('');
  }, [isRecordingPay]);

  const handleConfirmPrepay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTicket || isRecordingPay) return;

    const trimmed = payAmount.trim();
    if (!trimmed) {
      setPayError('أدخل المبلغ المستلم من الحريف');
      return;
    }
    const parsed = parseFloat(trimmed);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setPayError('الرجاء إدخال مبلغ صحيح أكبر من صفر');
      return;
    }

    setPayError('');
    setIsRecordingPay(true);
    try {
      const ok = await onRecordRepairPayment(payTicket.id, parsed);
      if (ok) {
        setPayTicket(null);
        setPayAmount('');
      }
    } finally {
      setIsRecordingPay(false);
    }
  };

  // Deliver modal state (price prompt -> records directly into cash register & sales, or into Debts)
  const [deliverTicket, setDeliverTicket] = useState<RepairTicket | null>(null);
  const [deliverPrice, setDeliverPrice] = useState('');
  const [deliverMode, setDeliverMode] = useState<'cash' | 'debt'>('cash');
  const [debtCustomerName, setDebtCustomerName] = useState('');
  const [debtCustomerPhone, setDebtCustomerPhone] = useState('');
  const [debtDownPayment, setDebtDownPayment] = useState('');
  const [debtDueDate, setDebtDueDate] = useState('');
  const [showExtraCharge, setShowExtraCharge] = useState(false);
  const [deliverError, setDeliverError] = useState('');
  const [isDelivering, setIsDelivering] = useState(false);

  const deferredDebtName = useDeferredValue(debtCustomerName);
  const deferredDebtPhone = useDeferredValue(debtCustomerPhone);
  const debtCustomerSuggestions = useMemo(() => {
    if (!deliverTicket || deliverMode !== 'debt') return [];
    return findCustomerSuggestionsFromGroups(deferredDebtName, deferredDebtPhone, groupedCustomerDebts, 48);
  }, [deliverTicket, deliverMode, deferredDebtName, deferredDebtPhone, groupedCustomerDebts]);

  const openDeliverModal = useCallback((ticket: RepairTicket) => {
    const info = getRepairPaymentInfo(ticket);
    setDeliverTicket(ticket);
    setDeliverMode('cash');
    setDebtCustomerName(ticket.customerName || '');
    setDebtCustomerPhone(ticket.customerPhone || '');
    setDebtDownPayment('');
    setDebtDueDate('');
    setShowExtraCharge(false);
    if (info.isFullyPaid) {
      setDeliverPrice('');
    } else if (info.isPartiallyPaid && info.remainingAmt > 0) {
      setDeliverPrice(String(info.remainingAmt));
    } else if (info.hasEstimated) {
      setDeliverPrice(String(info.estimated));
    } else {
      setDeliverPrice('');
    }
    setDeliverError('');
  }, []);

  const closeDeliverModal = useCallback(() => {
    if (isDelivering) return;
    setDeliverTicket(null);
    setDeliverMode('cash');
    setShowExtraCharge(false);
    setDeliverError('');
  }, [isDelivering]);

  const handleConfirmDeliver = async (
    e: React.FormEvent,
    allowZero = false,
    refundPrepaid = false
  ) => {
    e.preventDefault();
    if (!deliverTicket || isDelivering) return;

    let amount = 0;
    let debtPayload: DeliverRepairDebtPayload | undefined;

    if (!allowZero && !refundPrepaid) {
      const trimmed = deliverPrice.trim();
      if (!trimmed) {
        setDeliverError(
          deliverMode === 'debt'
            ? 'أدخل مبلغ التصليح لتسجيله كدين'
            : 'أدخل السعر المستلم من الحريف أو اختر التسليم بدون مبلغ'
        );
        return;
      }
      const parsed = parseFloat(trimmed);
      if (!Number.isFinite(parsed) || parsed <= 0) {
        setDeliverError('الرجاء إدخال سعر صحيح أكبر من صفر');
        return;
      }
      amount = Math.round((parsed + Number.EPSILON) * 1000) / 1000;

      if (deliverMode === 'debt') {
        const cleanName = debtCustomerName.trim();
        if (!cleanName) {
          setDeliverError('الرجاء إدخال اسم الحريف لتسجيل الدين في الدفتر');
          return;
        }
        let downPay = 0;
        const rawDown = debtDownPayment.trim();
        if (rawDown !== '') {
          const parsedDown = parseFloat(rawDown);
          if (!Number.isFinite(parsedDown) || parsedDown < 0) {
            setDeliverError('الدفعة الأولى غير صالحة');
            return;
          }
          downPay = Math.round((parsedDown + Number.EPSILON) * 1000) / 1000;
          if (downPay >= amount - 0.0005) {
            setDeliverError('الدفعة الأولى تساوي أو تفوق المبلغ — استعمل «تسليم خالص (كاش)»');
            return;
          }
        }
        debtPayload = {
          customerName: cleanName,
          customerPhone: debtCustomerPhone.trim() || undefined,
          dueDate: debtDueDate || undefined,
          downPayment: downPay > 0 ? downPay : undefined
        };
      }
    }

    setDeliverError('');
    setIsDelivering(true);
    try {
      const ok = await onDeliverRepair(deliverTicket.id, amount, refundPrepaid, debtPayload);
      if (ok) {
        setDeliverTicket(null);
        setDeliverPrice('');
        setDeliverMode('cash');
        setDebtDownPayment('');
        setDebtDueDate('');
        setShowExtraCharge(false);
      }
    } finally {
      setIsDelivering(false);
    }
  };

  const openReceiptModal = useCallback((ticket: RepairTicket) => {
    setReceiptTicket(ticket);
  }, []);
  const closeReceiptModal = useCallback(() => {
    setReceiptTicket(null);
  }, []);

  // Edit modal state
  const [editingTicket, setEditingTicket] = useState<RepairTicket | null>(null);
  const [editModel, setEditModel] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editName, setEditName] = useState('');
  const [editFaults, setEditFaults] = useState<string[]>([]);
  const [editNote, setEditNote] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editStatus, setEditStatus] = useState<RepairStatus>('in_progress');
  const [editError, setEditError] = useState('');
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  const openEditModal = useCallback((ticket: RepairTicket) => {
    setEditingTicket(ticket);
    setEditModel(ticket.phoneModel);
    setEditPhone(ticket.customerPhone);
    setEditName(ticket.customerName || '');
    const safeFaults = Array.isArray(ticket.faults) ? ticket.faults : [];
    const presetFaults = safeFaults.filter(f => FAULT_SUGGESTIONS.includes(f));
    const customFaults = safeFaults.filter(f => !FAULT_SUGGESTIONS.includes(f));
    setEditFaults(presetFaults);
    const noteParts = [...customFaults, ...(ticket.faultNote ? [ticket.faultNote] : [])];
    setEditNote(noteParts.join(' - '));
    setEditPrice(typeof ticket.estimatedPrice === 'number' && ticket.estimatedPrice > 0 ? String(ticket.estimatedPrice) : '');
    setEditStatus(normalizeRepairStatus(ticket.status));
    setEditError('');
  }, []);

  const toggleEditFault = useCallback((fault: string) => {
    setEditError('');
    setEditFaults(prev => prev.includes(fault) ? prev.filter(f => f !== fault) : [...prev, fault]);
  }, []);

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTicket || isSavingEdit) return;
    const cleanModel = editModel.trim();
    const cleanPhone = editPhone.trim();
    const cleanNote = editNote.trim();

    if (!cleanModel) return setEditError('الرجاء إدخال نوع الهاتف');
    if (editFaults.length === 0 && !cleanNote) return setEditError('اختر نوع العطل أو اكتب وصف العطل');

    let parsedPrice: number | undefined;
    if (editPrice.trim() !== '') {
      const n = parseFloat(editPrice);
      if (!Number.isFinite(n) || n < 0) return setEditError('السعر التقديري غير صالح');
      parsedPrice = Math.round(n * 1000) / 1000;
    }

    setIsSavingEdit(true);
    try {
      const updates: Partial<RepairTicket> = {
        phoneModel: cleanModel,
        customerPhone: cleanPhone,
        customerName: editName.trim() || undefined,
        faults: editFaults.length > 0 ? editFaults : [cleanNote],
        faultNote: editFaults.length > 0 && cleanNote ? cleanNote : undefined,
        estimatedPrice: parsedPrice,
        status: editStatus
      };
      const ok = await onUpdateRepair(editingTicket.id, updates);
      if (ok) {
        rememberPhoneModel(cleanModel);
        setEditingTicket(null);
      }
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleCopyPhone = useCallback((id: string, phone: string) => {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(phone).catch(() => {});
    }
    setCopiedId(id);
    window.setTimeout(() => {
      setCopiedId(prev => (prev === id ? null : prev));
    }, 1800);
  }, []);

  const counts = useMemo(() => {
    const c = { all: repairs.length, in_progress: 0, waiting_parts: 0, ready: 0, unrepairable: 0, prepaid: 0 };
    for (const r of repairs) {
      const st = normalizeRepairStatus(r.status);
      c[st] += 1;
      if (getRepairPaymentInfo(r).paidAmt > 0) {
        c.prepaid += 1;
      }
    }
    return c;
  }, [repairs]);

  const filteredRepairs = useMemo(() => {
    const q = normalizeSearch(deferredSearch);
    const rawQ = deferredSearch.trim();

    const list = repairs.filter(r => {
      const st = normalizeRepairStatus(r.status);
      if (statusFilter !== 'all' && st !== statusFilter) return false;

      if (!q && !rawQ) return true;
      const compactRawQ = rawQ.replace(/\s+/g, '');
      const compactPhone = (r.customerPhone || '').replace(/\s+/g, '');
      const safeFaults = Array.isArray(r.faults) ? r.faults : [];
      return (
        normalizeSearch(r.phoneModel).includes(q) ||
        (compactRawQ !== '' && compactPhone.includes(compactRawQ)) ||
        (r.customerName && normalizeSearch(r.customerName).includes(q)) ||
        safeFaults.some(f => normalizeSearch(f).includes(q)) ||
        (r.faultNote && normalizeSearch(r.faultNote).includes(q))
      );
    });

    const priorityOrder: Record<RepairStatus, number> = {
      ready: 0,
      unrepairable: 1,
      waiting_parts: 2,
      in_progress: 3
    };

    return list.slice().sort((a, b) => {
      const aTs = new Date(a.createdAt).getTime() || 0;
      const bTs = new Date(b.createdAt).getTime() || 0;
      if (sortBy === 'oldest') return aTs - bTs;
      if (sortBy === 'ready_first') {
        const diff = priorityOrder[normalizeRepairStatus(a.status)] - priorityOrder[normalizeRepairStatus(b.status)];
        if (diff !== 0) return diff;
      }
      return bTs - aTs;
    });
  }, [repairs, statusFilter, deferredSearch, sortBy]);

  const filterTabs: { id: 'all' | RepairStatus; label: string; count: number }[] = [
    { id: 'all', label: 'الكل', count: counts.all },
    { id: 'in_progress', label: 'قيد التصليح', count: counts.in_progress },
    { id: 'waiting_parts', label: 'ينتظر قطعة', count: counts.waiting_parts },
    { id: 'ready', label: 'جاهز للتسليم', count: counts.ready },
    { id: 'unrepairable', label: 'غير قابل للتصليح', count: counts.unrepairable }
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {/* Add repair phone form */}
      <RepairForm onAddRepair={onAddRepair} onPrintReceipt={openReceiptModal} />

      {/* Repairs queue */}
      <div className="md:col-span-2 space-y-4">
        <div className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 p-5 shadow-xs space-y-3">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-stone-100 dark:border-stone-800">
            <div>
              <h3 className="font-extrabold text-stone-900 dark:text-stone-100 text-sm flex items-center gap-1.5">
                <Wrench size={15} className="text-red-700 dark:text-red-400" />
                <span>هواتف الصيانة المستلمة</span>
              </h3>
              <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5 tabular-nums">
                {counts.all} بالمحل · {counts.ready} جاهز للتسليم · {counts.waiting_parts} ينتظر قطعة · {counts.unrepairable} غير قابل للتصليح
                {counts.prepaid > 0 && (
                  <span className="text-emerald-700 dark:text-emerald-400 font-bold">
                    {' '}· {counts.prepaid} خالص/مسبق
                  </span>
                )}
              </p>
            </div>

            <div className="flex items-center gap-1.5 text-[11px] shrink-0 self-start sm:self-auto">
              <ArrowUpDown size={12} className="text-stone-400" />
              <select
                value={sortBy}
                onChange={e => setSortBy(e.target.value as 'newest' | 'oldest' | 'ready_first')}
                className="bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl px-2.5 py-1.5 text-[11px] font-bold text-stone-700 dark:text-stone-200 cursor-pointer focus:outline-none"
              >
                <option value="newest">الأحدث استلاماً</option>
                <option value="oldest">الأقدم استلاماً</option>
                <option value="ready_first">الجاهز أولاً</option>
              </select>
            </div>
          </div>

          {/* Status Filter Segmented Bar */}
          <div className="flex items-center gap-1 overflow-x-auto scrollbar-none p-1 bg-stone-100 dark:bg-stone-800 rounded-xl">
            {filterTabs.map(tab => {
              const active = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer tabular-nums ${
                    active
                      ? 'bg-white dark:bg-stone-900 text-red-700 dark:text-red-400 shadow-xs'
                      : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100'
                  }`}
                >
                  {tab.label} ({tab.count})
                </button>
              );
            })}
          </div>

          {/* Search Bar */}
          <div className="relative">
            <input
              type="text"
              placeholder="ابحث بنوع الهاتف، رقم الحريف، أو نوع العطل..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full bg-stone-50 dark:bg-stone-800/80 border border-stone-200 dark:border-stone-700 pl-10 pr-3 py-2 rounded-xl text-xs text-stone-900 dark:text-stone-100 focus:ring-2 focus:ring-red-700/30 focus:border-red-700 focus:outline-none"
            />
            <Search className="absolute left-3 top-2.5 text-stone-400" size={14} />
          </div>

          {/* List */}
          <div className="space-y-2.5 max-h-[560px] overflow-y-auto pr-1">
            {filteredRepairs.length === 0 ? (
              <div className="text-center py-10 space-y-1.5 text-stone-400 dark:text-stone-500">
                <Smartphone size={30} className="mx-auto opacity-60" />
                <p className="font-bold text-xs">
                  {repairs.length === 0
                    ? 'لا توجد هواتف مسجلة في الصيانة بعد'
                    : 'لا توجد نتائج مطابقة للبحث أو الحالة المحددة'}
                </p>
                {repairs.length === 0 && (
                  <p className="text-[11px]">استعمل النموذج الجانبي لتسجيل أول هاتف مستلم للصيانة</p>
                )}
              </div>
            ) : (
              filteredRepairs.map(ticket => (
                <RepairCard
                  key={ticket.id}
                  ticket={ticket}
                  currentRole={currentRole}
                  isCopied={copiedId === ticket.id}
                  onCopyPhone={handleCopyPhone}
                  onStatusChange={onUpdateRepairStatus}
                  onPayClick={openPayModal}
                  onDeliverClick={openDeliverModal}
                  onPrint={openReceiptModal}
                  onEdit={openEditModal}
                  onDelete={onDeleteRepair}
                />
              ))
            )}
          </div>
        </div>
      </div>

      {/* Edit Modal */}
      {editingTicket && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in font-sans"
          dir="rtl"
          onKeyDown={e => {
            if (e.key === 'Escape') setEditingTicket(null);
          }}
        >
          <div className="bg-white dark:bg-stone-900 rounded-3xl border border-stone-200 dark:border-stone-800 p-5 sm:p-6 w-full max-w-md shadow-2xl animate-scale-up max-h-[92vh] overflow-y-auto space-y-3.5">
            <div className="flex items-center justify-between border-b border-stone-100 dark:border-stone-800 pb-3">
              <h3 className="font-extrabold text-stone-900 dark:text-stone-100 text-sm flex items-center gap-1.5">
                <Pencil size={15} className="text-red-700 dark:text-red-400" />
                <span>تعديل بيانات هاتف الصيانة</span>
              </h3>
              <button
                type="button"
                onClick={() => setEditingTicket(null)}
                className="text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 p-1 rounded-lg cursor-pointer"
                aria-label="إغلاق"
              >
                <X size={16} />
              </button>
            </div>

            {editError && (
              <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300 text-[11px] font-bold">
                {editError}
              </div>
            )}

            <form onSubmit={handleSaveEdit} className="space-y-3">
              <div>
                <label className="block text-[10px] text-stone-600 dark:text-stone-400 mb-1 font-bold">نوع الهاتف</label>
                <PhoneModelInput
                  value={editModel}
                  onChange={setEditModel}
                  className="w-full bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 px-3 py-2 rounded-xl text-xs text-stone-900 dark:text-stone-100 font-bold focus:outline-none focus:border-red-700"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] text-stone-600 dark:text-stone-400 mb-1 font-medium">رقم هاتف الحريف (اختياري)</label>
                  <input
                    type="tel"
                    dir="ltr"
                    value={editPhone}
                    onChange={e => setEditPhone(e.target.value)}
                    className="w-full bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 px-3 py-2 rounded-xl text-xs text-stone-900 dark:text-stone-100 font-mono text-left focus:outline-none focus:border-red-700"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-stone-600 dark:text-stone-400 mb-1 font-bold">حالة الصيانة</label>
                  <select
                    value={editStatus}
                    onChange={e => setEditStatus(e.target.value as RepairStatus)}
                    className="w-full bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 px-3 py-2 rounded-xl text-xs text-stone-900 dark:text-stone-100 font-bold focus:outline-none focus:border-red-700"
                  >
                    <option value="in_progress">قيد التصليح</option>
                    <option value="waiting_parts">ينتظر قطعة</option>
                    <option value="ready">جاهز للتسليم</option>
                    <option value="unrepairable">غير قابل للتصليح</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[10px] text-stone-600 dark:text-stone-400 font-bold">نوع العطل</label>
                <FaultSelector selectedFaults={editFaults} onToggleFault={toggleEditFault} />
              </div>

              <div>
                <label className="block text-[10px] text-stone-500 dark:text-stone-400 mb-1">تفاصيل إضافية</label>
                <input
                  type="text"
                  value={editNote}
                  onChange={e => setEditNote(e.target.value)}
                  className="w-full bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 px-3 py-2 rounded-xl text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:border-red-700"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] text-stone-500 dark:text-stone-400 mb-1">اسم الحريف (اختياري)</label>
                  <input
                    type="text"
                    value={editName}
                    onChange={e => setEditName(e.target.value)}
                    className="w-full bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 px-3 py-2 rounded-xl text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:border-red-700"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-stone-500 dark:text-stone-400 mb-1">السعر التقديري د.ت</label>
                  <input
                    type="number"
                    step="0.001"
                    min="0"
                    value={editPrice}
                    onChange={e => setEditPrice(e.target.value)}
                    className="w-full bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 px-3 py-2 rounded-xl text-xs text-stone-900 dark:text-stone-100 font-mono focus:outline-none focus:border-red-700"
                  />
                </div>
              </div>

              {(() => {
                const editPay = getRepairPaymentInfo(editingTicket);
                if (editPay.paidAmt <= 0) return null;
                return (
                  <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-[11px] font-bold tabular-nums">
                    مدفوع مسبقاً في الكاسة: {editPay.paidAmt.toFixed(3)} د.ت
                    {editingTicket.paidAt ? ` (${formatDateTimeTN(editingTicket.paidAt)})` : ''}
                  </div>
                );
              })()}

              <div className="grid grid-cols-2 gap-2 pt-2">
                <button
                  type="submit"
                  disabled={isSavingEdit}
                  className="bg-red-700 hover:bg-red-800 disabled:opacity-60 text-white font-bold py-2.5 rounded-xl text-xs cursor-pointer transition-colors"
                >
                  {isSavingEdit ? 'جاري الحفظ...' : 'حفظ التعديل'}
                </button>
                <button
                  type="button"
                  onClick={() => setEditingTicket(null)}
                  className="bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-200 font-bold py-2.5 rounded-xl text-xs cursor-pointer transition-colors"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Prepayment Modal (pay before repair is finished / delivered) */}
      {payTicket && (() => {
        const payInfo = getRepairPaymentInfo(payTicket);
        return (
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in font-sans"
            dir="rtl"
            onClick={closePayModal}
            onKeyDown={e => {
              if (e.key === 'Escape') closePayModal();
            }}
          >
            <div
              className="bg-white dark:bg-stone-900 rounded-3xl border border-stone-200 dark:border-stone-800 p-5 sm:p-6 w-full max-w-md shadow-2xl animate-scale-up space-y-3.5"
              onClick={e => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-stone-100 dark:border-stone-800 pb-3">
                <h3 className="font-extrabold text-stone-900 dark:text-stone-100 text-sm flex items-center gap-1.5">
                  <Banknote size={16} className="text-sky-700 dark:text-sky-400" />
                  <span>{payInfo.isPartiallyPaid ? 'استكمال مبلغ الصيانة مسبقاً' : 'قبض مبلغ الصيانة قبل التسليم'}</span>
                </h3>
                <button
                  type="button"
                  onClick={closePayModal}
                  className="text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 p-1 rounded-lg cursor-pointer"
                  aria-label="إغلاق"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="p-3 rounded-xl bg-stone-50 dark:bg-stone-800/70 border border-stone-200/80 dark:border-stone-700/80 space-y-1 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-extrabold text-stone-900 dark:text-stone-100">
                    <span dir="ltr" className="inline-block">{payTicket.phoneModel}</span>
                  </span>
                  {payTicket.customerPhone && (
                    <span dir="ltr" className="font-mono text-[11px] font-bold text-stone-600 dark:text-stone-300 tabular-nums">
                      {payTicket.customerPhone}
                    </span>
                  )}
                </div>
                {payInfo.hasEstimated && (
                  <div className="text-[11px] text-stone-600 dark:text-stone-300 tabular-nums flex items-center gap-2 flex-wrap">
                    <span>السعر المتفق: <strong className="font-mono">{payInfo.estimated.toFixed(3)} د.ت</strong></span>
                    {payInfo.paidAmt > 0 && (
                      <span className="text-emerald-700 dark:text-emerald-400 font-bold">
                        · مدفوع: <span className="font-mono">{payInfo.paidAmt.toFixed(3)}</span>
                      </span>
                    )}
                    {payInfo.remainingAmt > 0 && (
                      <span className="text-amber-700 dark:text-amber-400 font-bold">
                        · متبقي: <span className="font-mono">{payInfo.remainingAmt.toFixed(3)}</span>
                      </span>
                    )}
                  </div>
                )}
              </div>

              {payError && (
                <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300 text-[11px] font-bold">
                  {payError}
                </div>
              )}

              <form onSubmit={handleConfirmPrepay} className="space-y-3">
                <div>
                  <label className="block text-[11px] text-stone-700 dark:text-stone-300 mb-1.5 font-extrabold">
                    المبلغ المستلم الآن (د.ت)
                  </label>
                  <input
                    type="number"
                    step="0.001"
                    min="0"
                    autoFocus
                    placeholder="مثال: 40.000"
                    value={payAmount}
                    onChange={e => {
                      setPayAmount(e.target.value);
                      if (payError) setPayError('');
                    }}
                    className="w-full bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 px-3.5 py-2.5 rounded-xl text-base text-stone-900 dark:text-stone-100 font-mono font-extrabold text-center tabular-nums focus:ring-2 focus:ring-sky-700/30 focus:border-sky-700 focus:outline-none"
                  />
                  <p className="text-[10px] text-stone-500 dark:text-stone-400 mt-1.5 text-center leading-relaxed">
                    سيُسجَّل المبلغ فوراً في <span className="font-bold text-stone-700 dark:text-stone-200">الكاسة والمبيعات</span> ويبقى الهاتف في قائمة الصيانة حتى يُسلَّم للحريف.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <span className="block text-[10px] text-stone-500 dark:text-stone-400 font-bold">اقتراحات سريعة:</span>
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_REPAIR_PRICES.map(val => {
                      const active = Number(payAmount) === val;
                      return (
                        <button
                          key={val}
                          type="button"
                          onClick={() => {
                            setPayAmount(String(val));
                            if (payError) setPayError('');
                          }}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold border transition-colors cursor-pointer tabular-nums ${
                            active
                              ? 'bg-sky-700 text-white border-sky-700'
                              : 'bg-stone-50 dark:bg-stone-800 text-stone-700 dark:text-stone-200 border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-700'
                          }`}
                        >
                          {val} د.ت
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="submit"
                    disabled={isRecordingPay}
                    className="bg-sky-700 hover:bg-sky-800 disabled:opacity-60 text-white font-bold py-2.5 rounded-xl text-xs cursor-pointer transition-colors flex items-center justify-center gap-1.5"
                  >
                    <Banknote size={14} />
                    <span>{isRecordingPay ? 'جاري التسجيل...' : 'تأكيد القبض في الكاسة'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={isRecordingPay}
                    onClick={closePayModal}
                    className="bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-600 dark:text-stone-300 font-bold py-2.5 rounded-xl text-xs cursor-pointer transition-colors"
                  >
                    إلغاء
                  </button>
                </div>
              </form>
            </div>
          </div>
        );
      })()}

      {/* Deliver & Record Price Modal */}
      {deliverTicket && (() => {
        const payInfo = getRepairPaymentInfo(deliverTicket);
        const isUnrepairable = normalizeRepairStatus(deliverTicket.status) === 'unrepairable';
        const showPriceInput = !payInfo.isFullyPaid || showExtraCharge;
        return (
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in font-sans"
            dir="rtl"
            onClick={closeDeliverModal}
            onKeyDown={e => {
              if (e.key === 'Escape') closeDeliverModal();
            }}
          >
              <div
                className="bg-white dark:bg-stone-900 rounded-3xl border border-stone-200 dark:border-stone-800 p-5 sm:p-6 w-full max-w-md max-h-[92vh] overflow-y-auto shadow-2xl animate-scale-up space-y-3.5"
                onClick={e => e.stopPropagation()}
              >
              <div className="flex items-center justify-between border-b border-stone-100 dark:border-stone-800 pb-3">
                <h3 className="font-extrabold text-stone-900 dark:text-stone-100 text-sm flex items-center gap-1.5">
                  {deliverMode === 'debt' ? (
                    <CreditCard size={16} className="text-rose-700 dark:text-rose-400" />
                  ) : (
                    <CheckCircle2 size={16} className="text-emerald-700 dark:text-emerald-400" />
                  )}
                  <span>
                    {deliverMode === 'debt'
                      ? 'تسليم الهاتف بدين (آجل)'
                      : payInfo.isFullyPaid
                        ? 'تسليم الهاتف (خالص مسبقاً)'
                        : payInfo.isPartiallyPaid
                          ? 'تسليم الهاتف واستكمال المبلغ'
                          : 'تسليم الهاتف وتسجيل السعر بالكاسة'}
                  </span>
                </h3>
                <button
                  type="button"
                  onClick={closeDeliverModal}
                  className="text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 p-1 rounded-lg cursor-pointer"
                  aria-label="إغلاق"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="p-3 rounded-xl bg-stone-50 dark:bg-stone-800/70 border border-stone-200/80 dark:border-stone-700/80 space-y-1 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-extrabold text-stone-900 dark:text-stone-100">
                    <span dir="ltr" className="inline-block">{deliverTicket.phoneModel}</span>
                  </span>
                  {deliverTicket.customerPhone && (
                    <span dir="ltr" className="font-mono text-[11px] font-bold text-stone-600 dark:text-stone-300 tabular-nums">
                      {deliverTicket.customerPhone}
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-red-800 dark:text-red-300 font-bold">
                  {(Array.isArray(deliverTicket.faults) ? deliverTicket.faults : []).join(' · ') || 'غير محدد'}
                  {deliverTicket.faultNote ? ` — ${deliverTicket.faultNote}` : ''}
                </div>
              </div>

              {payInfo.isFullyPaid && (
                <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/45 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 text-xs space-y-0.5 tabular-nums">
                  <div className="font-extrabold">
                    تم الدفع مسبقاً: <span className="font-mono">{payInfo.paidAmt.toFixed(3)} د.ت</span>
                  </div>
                  <p className="text-[10.5px] text-emerald-800/85 dark:text-emerald-300/90">
                    لا يوجد مبلغ متبقي — لن يُسجَّل أي مبلغ مكرر في الكاسة عند التسليم.
                    {deliverTicket.paidAt ? ` (بتاريخ ${formatDateTimeTN(deliverTicket.paidAt)})` : ''}
                  </p>
                </div>
              )}

              {payInfo.isPartiallyPaid && (
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/45 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-[11px] flex items-center justify-between gap-2 flex-wrap tabular-nums font-bold">
                  <span>السعر: <span className="font-mono">{payInfo.estimated.toFixed(3)}</span></span>
                  <span className="text-emerald-700 dark:text-emerald-400">مدفوع: <span className="font-mono">{payInfo.paidAmt.toFixed(3)}</span></span>
                  <span className="text-red-700 dark:text-red-400">المتبقي: <span className="font-mono">{payInfo.remainingAmt.toFixed(3)} د.ت</span></span>
                </div>
              )}

              {deliverError && (
                <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300 text-[11px] font-bold">
                  {deliverError}
                </div>
              )}

              <form onSubmit={e => handleConfirmDeliver(e, false, false)} className="space-y-3">
                {showPriceInput ? (
                  <>
                    {/* Cash vs Debt mode toggle */}
                    {!isUnrepairable && (
                      <div className="grid grid-cols-2 gap-1 p-1 bg-stone-100 dark:bg-stone-800 rounded-xl">
                        <button
                          type="button"
                          onClick={() => {
                            setDeliverMode('cash');
                            setDeliverError('');
                          }}
                          className={`py-1.5 px-2 rounded-lg text-[11px] font-bold transition-colors cursor-pointer flex items-center justify-center gap-1 ${
                            deliverMode === 'cash'
                              ? 'bg-emerald-700 text-white shadow-xs'
                              : 'text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white'
                          }`}
                        >
                          <CheckCircle2 size={12} />
                          <span>تسليم خالص (كاش)</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDeliverMode('debt');
                            setDeliverError('');
                          }}
                          className={`py-1.5 px-2 rounded-lg text-[11px] font-bold transition-colors cursor-pointer flex items-center justify-center gap-1 ${
                            deliverMode === 'debt'
                              ? 'bg-rose-700 text-white shadow-xs'
                              : 'text-stone-600 dark:text-stone-300 hover:text-rose-700 dark:hover:text-rose-300'
                          }`}
                        >
                          <CreditCard size={12} />
                          <span>تسليم بدين</span>
                        </button>
                      </div>
                    )}

                    <div>
                      <label className="block text-[11px] text-stone-700 dark:text-stone-300 mb-1.5 font-extrabold">
                        {deliverMode === 'debt'
                          ? payInfo.paidAmt > 0
                            ? 'المبلغ المتبقي للتسجيل كدين (د.ت)'
                            : 'مبلغ التصليح المسجّل كدين (د.ت)'
                          : payInfo.paidAmt > 0
                            ? 'المبلغ الإضافي المستلم الآن (د.ت)'
                            : 'المبلغ المستلم من الحريف (د.ت)'}
                      </label>
                      <input
                        type="number"
                        step="0.001"
                        min="0"
                        autoFocus
                        placeholder="مثال: 45.000"
                        value={deliverPrice}
                        onChange={e => {
                          setDeliverPrice(e.target.value);
                          if (deliverError) setDeliverError('');
                        }}
                        className={`w-full bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 px-3.5 py-2.5 rounded-xl text-base text-stone-900 dark:text-stone-100 font-mono font-extrabold text-center tabular-nums focus:ring-2 focus:outline-none ${
                          deliverMode === 'debt'
                            ? 'focus:ring-rose-700/30 focus:border-rose-700'
                            : 'focus:ring-emerald-700/30 focus:border-emerald-700'
                        }`}
                      />
                      {deliverMode === 'cash' && (
                        <p className="text-[10px] text-stone-500 dark:text-stone-400 mt-1.5 text-center leading-relaxed">
                          سيُسجَّل {payInfo.paidAmt > 0 ? 'المبلغ الإضافي فقط' : 'المبلغ'} في <span className="font-bold text-stone-700 dark:text-stone-200">الكاسة ومبيعات الخدمات</span> ويُحذف الهاتف تلقائياً من قاعدة البيانات لتوفير المساحة.
                        </p>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <span className="block text-[10px] text-stone-500 dark:text-stone-400 font-bold">اقتراحات سريعة للسعر:</span>
                      <div className="flex flex-wrap gap-1.5">
                        {QUICK_REPAIR_PRICES.map(val => {
                          const active = Number(deliverPrice) === val;
                          return (
                            <button
                              key={val}
                              type="button"
                              onClick={() => {
                                setDeliverPrice(String(val));
                                if (deliverError) setDeliverError('');
                              }}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold border transition-colors cursor-pointer tabular-nums ${
                                active
                                  ? deliverMode === 'debt'
                                    ? 'bg-rose-700 text-white border-rose-700'
                                    : 'bg-emerald-700 text-white border-emerald-700'
                                  : 'bg-stone-50 dark:bg-stone-800 text-stone-700 dark:text-stone-200 border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-700'
                              }`}
                            >
                              {val} د.ت
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Debt fields */}
                    {deliverMode === 'debt' && !isUnrepairable && (
                      <div className="p-3 rounded-2xl bg-rose-50/75 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-800/80 space-y-2.5">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <div>
                            <label className="block text-[10px] text-stone-700 dark:text-stone-300 mb-1 font-extrabold">
                              اسم الحريف <span className="text-red-700">*</span>
                            </label>
                            <input
                              type="text"
                              placeholder="اسم صاحب الدين"
                              value={debtCustomerName}
                              onChange={e => {
                                setDebtCustomerName(e.target.value);
                                if (deliverError) setDeliverError('');
                              }}
                              className="w-full bg-white dark:bg-stone-900 border border-rose-200 dark:border-rose-700/80 px-2.5 py-1.5 rounded-xl text-xs text-stone-900 dark:text-stone-100 font-bold focus:ring-2 focus:ring-rose-500/30 focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] text-stone-600 dark:text-stone-400 mb-1 font-medium">
                              رقم الهاتف (اختياري)
                            </label>
                            <input
                              type="tel"
                              dir="ltr"
                              placeholder="98 123 456"
                              value={debtCustomerPhone}
                              onChange={e => setDebtCustomerPhone(e.target.value)}
                              className="w-full bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 px-2.5 py-1.5 rounded-xl text-xs text-stone-900 dark:text-stone-100 font-mono text-left focus:ring-2 focus:ring-rose-500/30 focus:outline-none"
                            />
                          </div>
                        </div>

                        {debtCustomerSuggestions.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {debtCustomerSuggestions.slice(0, 3).map((sug, i) => (
                              <button
                                key={`${sug.canonicalName}-${sug.phone || i}`}
                                type="button"
                                onClick={() => {
                                  setDebtCustomerName(sug.canonicalName);
                                  if (sug.phone) setDebtCustomerPhone(sug.phone);
                                }}
                                className="bg-white dark:bg-stone-900 hover:bg-rose-100 dark:hover:bg-rose-900/40 text-stone-800 dark:text-stone-200 px-2 py-0.5 rounded-full text-[10px] border border-rose-200 dark:border-rose-800 cursor-pointer flex items-center gap-1"
                              >
                                <span>{sug.canonicalName}</span>
                                {sug.totalRemaining > 0 && (
                                  <span className="text-rose-700 dark:text-rose-400 font-mono font-bold tabular-nums">
                                    ({sug.totalRemaining.toFixed(3)})
                                  </span>
                                )}
                              </button>
                            ))}
                          </div>
                        )}

                        <div>
                          <label className="block text-[10px] text-stone-600 dark:text-stone-400 mb-1 font-medium">
                            دفعة أولى مدفوعة الآن (اختياري)
                          </label>
                          <input
                            type="number"
                            step="0.001"
                            min="0"
                            placeholder="0.000"
                            value={debtDownPayment}
                            onChange={e => {
                              setDebtDownPayment(e.target.value);
                              if (deliverError) setDeliverError('');
                            }}
                            className="w-full bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 px-2.5 py-1.5 rounded-xl text-xs text-stone-900 dark:text-stone-100 font-mono text-center tabular-nums focus:ring-2 focus:ring-rose-500/30 focus:outline-none"
                          />
                          {(() => {
                            const total = parseFloat(deliverPrice);
                            const dp = parseFloat(debtDownPayment);
                            if (Number.isFinite(total) && total > 0 && Number.isFinite(dp) && dp > 0 && dp < total) {
                              return (
                                <p className="text-[10px] font-bold text-rose-800 dark:text-rose-300 mt-1 text-center tabular-nums">
                                  في الكاسة الآن: {dp.toFixed(3)} د.ت · المتبقي دين: {(total - dp).toFixed(3)} د.ت
                                </p>
                              );
                            }
                            return null;
                          })()}
                        </div>

                        <div className="space-y-1">
                          <div className="flex items-center justify-between">
                            <label className="text-[10px] text-stone-600 dark:text-stone-400 font-medium flex items-center gap-1">
                              <Calendar size={11} className="text-rose-700 dark:text-rose-400" />
                              <span>تاريخ خلاص الدين (اختياري)</span>
                            </label>
                            {debtDueDate && (
                              <button
                                type="button"
                                onClick={() => setDebtDueDate('')}
                                className="text-[10px] text-stone-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                              >
                                مسح
                              </button>
                            )}
                          </div>
                          <SmartDateInput
                            value={debtDueDate}
                            onChange={setDebtDueDate}
                            className="w-full bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 px-2.5 py-1.5 rounded-xl text-xs text-stone-900 dark:text-stone-100 font-mono tabular-nums focus:ring-2 focus:ring-rose-500/30 focus:outline-none"
                          />
                          <div className="flex items-center gap-1 flex-wrap">
                            {DUE_DATE_PRESETS.map(preset => {
                              const target = addDaysISO(preset.days);
                              const isSelected = debtDueDate === target;
                              return (
                                <button
                                  key={preset.days}
                                  type="button"
                                  onClick={() => setDebtDueDate(target)}
                                  className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border transition-colors cursor-pointer ${
                                    isSelected
                                      ? 'bg-rose-700 text-white border-rose-700'
                                      : 'bg-white hover:bg-stone-100 dark:bg-stone-900 dark:hover:bg-stone-800 text-stone-600 dark:text-stone-300 border-stone-200 dark:border-stone-700'
                                  }`}
                                >
                                  {preset.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="text-center">
                    <button
                      type="button"
                      onClick={() => setShowExtraCharge(true)}
                      className="text-[11px] font-bold text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200 underline cursor-pointer"
                    >
                      هل هناك مبلغ إضافي عند التسليم؟
                    </button>
                  </div>
                )}

                <div className="space-y-2 pt-1">
                  {payInfo.paidAmt > 0 && isUnrepairable ? (
                    <>
                      <button
                        type="button"
                        disabled={isDelivering}
                        onClick={e => handleConfirmDeliver(e, true, true)}
                        className="w-full bg-rose-700 hover:bg-rose-800 disabled:opacity-60 text-white font-bold py-2.5 rounded-xl text-xs cursor-pointer transition-colors flex items-center justify-center gap-1.5 shadow-xs"
                      >
                        <RotateCcw size={14} />
                        <span>
                          {isDelivering
                            ? 'جاري الإرجاع...'
                            : `إرجاع المبلغ للحريف (${payInfo.paidAmt.toFixed(3)} د.ت) وحذف السجل`}
                        </span>
                      </button>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          disabled={isDelivering}
                          onClick={e => handleConfirmDeliver(e, true, false)}
                          className="bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-200 font-bold py-2 rounded-xl text-[11px] cursor-pointer transition-colors"
                        >
                          إرجاع الهاتف بدون رد المبلغ
                        </button>
                        <button
                          type="button"
                          disabled={isDelivering}
                          onClick={closeDeliverModal}
                          className="bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-600 dark:text-stone-300 font-bold py-2 rounded-xl text-[11px] cursor-pointer transition-colors"
                        >
                          إلغاء
                        </button>
                      </div>
                    </>
                  ) : payInfo.isFullyPaid && !showExtraCharge ? (
                    <>
                      <button
                        type="button"
                        disabled={isDelivering}
                        onClick={e => handleConfirmDeliver(e, true, false)}
                        className="w-full bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white font-bold py-2.5 rounded-xl text-xs cursor-pointer transition-colors flex items-center justify-center gap-1.5 shadow-xs"
                      >
                        <CheckCircle2 size={15} />
                        <span>{isDelivering ? 'جاري التسليم...' : 'تأكيد التسليم وحذف السجل'}</span>
                      </button>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          disabled={isDelivering}
                          onClick={e => handleConfirmDeliver(e, true, true)}
                          className="bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/50 dark:hover:bg-rose-900/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 font-bold py-2 rounded-xl text-[11px] cursor-pointer transition-colors flex items-center justify-center gap-1"
                        >
                          <RotateCcw size={12} />
                          <span>رد {payInfo.paidAmt.toFixed(3)} د.ت</span>
                        </button>
                        <button
                          type="button"
                          disabled={isDelivering}
                          onClick={closeDeliverModal}
                          className="bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-600 dark:text-stone-300 font-bold py-2 rounded-xl text-[11px] cursor-pointer transition-colors"
                        >
                          إلغاء
                        </button>
                      </div>
                    </>
                  ) : isUnrepairable ? (
                    <>
                      <button
                        type="button"
                        disabled={isDelivering}
                        onClick={e => handleConfirmDeliver(e, true, false)}
                        className="w-full bg-stone-900 hover:bg-stone-800 dark:bg-stone-100 dark:hover:bg-white dark:text-stone-900 disabled:opacity-60 text-white font-bold py-2.5 rounded-xl text-xs cursor-pointer transition-colors flex items-center justify-center gap-1.5 shadow-xs"
                      >
                        <CheckCircle2 size={15} />
                        <span>{isDelivering ? 'جاري التسليم والحذف...' : 'إرجاع بدون مبلغ وحذف من قاعدة البيانات'}</span>
                      </button>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="submit"
                          disabled={isDelivering}
                          className="bg-emerald-700 hover:bg-emerald-800 text-white font-bold py-2 rounded-xl text-[11px] cursor-pointer transition-colors"
                        >
                          تسليم بمبلغ
                        </button>
                        <button
                          type="button"
                          disabled={isDelivering}
                          onClick={closeDeliverModal}
                          className="bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-600 dark:text-stone-300 font-bold py-2 rounded-xl text-[11px] cursor-pointer transition-colors"
                        >
                          إلغاء
                        </button>
                      </div>
                    </>
                  ) : deliverMode === 'debt' ? (
                    <div className="grid grid-cols-[1.6fr_1fr] gap-2">
                      <button
                        type="submit"
                        disabled={isDelivering}
                        className="bg-rose-700 hover:bg-rose-800 disabled:opacity-60 text-white font-bold py-2.5 rounded-xl text-xs cursor-pointer transition-colors flex items-center justify-center gap-1.5 shadow-xs"
                      >
                        <CreditCard size={14} />
                        <span>{isDelivering ? 'جاري التسجيل...' : 'تأكيد التسليم بدين'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={isDelivering}
                        onClick={closeDeliverModal}
                        className="bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-600 dark:text-stone-300 font-bold py-2.5 rounded-xl text-xs cursor-pointer transition-colors"
                      >
                        إلغاء
                      </button>
                    </div>
                  ) : (
                    <>
                      <button
                        type="submit"
                        disabled={isDelivering}
                        className="w-full bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white font-bold py-2.5 rounded-xl text-xs cursor-pointer transition-colors flex items-center justify-center gap-1.5 shadow-xs"
                      >
                        <CheckCircle2 size={15} />
                        <span>
                          {isDelivering
                            ? 'جاري التسليم والتسجيل...'
                            : payInfo.paidAmt > 0
                              ? 'تأكيد التسليم وتسجيل المبلغ الإضافي'
                              : 'تأكيد التسليم والتسجيل في الكاسة'}
                        </span>
                      </button>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          disabled={isDelivering}
                          onClick={e => handleConfirmDeliver(e, true, false)}
                          className="bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-200 font-bold py-2 rounded-xl text-[11px] cursor-pointer transition-colors"
                        >
                          {payInfo.paidAmt > 0 ? 'تسليم بدون مبلغ إضافي' : 'تسليم بدون مبلغ (إرجاع)'}
                        </button>
                        <button
                          type="button"
                          disabled={isDelivering}
                          onClick={closeDeliverModal}
                          className="bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-600 dark:text-stone-300 font-bold py-2 rounded-xl text-[11px] cursor-pointer transition-colors"
                        >
                          إلغاء
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </form>
            </div>
          </div>
        );
      })()}

      {/* Printable Repair Receipt Modal */}
      <RepairReceiptModal ticket={receiptTicket} onClose={closeReceiptModal} />
    </div>
  );
});
