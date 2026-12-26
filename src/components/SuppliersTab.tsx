import React, { useState, useMemo, useRef, useDeferredValue } from 'react';
import {
  Plus, Minus, Search, PhoneCall, Pencil, Trash2, ChevronDown, ChevronUp,
  CheckCircle, Building2, X, ArrowUpDown, Layers, Users, History, Check
} from 'lucide-react';
import { SupplierDebt } from '../types';

export interface AddSupplierDebtPayload {
  supplierName: string;
  supplierPhone?: string;
  amount: number;
  downPayment?: number;
  note?: string;
}

export interface PaySupplierDebtPayload {
  mode: 'group' | 'single';
  debtIds: string[];
  supplierName: string;
  amount: number;
  note?: string;
}

interface SupplierGroup {
  key: string;
  supplierName: string;
  supplierPhone: string;
  openDebts: SupplierDebt[];
  allDebts: SupplierDebt[];
  totalAmount: number;
  totalPaid: number;
  totalRemaining: number;
  oldestDate: string;
  newestDate: string;
}

type SupplierSortOption = 'highest_amount' | 'oldest' | 'newest' | 'name_asc';
type SupplierViewMode = 'grouped' | 'flat' | 'settled';

interface SuppliersTabProps {
  supplierDebts: SupplierDebt[];
  onAddSupplierDebt: (payload: AddSupplierDebtPayload) => Promise<boolean>;
  onPaySupplierDebt: (payload: PaySupplierDebtPayload) => Promise<boolean>;
  onEditSupplierInfo: (debtIds: string[], newName: string, newPhone: string) => Promise<boolean>;
  onDeleteSupplierDebt: (debtId: string) => Promise<void>;
}

const SORT_STORAGE_KEY = 'yosri_supplier_debt_sort_v1';

function readSavedSort(): SupplierSortOption {
  try {
    const raw = localStorage.getItem(SORT_STORAGE_KEY);
    if (raw === 'highest_amount' || raw === 'oldest' || raw === 'newest' || raw === 'name_asc') {
      return raw;
    }
  } catch {
    // ignore storage errors
  }
  return 'highest_amount';
}

function roundTND3(val: number): number {
  return Math.round(val * 1000) / 1000;
}

export function formatSupplierAmount(val: number): string {
  const n = Math.round((Number(val) || 0) * 1000) / 1000;
  const [intPart, decPart] = n.toString().split('.');
  const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return decPart ? `${formattedInt}.${decPart}` : formattedInt;
}

function formatInputPlain(val: number): string {
  const n = roundTND3(val);
  return String(n);
}

function normalizeSupplierKey(name: string): string {
  return (name || '')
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
    .replace(/\s+/g, ' ')
    .trim();
}

function formatDateTN(dateStr?: string): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('fr-TN');
}

function getDebtRemaining(d: SupplierDebt): number {
  return Math.max(0, roundTND3((d.amount || 0) - (d.paid || 0)));
}

function getDaysElapsed(dateStr?: string): number {
  if (!dateStr) return 0;
  const ts = new Date(dateStr).getTime();
  if (Number.isNaN(ts)) return 0;
  return Math.max(0, Math.floor((Date.now() - ts) / (1000 * 60 * 60 * 24)));
}

export const SuppliersTab: React.FC<SuppliersTabProps> = ({
  supplierDebts,
  onAddSupplierDebt,
  onPaySupplierDebt,
  onEditSupplierInfo,
  onDeleteSupplierDebt
}) => {
  // Add form state
  const [supplierName, setSupplierName] = useState('');
  const [supplierPhone, setSupplierPhone] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [downPaymentInput, setDownPaymentInput] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const formRef = useRef<HTMLDivElement>(null);
  const amountRef = useRef<HTMLInputElement>(null);

  // List filters
  const [searchQuery, setSearchQuery] = useState('');
  const deferredSearch = useDeferredValue(searchQuery);
  const [viewMode, setViewMode] = useState<SupplierViewMode>('grouped');
  const [sortBy, setSortBy] = useState<SupplierSortOption>(readSavedSort);
  const [expandedKeys, setExpandedKeys] = useState<Record<string, boolean>>({});
  const [expandedPayments, setExpandedPayments] = useState<Record<string, boolean>>({});

  // Modals state
  const [payTarget, setPayTarget] = useState<{
    mode: 'group' | 'single';
    supplierName: string;
    debtIds: string[];
    maxAmount: number;
    subtitle?: string;
  } | null>(null);
  const [payAmountInput, setPayAmountInput] = useState('');
  const [payNoteInput, setPayNoteInput] = useState('');
  const [payError, setPayError] = useState('');
  const [isPaying, setIsPaying] = useState(false);

  const [editSupplierTarget, setEditSupplierTarget] = useState<{
    group: SupplierGroup;
    name: string;
    phone: string;
  } | null>(null);
  const [isSavingSupplier, setIsSavingSupplier] = useState(false);

  const [quickAddTarget, setQuickAddTarget] = useState<SupplierGroup | null>(null);
  const [quickAddAmount, setQuickAddAmount] = useState('');
  const [quickAddNote, setQuickAddNote] = useState('');
  const [quickAddError, setQuickAddError] = useState('');
  const [isQuickAdding, setIsQuickAdding] = useState(false);

  const handleSortChange = (opt: SupplierSortOption) => {
    setSortBy(opt);
    try {
      localStorage.setItem(SORT_STORAGE_KEY, opt);
    } catch {
      // ignore
    }
  };

  // Group ALL suppliers (for autocomplete suggestions) and OPEN supplier groups (for main list)
  const { allSupplierDirectory, openSupplierGroups, openFlatDebts, settledDebts, stats } = useMemo(() => {
    const map = new Map<string, SupplierGroup>();
    const openFlat: SupplierDebt[] = [];
    const settled: SupplierDebt[] = [];

    let totalRemainingAll = 0;
    let totalPaidAll = 0;

    for (const d of supplierDebts) {
      const rem = getDebtRemaining(d);
      const isOpen = d.status === 'open' && rem > 0.001;
      const key = normalizeSupplierKey(d.supplierName) || d.id;

      let grp = map.get(key);
      if (!grp) {
        grp = {
          key,
          supplierName: d.supplierName.trim(),
          supplierPhone: (d.supplierPhone || '').trim(),
          openDebts: [],
          allDebts: [],
          totalAmount: 0,
          totalPaid: 0,
          totalRemaining: 0,
          oldestDate: d.date,
          newestDate: d.date
        };
        map.set(key, grp);
      } else {
        if (!grp.supplierPhone && d.supplierPhone?.trim()) {
          grp.supplierPhone = d.supplierPhone.trim();
        }
        if (d.date < grp.oldestDate) grp.oldestDate = d.date;
        if (d.date > grp.newestDate) grp.newestDate = d.date;
      }

      grp.allDebts.push(d);
      totalPaidAll = roundTND3(totalPaidAll + (d.paid || 0));

      if (isOpen) {
        openFlat.push(d);
        grp.openDebts.push(d);
        grp.totalAmount = roundTND3(grp.totalAmount + (d.amount || 0));
        grp.totalPaid = roundTND3(grp.totalPaid + (d.paid || 0));
        grp.totalRemaining = roundTND3(grp.totalRemaining + rem);
        totalRemainingAll = roundTND3(totalRemainingAll + rem);
      } else {
        settled.push(d);
      }
    }

    const directory = Array.from(map.values()).sort((a, b) => b.totalRemaining - a.totalRemaining);
    const openGroups = directory.filter(g => g.openDebts.length > 0);

    for (const g of openGroups) {
      g.openDebts.sort((a, b) => (new Date(a.date).getTime() || 0) - (new Date(b.date).getTime() || 0));
    }

    settled.sort((a, b) => (new Date(b.date).getTime() || 0) - (new Date(a.date).getTime() || 0));

    return {
      allSupplierDirectory: directory,
      openSupplierGroups: openGroups,
      openFlatDebts: openFlat,
      settledDebts: settled,
      stats: {
        totalRemainingAll,
        totalPaidAll,
        activeSuppliersCount: openGroups.length,
        openInvoicesCount: openFlat.length
      }
    };
  }, [supplierDebts]);

  // Autocomplete suggestions for add form
  const deferredName = useDeferredValue(supplierName);
  const nameSuggestions = useMemo(() => {
    const q = normalizeSupplierKey(deferredName);
    if (!q) return allSupplierDirectory.slice(0, 5);
    return allSupplierDirectory
      .filter(g => {
        const k = normalizeSupplierKey(g.supplierName);
        if (k === q) return false;
        return k.includes(q) || (g.supplierPhone && g.supplierPhone.includes(q));
      })
      .slice(0, 5);
  }, [deferredName, allSupplierDirectory]);

  // Filtered & sorted groups
  const filteredGroups = useMemo(() => {
    const q = normalizeSupplierKey(deferredSearch);
    const list = openSupplierGroups.filter(g => {
      if (!q) return true;
      if (normalizeSupplierKey(g.supplierName).includes(q)) return true;
      if (g.supplierPhone && g.supplierPhone.toLowerCase().includes(q)) return true;
      return g.openDebts.some(d => normalizeSupplierKey(d.note || '').includes(q));
    });

    return [...list].sort((a, b) => {
      switch (sortBy) {
        case 'highest_amount':
          return b.totalRemaining - a.totalRemaining;
        case 'oldest':
          return (new Date(a.oldestDate).getTime() || 0) - (new Date(b.oldestDate).getTime() || 0);
        case 'newest':
          return (new Date(b.newestDate).getTime() || 0) - (new Date(a.newestDate).getTime() || 0);
        case 'name_asc':
          return a.supplierName.localeCompare(b.supplierName, 'ar');
        default:
          return b.totalRemaining - a.totalRemaining;
      }
    });
  }, [openSupplierGroups, deferredSearch, sortBy]);

  const filteredFlatDebts = useMemo(() => {
    const q = normalizeSupplierKey(deferredSearch);
    const list = openFlatDebts.filter(d => {
      if (!q) return true;
      if (normalizeSupplierKey(d.supplierName).includes(q)) return true;
      if (d.supplierPhone && d.supplierPhone.toLowerCase().includes(q)) return true;
      if (normalizeSupplierKey(d.note || '').includes(q)) return true;
      return false;
    });

    return [...list].sort((a, b) => {
      switch (sortBy) {
        case 'highest_amount':
          return getDebtRemaining(b) - getDebtRemaining(a);
        case 'oldest':
          return (new Date(a.date).getTime() || 0) - (new Date(b.date).getTime() || 0);
        case 'newest':
          return (new Date(b.date).getTime() || 0) - (new Date(a.date).getTime() || 0);
        case 'name_asc':
          return a.supplierName.localeCompare(b.supplierName, 'ar');
        default:
          return getDebtRemaining(b) - getDebtRemaining(a);
      }
    });
  }, [openFlatDebts, deferredSearch, sortBy]);

  const filteredSettledDebts = useMemo(() => {
    const q = normalizeSupplierKey(deferredSearch);
    return settledDebts.filter(d => {
      if (!q) return true;
      if (normalizeSupplierKey(d.supplierName).includes(q)) return true;
      if (d.supplierPhone && d.supplierPhone.toLowerCase().includes(q)) return true;
      if (normalizeSupplierKey(d.note || '').includes(q)) return true;
      return false;
    });
  }, [settledDebts, deferredSearch]);

  const parsedAmount = parseFloat(amountInput || '0');
  const parsedDown = parseFloat(downPaymentInput || '0');
  const previewRemaining =
    Number.isFinite(parsedAmount) && parsedAmount > 0 && Number.isFinite(parsedDown) && parsedDown > 0
      ? Math.max(0, roundTND3(parsedAmount - parsedDown))
      : 0;

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const cleanName = supplierName.trim();
    if (!cleanName) {
      setFormError('الرجاء إدخال اسم الفورنيسور');
      return;
    }
    const amt = parseFloat(amountInput);
    if (!Number.isFinite(amt) || amt <= 0) {
      setFormError('الرجاء إدخال مبلغ فاتورة صحيح أكبر من 0');
      return;
    }
    const down = downPaymentInput.trim() ? parseFloat(downPaymentInput) : 0;
    if (!Number.isFinite(down) || down < 0) {
      setFormError('قيمة التسبيق غير صالحة');
      return;
    }
    if (down > amt + 0.0001) {
      setFormError('التسبيق لا يمكن أن يكون أكبر من مبلغ الفاتورة');
      return;
    }

    setIsSubmitting(true);
    try {
      const ok = await onAddSupplierDebt({
        supplierName: cleanName,
        supplierPhone: supplierPhone.trim() || undefined,
        amount: roundTND3(amt),
        downPayment: roundTND3(down),
        note: noteInput.trim() || undefined
      });
      if (ok) {
        setSupplierName('');
        setSupplierPhone('');
        setAmountInput('');
        setDownPaymentInput('');
        setNoteInput('');
        setFormError('');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleQuickAddForSupplier = (group: SupplierGroup) => {
    setQuickAddTarget(group);
    setQuickAddAmount('');
    setQuickAddNote('');
    setQuickAddError('');
  };

  const handleConfirmQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickAddTarget || isQuickAdding) return;
    setQuickAddError('');
    const amt = parseFloat(quickAddAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      setQuickAddError('الرجاء إدخال مبلغ صحيح أكبر من 0');
      return;
    }
    setIsQuickAdding(true);
    try {
      const ok = await onAddSupplierDebt({
        supplierName: quickAddTarget.supplierName,
        supplierPhone: quickAddTarget.supplierPhone || undefined,
        amount: roundTND3(amt),
        note: quickAddNote.trim() || undefined
      });
      if (ok) {
        setQuickAddTarget(null);
      }
    } finally {
      setIsQuickAdding(false);
    }
  };

  const openPayGroupModal = (group: SupplierGroup) => {
    const orderedIds = [...group.openDebts]
      .sort((a, b) => (new Date(a.date).getTime() || 0) - (new Date(b.date).getTime() || 0))
      .map(d => d.id);
    setPayTarget({
      mode: 'group',
      supplierName: group.supplierName,
      debtIds: orderedIds,
      maxAmount: group.totalRemaining,
      subtitle: `${group.openDebts.length} ${group.openDebts.length === 1 ? 'فاتورة مفتوحة' : 'فواتير مفتوحة'}`
    });
    setPayAmountInput(formatInputPlain(group.totalRemaining));
    setPayNoteInput('');
    setPayError('');
  };

  const openPaySingleModal = (debt: SupplierDebt) => {
    const rem = getDebtRemaining(debt);
    setPayTarget({
      mode: 'single',
      supplierName: debt.supplierName,
      debtIds: [debt.id],
      maxAmount: rem,
      subtitle: debt.note ? debt.note : `فاتورة بتاريخ ${formatDateTN(debt.date)}`
    });
    setPayAmountInput(formatInputPlain(rem));
    setPayNoteInput('');
    setPayError('');
  };

  const handleConfirmPay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget || isPaying) return;
    setPayError('');
    const amt = parseFloat(payAmountInput);
    if (!Number.isFinite(amt) || amt <= 0) {
      setPayError('الرجاء إدخال مبلغ دفع صحيح أكبر من 0');
      return;
    }
    if (amt > payTarget.maxAmount + 0.001) {
      setPayError(`المبلغ يتجاوز الباقي (${formatSupplierAmount(payTarget.maxAmount)} د.ت)`);
      return;
    }

    setIsPaying(true);
    try {
      const ok = await onPaySupplierDebt({
        mode: payTarget.mode,
        debtIds: payTarget.debtIds,
        supplierName: payTarget.supplierName,
        amount: roundTND3(Math.min(amt, payTarget.maxAmount)),
        note: payNoteInput.trim() || undefined
      });
      if (ok) {
        setPayTarget(null);
      }
    } finally {
      setIsPaying(false);
    }
  };

  const handleConfirmEditSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editSupplierTarget || isSavingSupplier) return;
    const cleanName = editSupplierTarget.name.trim();
    if (!cleanName) return;
    setIsSavingSupplier(true);
    try {
      const ok = await onEditSupplierInfo(
        editSupplierTarget.group.allDebts.map(d => d.id),
        cleanName,
        editSupplierTarget.phone.trim()
      );
      if (ok) setEditSupplierTarget(null);
    } finally {
      setIsSavingSupplier(false);
    }
  };

  const renderInvoiceCard = (debt: SupplierDebt, showSupplierHeader: boolean) => {
    const rem = getDebtRemaining(debt);
    const isSettled = debt.status === 'paid' || rem <= 0.001;
    const progressPct = debt.amount > 0 ? Math.min(100, Math.round(((debt.paid || 0) / debt.amount) * 100)) : 0;
    const paymentsList = debt.payments || [];
    const showPayHistory = !!expandedPayments[debt.id];

    const cardTone = isSettled
      ? 'bg-green-50/50 dark:bg-green-950/20 border-green-200 dark:border-green-900/50'
      : 'bg-stone-50/70 dark:bg-stone-800/50 border-stone-200 dark:border-stone-700';

    return (
      <div key={debt.id} className={`rounded-xl border p-3 space-y-2 transition-colors ${cardTone}`}>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-1 min-w-0 flex-1">
            {(showSupplierHeader || isSettled) && (
              <div className="flex flex-wrap items-center gap-1.5">
                {showSupplierHeader && (
                  <span className="font-extrabold text-xs text-stone-900 dark:text-stone-100">
                    {debt.supplierName}
                  </span>
                )}
                {isSettled && (
                  <span className="inline-flex items-center gap-0.5 bg-green-600 text-white text-[10px] font-black px-2 py-0.5 rounded-full">
                    <Check size={10} /> خالص
                  </span>
                )}
              </div>
            )}
            <div className="text-[11px] font-bold text-stone-800 dark:text-stone-200 break-words">
              {debt.note || 'فاتورة / دين بدون تفاصيل'}
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[10px] text-stone-500 dark:text-stone-400 font-medium">
              <span>التاريخ: {formatDateTN(debt.date)}</span>
              {!isSettled && <span>• منذ {getDaysElapsed(debt.date)} يوم</span>}
              {debt.paid > 0 && (
                <span className="font-mono text-green-700 dark:text-green-400 font-bold" dir="ltr">
                  • دُفع: {formatSupplierAmount(debt.paid)} / {formatSupplierAmount(debt.amount)} د.ت
                </span>
              )}
            </div>
          </div>

          <div className="text-left shrink-0">
            <div className={`font-mono font-black text-sm tabular-nums ${isSettled ? 'text-green-700 dark:text-green-400' : 'text-stone-900 dark:text-stone-100'}`}>
              <span dir="ltr">{isSettled ? formatSupplierAmount(debt.amount) : formatSupplierAmount(rem)}</span> د.ت
            </div>
            <div className="text-[9px] text-stone-500 dark:text-stone-400 font-bold">
              {isSettled ? 'إجمالي الفاتورة' : 'المتبقي عليه'}
            </div>
          </div>
        </div>

        {/* Slim progress bar when partially paid */}
        {!isSettled && debt.paid > 0 && (
          <div className="w-full h-1.5 bg-stone-200 dark:bg-stone-700 rounded-full overflow-hidden">
            <div className="h-full bg-green-600 rounded-full transition-all" style={{ width: `${progressPct}%` }} />
          </div>
        )}

        {/* Action buttons */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-stone-200/70 dark:border-stone-700/60">
          <div className="flex flex-wrap items-center gap-1.5">
            {!isSettled && (
              <button
                type="button"
                onClick={() => openPaySingleModal(debt)}
                className="bg-green-700 hover:bg-green-800 text-white font-bold text-[10px] px-2.5 py-1 rounded-lg flex items-center gap-1 cursor-pointer transition-colors"
              >
                <Minus size={11} /> طرح / دفع
              </button>
            )}
            {paymentsList.length > 0 && (
              <button
                type="button"
                onClick={() => setExpandedPayments(prev => ({ ...prev, [debt.id]: !prev[debt.id] }))}
                className="bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/40 text-indigo-800 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/60 font-bold text-[10px] px-2 py-1 rounded-lg flex items-center gap-1 cursor-pointer"
              >
                <History size={11} />
                الدفعات ({paymentsList.length})
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => onDeleteSupplierDebt(debt.id)}
            className="text-stone-400 hover:text-red-700 p-1 rounded-lg cursor-pointer transition-colors"
            title="حذف السجل"
          >
            <Trash2 size={13} />
          </button>
        </div>

        {/* Payments timeline */}
        {showPayHistory && paymentsList.length > 0 && (
          <div className="bg-white/90 dark:bg-stone-900/70 rounded-lg border border-stone-200/80 dark:border-stone-700 p-2 space-y-1">
            {paymentsList.map(p => (
              <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 text-[10px] py-1 border-b last:border-b-0 border-stone-100 dark:border-stone-800">
                <div className="flex items-center gap-1.5 text-stone-600 dark:text-stone-300">
                  <span className="font-mono">{formatDateTN(p.date)}</span>
                  {p.note && <span className="font-bold text-stone-800 dark:text-stone-200">• {p.note}</span>}
                </div>
                <span className="font-mono font-black text-green-700 dark:text-green-400">
                  <span dir="ltr">{formatSupplierAmount(p.amount)}</span> د.ت
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Top KPI Summary Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="bg-stone-900 text-stone-100 rounded-2xl p-4 border border-stone-800 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-[11px] text-amber-400 font-bold block">إجمالي ما يطلبونك الفورنيسارات</span>
            <div className="font-mono text-2xl font-black text-white mt-0.5 tabular-nums">
              <span dir="ltr">{formatSupplierAmount(stats.totalRemainingAll)}</span> <span className="text-sm text-amber-300">د.ت</span>
            </div>
          </div>
          <div className="p-2.5 bg-amber-400/15 text-amber-400 rounded-xl">
            <Building2 size={22} />
          </div>
        </div>

        <div className="bg-indigo-50/80 dark:bg-indigo-950/30 rounded-2xl p-4 border border-indigo-200 dark:border-indigo-800/60 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] text-indigo-800 dark:text-indigo-300 font-bold block">فورنيسارات لهم مستحقات</span>
            <div className="font-mono text-2xl font-black text-indigo-950 dark:text-indigo-100 mt-0.5 tabular-nums">
              {stats.activeSuppliersCount}
              <span className="text-xs font-bold text-indigo-700 dark:text-indigo-300 mr-1.5">
                ({stats.openInvoicesCount} عملية)
              </span>
            </div>
          </div>
          <div className="p-2.5 bg-indigo-100 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 rounded-xl">
            <Users size={22} />
          </div>
        </div>
      </div>

      {/* Main Split Layout: Form + List */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Add Supplier Debt Form */}
        <div
          ref={formRef}
          className="lg:col-span-4 bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 p-5 shadow-xs space-y-3 lg:sticky lg:top-16"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold text-xs text-indigo-900 dark:text-indigo-300 flex items-center gap-1.5">
              <Plus size={16} /> تسجيل فاتورة / دين فورنيسور
            </h3>
            <span className="text-[10px] bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 font-bold px-2 py-0.5 rounded-full">
              خاص بالمدير
            </span>
          </div>

          <form onSubmit={handleAddSubmit} className="space-y-3">
            <div>
              <label className="block text-[10px] text-stone-500 dark:text-stone-400 mb-0.5 font-medium">
                اسم الفورنيسور (المزوّد)
              </label>
              <input
                type="text"
                placeholder="مثال: شركة النور، حسام غروسيس..."
                value={supplierName}
                onChange={e => {
                  setSupplierName(e.target.value);
                  setFormError('');
                }}
                className="w-full bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 px-3 py-2 rounded-xl text-xs text-stone-800 dark:text-stone-100 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              />
              {nameSuggestions.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-1.5">
                  {nameSuggestions.map(sug => (
                    <button
                      key={sug.key}
                      type="button"
                      onClick={() => {
                        setSupplierName(sug.supplierName);
                        if (sug.supplierPhone) setSupplierPhone(sug.supplierPhone);
                      }}
                      className="bg-stone-100 hover:bg-indigo-100 dark:bg-stone-800 dark:hover:bg-indigo-950/60 text-stone-800 dark:text-stone-200 px-2 py-0.5 rounded-full text-[10px] border border-stone-200 dark:border-stone-700 cursor-pointer flex items-center gap-1 transition-colors"
                    >
                      <span>{sug.supplierName}</span>
                      {sug.totalRemaining > 0 && (
                        <span className="font-mono font-bold text-indigo-700 dark:text-indigo-400" dir="ltr">
                          ({formatSupplierAmount(sug.totalRemaining)})
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className="block text-[10px] text-stone-500 dark:text-stone-400 mb-0.5 font-medium">
                رقم الهاتف (اختياري)
              </label>
              <input
                type="text"
                placeholder="مثال: 55123456"
                value={supplierPhone}
                onChange={e => setSupplierPhone(e.target.value)}
                className="w-full bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 px-3 py-2 rounded-xl text-xs font-mono text-stone-800 dark:text-stone-100 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] text-stone-500 dark:text-stone-400 mb-0.5 font-medium">
                    مبلغ الفاتورة (بالدينار)
                  </label>
                  <input
                    ref={amountRef}
                    type="number"
                    step="any"
                    min="0"
                    placeholder="مثال: 960"
                    value={amountInput}
                    onChange={e => {
                      setAmountInput(e.target.value);
                      setFormError('');
                    }}
                    className="w-full bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 px-3 py-2 rounded-xl text-xs font-mono font-bold text-stone-800 dark:text-stone-100 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-stone-500 dark:text-stone-400 mb-0.5 font-medium">
                    تسبيق الآن (اختياري)
                  </label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    placeholder="مثال: 200"
                    value={downPaymentInput}
                    onChange={e => {
                      setDownPaymentInput(e.target.value);
                      setFormError('');
                    }}
                    className="w-full bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 px-3 py-2 rounded-xl text-xs font-mono text-stone-800 dark:text-stone-100 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                  />
                </div>
              </div>
              {Number.isFinite(parsedAmount) && parsedAmount > 0 && !(Number.isFinite(parsedDown) && parsedDown > 0) && (
                <p className="text-[10px] font-bold text-indigo-700 dark:text-indigo-300 px-1">
                  المبلغ: <span className="font-mono font-black" dir="ltr">{formatSupplierAmount(parsedAmount)}</span> دينار
                </p>
              )}
            </div>

            {Number.isFinite(parsedDown) && parsedDown > 0 && Number.isFinite(parsedAmount) && parsedAmount > 0 && (
              <div className="bg-indigo-50/70 dark:bg-indigo-950/35 border border-indigo-200 dark:border-indigo-800/60 rounded-xl px-3 py-2 flex items-center justify-between text-[11px]">
                <span className="text-indigo-900 dark:text-indigo-200 font-bold">المتبقي دين للفورنيسور:</span>
                <span className="font-mono font-black text-indigo-800 dark:text-indigo-300 tabular-nums">
                  <span dir="ltr">{formatSupplierAmount(previewRemaining)}</span> دينار
                </span>
              </div>
            )}

            <div>
              <label className="block text-[10px] text-stone-500 dark:text-stone-400 mb-0.5 font-medium">
                تفاصيل البضاعة / رقم الفاتورة (اختياري)
              </label>
              <input
                type="text"
                placeholder="مثال: 10 شاشات سامسونج، كابلات..."
                value={noteInput}
                onChange={e => setNoteInput(e.target.value)}
                className="w-full bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 px-3 py-2 rounded-xl text-xs text-stone-800 dark:text-stone-100 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              />
            </div>

            {formError && (
              <div className="text-[11px] font-bold text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 rounded-xl px-3 py-2">
                {formError}
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full bg-indigo-700 hover:bg-indigo-800 disabled:opacity-60 text-white font-black py-2.5 rounded-xl text-xs cursor-pointer shadow-sm transition-colors flex items-center justify-center gap-1.5"
            >
              <Plus size={15} />
              {isSubmitting ? 'جاري الحفظ...' : 'حفظ دين الفورنيسور'}
            </button>
          </form>
        </div>

        {/* Suppliers List Panel */}
        <div className="lg:col-span-8 bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 p-4 sm:p-5 shadow-xs space-y-3">
          {/* Header & View Toggle */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div>
              <h3 className="font-extrabold text-sm text-stone-900 dark:text-stone-100 flex items-center gap-2">
                <span>🏢 دفتر ديون الفورنيسارات</span>
              </h3>
              <p className="text-[10px] text-stone-500 dark:text-stone-400 font-medium mt-0.5">
                {stats.activeSuppliersCount} فورنيسور • إجمالي {stats.openInvoicesCount} فاتورة مفتوحة
              </p>
            </div>

            <div className="flex items-center gap-1 bg-stone-100 dark:bg-stone-800 p-1 rounded-xl self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setViewMode('grouped')}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-black cursor-pointer flex items-center gap-1 transition-all ${
                  viewMode === 'grouped'
                    ? 'bg-white dark:bg-stone-900 text-indigo-800 dark:text-indigo-300 shadow-xs'
                    : 'text-stone-600 dark:text-stone-400'
                }`}
              >
                <Users size={11} /> حسب الفورنيسور
              </button>
              <button
                type="button"
                onClick={() => setViewMode('flat')}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-black cursor-pointer flex items-center gap-1 transition-all ${
                  viewMode === 'flat'
                    ? 'bg-white dark:bg-stone-900 text-indigo-800 dark:text-indigo-300 shadow-xs'
                    : 'text-stone-600 dark:text-stone-400'
                }`}
              >
                <Layers size={11} /> كل الفواتير
              </button>
              <button
                type="button"
                onClick={() => setViewMode('settled')}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-black cursor-pointer flex items-center gap-1 transition-all ${
                  viewMode === 'settled'
                    ? 'bg-white dark:bg-stone-900 text-green-800 dark:text-green-300 shadow-xs'
                    : 'text-stone-600 dark:text-stone-400'
                }`}
              >
                <CheckCircle size={11} /> الخالصة ({settledDebts.length})
              </button>
            </div>
          </div>

          {/* Search Bar */}
          <div className="relative">
            <Search size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="فتش باسم الفورنيسور، الهاتف، أو تفاصيل الفاتورة..."
              className="w-full bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 pr-9 pl-8 py-2 rounded-xl text-xs text-stone-800 dark:text-stone-100 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600 cursor-pointer"
              >
                <X size={13} />
              </button>
            )}
          </div>

          {/* Sort Pills */}
          {viewMode !== 'settled' && (
            <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
              <span className="text-stone-500 dark:text-stone-400 font-bold flex items-center gap-1 ml-1">
                <ArrowUpDown size={11} /> ترتيب:
              </span>
              {([
                { id: 'highest_amount', label: 'الأعلى مبلغاً' },
                { id: 'newest', label: 'الأحدث' },
                { id: 'oldest', label: 'الأقدم' },
                { id: 'name_asc', label: 'الاسم' }
              ] as { id: SupplierSortOption; label: string }[]).map(opt => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSortChange(opt.id)}
                  className={`px-2.5 py-1 rounded-full font-bold cursor-pointer transition-colors ${
                    sortBy === opt.id
                      ? 'bg-indigo-700 text-white'
                      : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 hover:bg-stone-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}

          {/* GROUPED VIEW */}
          {viewMode === 'grouped' && (
            <div className="space-y-3">
              {filteredGroups.length === 0 ? (
                <div className="text-center py-10 text-stone-400 text-xs space-y-1">
                  <Building2 size={28} className="mx-auto opacity-40" />
                  <p className="font-bold">
                    {searchQuery ? 'لا يوجد فورنيسور مطابق للبحث' : 'لا توجد ديون مفتوحة عند الفورنيسارات حالياً'}
                  </p>
                </div>
              ) : (
                filteredGroups.map(group => {
                  const isExpanded = !!expandedKeys[group.key];

                  return (
                    <div
                      key={group.key}
                      className="rounded-2xl p-4 shadow-xs transition-all space-y-3 border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1 min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-black text-sm text-stone-900 dark:text-stone-100">
                              {group.supplierName}
                            </span>
                            <span className="text-[10px] font-bold bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 px-2 py-0.5 rounded-full">
                              {group.openDebts.length} {group.openDebts.length === 1 ? 'فاتورة' : 'فواتير'}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-stone-500 dark:text-stone-400">
                            {group.supplierPhone && (
                              <a
                                href={`tel:${group.supplierPhone}`}
                                className="inline-flex items-center gap-1 font-mono font-bold text-indigo-700 dark:text-indigo-400 hover:underline"
                              >
                                <PhoneCall size={11} />
                                {group.supplierPhone}
                              </a>
                            )}
                            <span>أقدم فاتورة: {formatDateTN(group.oldestDate)}</span>
                            {group.totalPaid > 0 && (
                              <span className="font-mono font-bold text-green-700 dark:text-green-400">
                                مدفوع: <span dir="ltr">{formatSupplierAmount(group.totalPaid)}</span> د.ت
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="text-left shrink-0">
                          <div className="font-mono font-black text-xl tabular-nums leading-none text-stone-900 dark:text-stone-100">
                            <span dir="ltr">{formatSupplierAmount(group.totalRemaining)}</span> <span className="text-xs">د.ت</span>
                          </div>
                          <div className="text-[10px] text-stone-500 dark:text-stone-400 font-bold mt-0.5">
                            يسالني المتبقي
                          </div>
                        </div>
                      </div>

                      {/* Group Actions */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-stone-200/70 dark:border-stone-700/60">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openPayGroupModal(group)}
                            className="bg-green-700 hover:bg-green-800 text-white font-black text-[11px] px-3 py-1.5 rounded-xl cursor-pointer flex items-center gap-1 shadow-xs transition-colors"
                          >
                            <Minus size={13} /> طرح / دفع مبلغ
                          </button>
                          <button
                            type="button"
                            onClick={() => handleQuickAddForSupplier(group)}
                            className="bg-indigo-600 hover:bg-indigo-700 text-white font-black text-[11px] px-3 py-1.5 rounded-xl cursor-pointer flex items-center gap-1 shadow-xs transition-colors"
                          >
                            <Plus size={13} /> زيادة بضاعة / مبلغ
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setEditSupplierTarget({
                                group,
                                name: group.supplierName,
                                phone: group.supplierPhone
                              })
                            }
                            className="bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-200 font-bold text-[11px] px-2.5 py-1.5 rounded-xl cursor-pointer flex items-center gap-1 transition-colors"
                            title="تعديل بيانات الفورنيسور"
                          >
                            <Pencil size={11} /> تعديل
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => setExpandedKeys(prev => ({ ...prev, [group.key]: !prev[group.key] }))}
                          className="text-[11px] font-bold text-stone-600 dark:text-stone-300 hover:text-indigo-700 flex items-center gap-1 cursor-pointer px-2 py-1"
                        >
                          {isExpanded ? 'إخفاء التفاصيل' : 'تفاصيل الفواتير'}
                          {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                        </button>
                      </div>

                      {/* Expanded invoice list */}
                      {isExpanded && (
                        <div className="space-y-2 pt-1">
                          {group.openDebts.map(debt => renderInvoiceCard(debt, false))}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* FLAT INVOICES VIEW */}
          {viewMode === 'flat' && (
            <div className="space-y-2.5">
              {filteredFlatDebts.length === 0 ? (
                <p className="text-center py-10 text-stone-400 text-xs font-bold">
                  لا توجد فواتير مفتوحة مطابقة
                </p>
              ) : (
                filteredFlatDebts.map(debt => renderInvoiceCard(debt, true))
              )}
            </div>
          )}

          {/* SETTLED ARCHIVE VIEW */}
          {viewMode === 'settled' && (
            <div className="space-y-2.5">
              {filteredSettledDebts.length === 0 ? (
                <p className="text-center py-10 text-stone-400 text-xs font-bold">
                  لا توجد فواتير خالصة مسجلة بعد
                </p>
              ) : (
                filteredSettledDebts.map(debt => renderInvoiceCard(debt, true))
              )}
            </div>
          )}
        </div>
      </div>

      {/* PAY SUPPLIER MODAL */}
      {payTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !isPaying && setPayTarget(null)}
        >
          <div
            className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-700 w-full max-w-md p-5 shadow-2xl space-y-4"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2 border-b border-stone-100 dark:border-stone-800 pb-3">
              <div>
                <h4 className="font-black text-sm text-stone-900 dark:text-stone-100 flex items-center gap-1.5">
                  <Minus size={16} className="text-green-700" /> طرح / دفع مبلغ من الحساب
                </h4>
                <p className="text-xs font-bold text-indigo-800 dark:text-indigo-300 mt-0.5">
                  {payTarget.supplierName}
                  {payTarget.subtitle && (
                    <span className="text-stone-500 dark:text-stone-400 font-medium"> • {payTarget.subtitle}</span>
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => !isPaying && setPayTarget(null)}
                className="text-stone-400 hover:text-stone-700 cursor-pointer p-1"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleConfirmPay} className="space-y-3">
              <div className="bg-stone-50 dark:bg-stone-800 rounded-xl p-3 flex items-center justify-between text-xs">
                <span className="text-stone-600 dark:text-stone-300 font-bold">المتبقي الحالي:</span>
                <span className="font-mono font-black text-base text-indigo-800 dark:text-indigo-300 tabular-nums">
                  <span dir="ltr">{formatSupplierAmount(payTarget.maxAmount)}</span> د.ت
                </span>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-bold text-stone-600 dark:text-stone-300">المبلغ المدفوع (بالدينار)</label>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setPayAmountInput(formatInputPlain(payTarget.maxAmount / 2))}
                      className="text-[10px] font-bold bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 text-stone-700 dark:text-stone-300 px-2 py-0.5 rounded-lg cursor-pointer"
                    >
                      النصف
                    </button>
                    <button
                      type="button"
                      onClick={() => setPayAmountInput(formatInputPlain(payTarget.maxAmount))}
                      className="text-[10px] font-bold bg-green-100 hover:bg-green-200 text-green-900 px-2 py-0.5 rounded-lg cursor-pointer"
                    >
                      سداد كامل
                    </button>
                  </div>
                </div>
                <input
                  type="number"
                  step="any"
                  min="0.001"
                  max={payTarget.maxAmount}
                  placeholder="مثال: 500"
                  value={payAmountInput}
                  onChange={e => {
                    setPayAmountInput(e.target.value);
                    setPayError('');
                  }}
                  autoFocus
                  className="w-full bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 px-3 py-2.5 rounded-xl font-mono font-black text-base text-stone-900 dark:text-stone-100 focus:ring-2 focus:ring-green-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-stone-600 dark:text-stone-300 mb-1">
                  ملاحظة الدفع (اختياري)
                </label>
                <input
                  type="text"
                  placeholder="مثال: كاش، شيك عدد...، تحويل بنكي"
                  value={payNoteInput}
                  onChange={e => setPayNoteInput(e.target.value)}
                  className="w-full bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 px-3 py-2 rounded-xl text-xs text-stone-800 dark:text-stone-100 focus:ring-2 focus:ring-green-600 focus:outline-none"
                />
              </div>

              {(() => {
                const pAmt = parseFloat(payAmountInput || '0');
                if (!Number.isFinite(pAmt) || pAmt <= 0 || pAmt > payTarget.maxAmount + 0.001) return null;
                const after = Math.max(0, roundTND3(payTarget.maxAmount - pAmt));
                return (
                  <div className="bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-800/60 rounded-xl px-3 py-2 flex items-center justify-between text-[11px]">
                    <span className="font-bold text-green-900 dark:text-green-200">
                      بعد طرح <span className="font-mono font-black" dir="ltr">{formatSupplierAmount(pAmt)}</span> ← الباقي:
                    </span>
                    <span className="font-mono font-black text-green-800 dark:text-green-300 tabular-nums">
                      <span dir="ltr">{formatSupplierAmount(after)}</span> د.ت
                    </span>
                  </div>
                );
              })()}

              {payError && (
                <div className="text-[11px] font-bold text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                  {payError}
                </div>
              )}

              <div className="flex gap-2 pt-1">
                <button
                  type="submit"
                  disabled={isPaying}
                  className="flex-1 bg-green-700 hover:bg-green-800 disabled:opacity-60 text-white font-black py-2.5 rounded-xl text-xs cursor-pointer transition-colors"
                >
                  {isPaying ? 'جاري الحفظ...' : 'تأكيد طرح المبلغ'}
                </button>
                <button
                  type="button"
                  disabled={isPaying}
                  onClick={() => setPayTarget(null)}
                  className="px-4 py-2.5 bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 text-stone-700 dark:text-stone-200 font-bold rounded-xl text-xs cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT SUPPLIER MODAL */}
      {editSupplierTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !isSavingSupplier && setEditSupplierTarget(null)}
        >
          <div
            className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-700 w-full max-w-sm p-5 shadow-2xl space-y-3"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-stone-100 dark:border-stone-800 pb-2.5">
              <h4 className="font-black text-sm text-stone-900 dark:text-stone-100">تعديل بيانات الفورنيسور</h4>
              <button
                type="button"
                onClick={() => !isSavingSupplier && setEditSupplierTarget(null)}
                className="text-stone-400 hover:text-stone-700 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleConfirmEditSupplier} className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-stone-600 dark:text-stone-300 mb-1">اسم الفورنيسور</label>
                <input
                  type="text"
                  required
                  value={editSupplierTarget.name}
                  onChange={e => setEditSupplierTarget(prev => (prev ? { ...prev, name: e.target.value } : null))}
                  className="w-full bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 px-3 py-2 rounded-xl text-xs text-stone-900 dark:text-stone-100 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-stone-600 dark:text-stone-300 mb-1">رقم الهاتف</label>
                <input
                  type="text"
                  value={editSupplierTarget.phone}
                  onChange={e => setEditSupplierTarget(prev => (prev ? { ...prev, phone: e.target.value } : null))}
                  className="w-full bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 px-3 py-2 rounded-xl text-xs font-mono text-stone-900 dark:text-stone-100 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
              </div>
              <p className="text-[10px] text-stone-500 dark:text-stone-400">
                سيتم تحديث الاسم والهاتف على جميع فواتير هذا الفورنيسور ({editSupplierTarget.group.allDebts.length}).
              </p>
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={isSavingSupplier}
                  className="flex-1 bg-indigo-700 hover:bg-indigo-800 text-white font-black py-2 rounded-xl text-xs cursor-pointer"
                >
                  {isSavingSupplier ? 'جاري الحفظ...' : 'حفظ التعديل'}
                </button>
                <button
                  type="button"
                  onClick={() => setEditSupplierTarget(null)}
                  className="px-4 py-2 bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-200 font-bold rounded-xl text-xs cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* QUICK ADD GOODS / AMOUNT MODAL */}
      {quickAddTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !isQuickAdding && setQuickAddTarget(null)}
        >
          <div
            className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-700 w-full max-w-md p-5 shadow-2xl space-y-4"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2 border-b border-stone-100 dark:border-stone-800 pb-3">
              <div>
                <h4 className="font-black text-sm text-stone-900 dark:text-stone-100 flex items-center gap-1.5">
                  <Plus size={16} className="text-indigo-700" /> زيادة بضاعة / مبلغ لنفس الفورنيسور
                </h4>
                <p className="text-xs font-bold text-indigo-800 dark:text-indigo-300 mt-0.5">
                  {quickAddTarget.supplierName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => !isQuickAdding && setQuickAddTarget(null)}
                className="text-stone-400 hover:text-stone-700 cursor-pointer p-1"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleConfirmQuickAdd} className="space-y-3">
              <div className="bg-stone-50 dark:bg-stone-800 rounded-xl p-3 flex items-center justify-between text-xs">
                <span className="text-stone-600 dark:text-stone-300 font-bold">يسالني حالياً:</span>
                <span className="font-mono font-black text-base text-stone-900 dark:text-stone-100 tabular-nums">
                  <span dir="ltr">{formatSupplierAmount(quickAddTarget.totalRemaining)}</span> د.ت
                </span>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-stone-600 dark:text-stone-300 mb-1">
                  مبلغ البضاعة الجديدة (بالدينار)
                </label>
                <input
                  type="number"
                  step="any"
                  min="0.001"
                  placeholder="مثال: 960 أو 4000"
                  value={quickAddAmount}
                  onChange={e => {
                    setQuickAddAmount(e.target.value);
                    setQuickAddError('');
                  }}
                  autoFocus
                  className="w-full bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 px-3 py-2.5 rounded-xl font-mono font-black text-base text-stone-900 dark:text-stone-100 focus:ring-2 focus:ring-indigo-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-stone-600 dark:text-stone-300 mb-1">
                  شنوا البضاعة؟ (اختياري)
                </label>
                <input
                  type="text"
                  placeholder="مثال: شاشات، شواحن، كابلات..."
                  value={quickAddNote}
                  onChange={e => setQuickAddNote(e.target.value)}
                  className="w-full bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 px-3 py-2 rounded-xl text-xs text-stone-800 dark:text-stone-100 focus:ring-2 focus:ring-indigo-600 focus:outline-none"
                />
              </div>

              {(() => {
                const addAmt = parseFloat(quickAddAmount || '0');
                if (!Number.isFinite(addAmt) || addAmt <= 0) return null;
                const nextTotal = roundTND3(quickAddTarget.totalRemaining + addAmt);
                return (
                  <div className="bg-indigo-50 dark:bg-indigo-950/35 border border-indigo-200 dark:border-indigo-800/60 rounded-xl px-3 py-2 flex items-center justify-between text-[11px]">
                    <span className="font-bold text-indigo-900 dark:text-indigo-200">
                      بعد زيادة <span className="font-mono font-black" dir="ltr">{formatSupplierAmount(addAmt)}</span> ← المجموع:
                    </span>
                    <span className="font-mono font-black text-indigo-800 dark:text-indigo-300 tabular-nums">
                      <span dir="ltr">{formatSupplierAmount(nextTotal)}</span> د.ت
                    </span>
                  </div>
                );
              })()}

              {quickAddError && (
                <div className="text-[11px] font-bold text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                  {quickAddError}
                </div>
              )}

              <div className="flex gap-2 pt-1">
                <button
                  type="submit"
                  disabled={isQuickAdding}
                  className="flex-1 bg-indigo-700 hover:bg-indigo-800 disabled:opacity-60 text-white font-black py-2.5 rounded-xl text-xs cursor-pointer transition-colors"
                >
                  {isQuickAdding ? 'جاري الإضافة...' : 'تأكيد إضافة المبلغ'}
                </button>
                <button
                  type="button"
                  disabled={isQuickAdding}
                  onClick={() => setQuickAddTarget(null)}
                  className="px-4 py-2.5 bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 text-stone-700 dark:text-stone-200 font-bold rounded-xl text-xs cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
