import React, { useState, useMemo, useDeferredValue, useCallback, useEffect } from 'react';
import {
  Plus, AlertCircle, UserCheck, CreditCard, Users, Layers, Search,
  CheckCircle, Pencil, PhoneCall, Merge, Check, ChevronDown, ChevronUp, Trash2,
  ArrowUpDown, Calendar, AlertTriangle, X
} from 'lucide-react';
import { Debt, AppRole } from '../types';
import {
  CustomerDebtGroup,
  DebtSortOption,
  findCustomerSuggestionsFromGroups,
  sortCustomerDebtGroups,
  sortIndividualDebts,
  getTodayISO,
  getDebtDueStatus,
  getDaysOverdue,
  getGroupDueInfo
} from '../utils/customerDebtMatcher';
import { SmartDateInput, DUE_DATE_PRESETS, addDaysISO } from './SmartDateInput';

const VALID_SORT_OPTIONS: readonly DebtSortOption[] = [
  'highest_amount',
  'newest',
  'oldest',
  'lowest_amount',
  'most_debts',
  'name_asc'
];

const DEBT_SORT_STORAGE_KEY = 'yosri_debt_sort';

function readSavedSortOption(): DebtSortOption {
  try {
    const raw = localStorage.getItem(DEBT_SORT_STORAGE_KEY);
    if (raw && (VALID_SORT_OPTIONS as readonly string[]).includes(raw)) {
      return raw as DebtSortOption;
    }
  } catch {
    // ignore storage access issues
  }
  return 'highest_amount';
}

function roundTND3(val: number): number {
  return Math.round(val * 1000) / 1000;
}

function formatDateTN(dateStr?: string): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('fr-TN');
}

function formatDueDateTN(dueDate?: string): string {
  if (!dueDate || !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) return '—';
  const [y, m, d] = dueDate.split('-');
  return `${d}/${m}/${y}`;
}

function getDaysElapsed(ts?: number, fallbackDate?: string): number {
  const targetTs = ts && ts > 0 ? ts : (fallbackDate ? new Date(fallbackDate).getTime() : 0);
  if (!targetTs || Number.isNaN(targetTs)) return 0;
  return Math.max(0, Math.floor((Date.now() - targetTs) / (1000 * 60 * 60 * 24)));
}


const SEARCH_NORM_CACHE = new Map<string, string>();
function normalizeArabicFast(str: string): string {
  if (!str) return '';
  const cached = SEARCH_NORM_CACHE.get(str);
  if (cached !== undefined) return cached;

  const res = str
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .normalize("NFC")
    .toLowerCase()
    .replace(/[أإآا]/g, 'ا')
    .replace(/[ىي]/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[\u064B-\u0652]/g, '')
    .trim();

  if (SEARCH_NORM_CACHE.size >= 3000) {
    SEARCH_NORM_CACHE.clear();
  }
  SEARCH_NORM_CACHE.set(str, res);
  return res;
}

interface ManualDebtFormProps {
  groupedCustomerDebts: CustomerDebtGroup[];
  onAddManualDebt: (data: { name: string; phone: string; amount: string; note: string; dueDate?: string }) => Promise<boolean>;
}

const ManualDebtForm: React.FC<ManualDebtFormProps> = React.memo(({
  groupedCustomerDebts,
  onAddManualDebt
}) => {
  const [manualDebt, setManualDebt] = useState({ name: '', phone: '', amount: '', note: '', dueDate: '' });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const deferredName = useDeferredValue(manualDebt.name);
  const deferredPhone = useDeferredValue(manualDebt.phone);

  // Compute suggestions ONCE per deferred input change directly from pre-grouped customers
  const manualDebtSuggestions = useMemo(() => {
    return findCustomerSuggestionsFromGroups(deferredName, deferredPhone, groupedCustomerDebts, 45);
  }, [deferredName, deferredPhone, groupedCustomerDebts]);

  const topManualDebtMatch = useMemo(() => {
    if (!deferredName || deferredName.trim().length < 2) return null;
    const top = manualDebtSuggestions[0];
    if (!top || top.score < 85) return null;
    if (top.canonicalName.trim().toLowerCase() === deferredName.trim().toLowerCase()) {
      return null;
    }
    return top;
  }, [deferredName, manualDebtSuggestions]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      const ok = await onAddManualDebt({
        ...manualDebt,
        dueDate: manualDebt.dueDate || undefined
      });
      if (ok) {
        setManualDebt({ name: '', phone: '', amount: '', note: '', dueDate: '' });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 p-5 shadow-xs h-fit space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="font-extrabold text-stone-800 dark:text-stone-100 text-xs text-rose-800 dark:text-rose-400 flex items-center gap-1.5">
          <Plus size={16} /> تسجيل دين يدوي خارجي
        </h3>
        <span className="text-[10px] bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 font-bold px-2 py-0.5 rounded-full">
          دفتر الديون
        </span>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        <div>
          <label className="block text-[10px] text-stone-500 dark:text-stone-400 mb-0.5 font-medium">اسم الحريف بالكامل</label>
          <input
            type="text"
            placeholder="اسم الحريف (مثال: أحمد الطرابلسي)"
            value={manualDebt.name}
            onChange={e => setManualDebt(prev => ({ ...prev, name: e.target.value }))}
            className="w-full bg-stone-50 dark:bg-stone-800/80 border border-stone-200 dark:border-stone-700 px-3 py-2 rounded-xl text-xs text-stone-800 dark:text-stone-100 focus:ring-2 focus:ring-rose-500 focus:outline-none"
          />

          {/* Smart Fuzzy Detection Alert Prompt */}
          {topManualDebtMatch && (
            <div className="mt-2 bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700/60 p-2.5 rounded-xl text-[11px] animate-fade-in space-y-1.5">
              <div className="flex items-start gap-1.5 text-amber-900 dark:text-amber-200 font-bold">
                <AlertCircle size={14} className="shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                <div>
                  <span>هل تقصد الحريف المسجل: </span>
                  <strong className="underline decoration-amber-500 font-black">{topManualDebtMatch.canonicalName}</strong>؟
                </div>
              </div>
              <div className="text-[10px] text-amber-800/80 dark:text-amber-300/80 pr-4">
                {topManualDebtMatch.reason}
                {topManualDebtMatch.totalRemaining > 0 && ` • لديه حالياً ديون قائمة بقيمة ${topManualDebtMatch.totalRemaining.toFixed(3)} د.ت`}
              </div>
              <button
                type="button"
                onClick={() => {
                  setManualDebt(prev => ({
                    ...prev,
                    name: topManualDebtMatch.canonicalName,
                    phone: topManualDebtMatch.phone || prev.phone
                  }));
                }}
                className="w-full bg-amber-600 hover:bg-amber-700 text-white font-bold py-1 px-2 rounded-lg text-[10px] flex items-center justify-center gap-1 cursor-pointer transition-all shadow-xs"
              >
                <UserCheck size={12} /> اعتماد اسم وبيانات "{topManualDebtMatch.canonicalName}"
              </button>
            </div>
          )}

          {/* Smart Quick Suggestion Pills */}
          {manualDebtSuggestions.length > 0 && !topManualDebtMatch && (
            <div className="flex flex-wrap gap-1 mt-1.5">
              <span className="text-[9px] text-stone-400 dark:text-stone-500 w-full font-medium">حرفاء مسجلون مطابقون:</span>
              {manualDebtSuggestions.slice(0, 3).map((sug, i) => (
                <button
                  key={`${sug.canonicalName}-${sug.phone || i}`}
                  type="button"
                  onClick={() => setManualDebt(prev => ({ ...prev, name: sug.canonicalName, phone: sug.phone || prev.phone }))}
                  className="bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-200 px-2 py-0.5 rounded-full text-[10px] transition-colors border border-stone-200 dark:border-stone-700 cursor-pointer flex items-center gap-1"
                >
                  <span>👤 {sug.canonicalName}</span>
                  {sug.totalRemaining > 0 && (
                    <span className="text-rose-600 dark:text-rose-400 font-mono font-bold">({sug.totalRemaining.toFixed(3)} د.ت)</span>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        <div>
          <label className="block text-[10px] text-stone-500 dark:text-stone-400 mb-0.5 font-medium">رقم هاتف الحريف</label>
          <input
            type="text"
            placeholder="رقم الهاتف (اختياري)"
            value={manualDebt.phone}
            onChange={e => setManualDebt(prev => ({ ...prev, phone: e.target.value }))}
            className="w-full bg-stone-50 dark:bg-stone-800/80 border border-stone-200 dark:border-stone-700 px-3 py-2 rounded-xl text-xs text-stone-800 dark:text-stone-100 font-mono focus:ring-2 focus:ring-rose-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-[10px] text-stone-500 dark:text-stone-400 mb-0.5 font-medium">المبلغ د.ت</label>
          <input
            type="number"
            step="0.001"
            placeholder="0.000"
            value={manualDebt.amount}
            onChange={e => setManualDebt(prev => ({ ...prev, amount: e.target.value }))}
            className="w-full bg-stone-50 dark:bg-stone-800/80 border border-stone-200 dark:border-stone-700 px-3 py-2 rounded-xl text-xs text-stone-800 dark:text-stone-100 font-mono focus:ring-2 focus:ring-rose-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-[10px] text-stone-500 dark:text-stone-400 mb-0.5 font-medium">تفاصيل وملاحظة الدين</label>
          <input
            type="text"
            placeholder="سلفة كاش، شاحن، بطاقة..."
            value={manualDebt.note}
            onChange={e => setManualDebt(prev => ({ ...prev, note: e.target.value }))}
            className="w-full bg-stone-50 dark:bg-stone-800/80 border border-stone-200 dark:border-stone-700 px-3 py-2 rounded-xl text-xs text-stone-800 dark:text-stone-100 focus:ring-2 focus:ring-rose-500 focus:outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="text-[10px] text-stone-500 dark:text-stone-400 font-medium flex items-center gap-1">
              <Calendar size={11} className="text-rose-600 dark:text-rose-400" />
              <span>تاريخ خلاص الدين (اختياري)</span>
            </label>
            {manualDebt.dueDate && (
              <button
                type="button"
                onClick={() => setManualDebt(prev => ({ ...prev, dueDate: '' }))}
                className="text-[10px] text-stone-400 hover:text-rose-600 dark:hover:text-rose-400 flex items-center gap-0.5 cursor-pointer"
              >
                <X size={10} /> مسح
              </button>
            )}
          </div>
          <SmartDateInput
            value={manualDebt.dueDate}
            onChange={iso => setManualDebt(prev => ({ ...prev, dueDate: iso }))}
            className="w-full bg-stone-50 dark:bg-stone-800/80 border border-stone-200 dark:border-stone-700 px-3 py-2 rounded-xl text-xs text-stone-800 dark:text-stone-100 font-mono tabular-nums focus:ring-2 focus:ring-rose-500 focus:outline-none"
          />
          <div className="flex items-center gap-1 flex-wrap">
            {DUE_DATE_PRESETS.map(preset => {
              const target = addDaysISO(preset.days);
              const isSelected = manualDebt.dueDate === target;
              return (
                <button
                  key={preset.days}
                  type="button"
                  onClick={() => setManualDebt(prev => ({ ...prev, dueDate: target }))}
                  className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-rose-700 text-white border-rose-700'
                      : 'bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-600 dark:text-stone-300 border-stone-200 dark:border-stone-700'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full bg-rose-700 hover:bg-rose-800 disabled:opacity-60 text-white font-bold py-2.5 rounded-xl text-xs cursor-pointer shadow-xs transition-colors flex items-center justify-center gap-1.5"
        >
          <CreditCard size={14} /> سجل الدين بالدفتر 💳
        </button>
      </form>
    </div>
  );
});

interface DebtDueDateEditorProps {
  debtId: string;
  currentDueDate?: string;
  isEditing: boolean;
  editingValue: string;
  isSaving: boolean;
  onStartEdit: (debtId: string, currentDueDate?: string) => void;
  onChangeValue: (val: string) => void;
  onSave: (debtId: string, val: string) => void;
  onCancel: () => void;
}

const DebtDueDateEditor: React.FC<DebtDueDateEditorProps> = ({
  debtId,
  currentDueDate,
  isEditing,
  editingValue,
  isSaving,
  onStartEdit,
  onChangeValue,
  onSave,
  onCancel
}) => {
  if (!isEditing) {
    return (
      <button
        type="button"
        onClick={() => onStartEdit(debtId, currentDueDate)}
        className="inline-flex items-center gap-1 text-[10px] font-bold text-stone-500 hover:text-rose-700 dark:text-stone-400 dark:hover:text-rose-300 underline decoration-dotted underline-offset-2 cursor-pointer transition-colors"
        title={currentDueDate ? 'تعديل تاريخ خلاص الدين' : 'تحديد تاريخ خلاص الدين'}
      >
        <Calendar size={10} />
        <span>{currentDueDate ? 'تعديل الموعد' : 'تحديد موعد الخلاص'}</span>
      </button>
    );
  }

  return (
    <div className="mt-1.5 p-2 rounded-lg bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 space-y-1.5 shadow-xs">
      <div className="flex items-start gap-1.5 flex-wrap">
        <SmartDateInput
          value={editingValue}
          onChange={iso => onChangeValue(iso)}
          disabled={isSaving}
          autoFocus
          placeholder="DD/MM/YYYY"
          className="w-40 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-600 rounded-lg px-2 py-1 text-[11px] font-mono tabular-nums text-stone-800 dark:text-stone-100 focus:ring-2 focus:ring-rose-500 focus:outline-none"
        />
        <div className="flex items-center gap-1 pt-0.5">
          <button
            type="button"
            disabled={isSaving}
            onClick={() => onSave(debtId, editingValue)}
            className="bg-rose-700 hover:bg-rose-800 disabled:opacity-60 text-white font-bold px-2 py-1 rounded-lg text-[10px] cursor-pointer"
          >
            {isSaving ? '...' : 'حفظ'}
          </button>
          {currentDueDate && (
            <button
              type="button"
              disabled={isSaving}
              onClick={() => onSave(debtId, '')}
              className="bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-600 dark:text-stone-300 font-bold px-2 py-1 rounded-lg text-[10px] cursor-pointer"
            >
              مسح
            </button>
          )}
          <button
            type="button"
            disabled={isSaving}
            onClick={onCancel}
            className="text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200 font-bold px-1.5 py-1 text-[10px] cursor-pointer"
          >
            إلغاء
          </button>
        </div>
      </div>
      <div className="flex items-center gap-1 flex-wrap">
        {DUE_DATE_PRESETS.map(preset => {
          const target = addDaysISO(preset.days);
          const isSelected = editingValue === target;
          return (
            <button
              key={preset.days}
              type="button"
              disabled={isSaving}
              onClick={() => onChangeValue(target)}
              className={`px-1.5 py-0.5 rounded text-[9px] font-bold cursor-pointer border transition-colors ${
                isSelected
                  ? 'bg-rose-700 text-white border-rose-700'
                  : 'bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-600 dark:text-stone-300 border-stone-200 dark:border-stone-700'
              }`}
            >
              {preset.label}
            </button>
          );
        })}
      </div>
    </div>
  );
};

interface DebtCustomerGroupCardProps {
  group: CustomerDebtGroup;
  todayISO: string;
  isExpanded: boolean;
  currentRole: AppRole;
  editingDueId: string | null;
  editingDueValue: string;
  isSavingDue: boolean;
  onStartEditDue: (debtId: string, currentDueDate?: string) => void;
  onChangeDueValue: (val: string) => void;
  onSaveDue: (debtId: string, val: string) => void;
  onCancelEditDue: () => void;
  onToggleExpand: (groupId: string) => void;
  onEditCustomer: (group: CustomerDebtGroup) => void;
  onPayCustomerGroup: (group: CustomerDebtGroup, isFullPayment: boolean) => void;
  onPayDebt: (debtId: string, fullPayment: boolean) => void;
  onDeleteDebt: (id: string) => void;
}

const DebtCustomerGroupCard: React.FC<DebtCustomerGroupCardProps> = React.memo(({
  group,
  todayISO,
  isExpanded,
  currentRole,
  editingDueId,
  editingDueValue,
  isSavingDue,
  onStartEditDue,
  onChangeDueValue,
  onSaveDue,
  onCancelEditDue,
  onToggleExpand,
  onEditCustomer,
  onPayCustomerGroup,
  onPayDebt,
  onDeleteDebt
}) => {
  const hasMultipleNames = group.allNames.length > 1;
  const oldestOpenDisplay = formatDateTN(group.oldestOpenDate || group.oldestDate);
  const latestOpenDisplay = formatDateTN(group.latestOpenDate || group.latestDate);
  const daysSinceOldest = getDaysElapsed(group.oldestOpenTs, group.oldestOpenDate || group.oldestDate);
  const hasDistinctOpenDates = group.openDebts.length > 1 && oldestOpenDisplay !== latestOpenDisplay;
  const dueInfo = getGroupDueInfo(group, todayISO);

  const cardToneClass = dueInfo.hasOverdue
    ? 'bg-red-100/85 dark:bg-red-950/50 hover:bg-red-100 dark:hover:bg-red-950/60 border-red-500 dark:border-red-600 ring-1 ring-red-400/70 dark:ring-red-700/60'
    : dueInfo.hasDueToday
    ? 'bg-amber-100/80 dark:bg-amber-950/45 hover:bg-amber-100 dark:hover:bg-amber-950/55 border-amber-400 dark:border-amber-600/85 ring-1 ring-amber-300/80 dark:ring-amber-700/50'
    : 'bg-stone-50 dark:bg-stone-800/60 hover:bg-stone-100/60 dark:hover:bg-stone-800 border-stone-200/80 dark:border-stone-700/80';

  return (
    <div className={`p-3.5 rounded-2xl border transition-all space-y-2.5 ${cardToneClass}`}>
      {/* Group Top Row: Customer info & Total Balance */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <div className="font-extrabold text-stone-900 dark:text-stone-100 text-sm flex items-center gap-1.5">
              <span
                className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-black ${
                  dueInfo.hasOverdue
                    ? 'bg-red-600 text-white'
                    : dueInfo.hasDueToday
                    ? 'bg-amber-300 dark:bg-amber-800/80 text-amber-950 dark:text-amber-100'
                    : 'bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300'
                }`}
              >
                {dueInfo.hasOverdue ? <AlertTriangle size={13} /> : dueInfo.hasDueToday ? <Calendar size={13} /> : '👤'}
              </span>
              <span>{group.canonicalName}</span>
              {currentRole === 'manager' && (
                <button
                  type="button"
                  onClick={() => onEditCustomer(group)}
                  className="text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 transition-colors cursor-pointer"
                  title="تعديل اسم أو هاتف الحريف"
                >
                  <Pencil size={12} />
                </button>
              )}
            </div>

            {dueInfo.hasOverdue && (
              <span className="inline-flex items-center gap-1 bg-red-600 text-white font-black px-2 py-0.5 rounded-full text-[10px] tabular-nums shadow-xs">
                <AlertTriangle size={10} />
                <span>
                  فات الأجل منذ {dueInfo.overdueDays} يوم
                  {dueInfo.overdueCount > 1 ? ` (${dueInfo.overdueCount} ديون)` : ''}
                </span>
              </span>
            )}

            {dueInfo.hasDueToday && (
              <span className="inline-flex items-center gap-1 bg-amber-600 text-white font-black px-2 py-0.5 rounded-full text-[10px] tabular-nums shadow-xs">
                <Calendar size={10} />
                <span>
                  يحل الخلاص اليوم
                  {dueInfo.dueTodayCount > 1
                    ? ` (${dueInfo.dueTodayCount} ديون · ${dueInfo.dueTodayTotal.toFixed(3)} د.ت)`
                    : group.openDebts.length > 1
                    ? ` (${dueInfo.dueTodayTotal.toFixed(3)} د.ت)`
                    : ''}
                </span>
              </span>
            )}

            {group.openDebts.length > 1 && (
              <span className="bg-amber-100 dark:bg-amber-950/80 text-amber-900 dark:text-amber-300 font-extrabold px-2 py-0.5 rounded-full text-[10px] tabular-nums">
                {group.openDebts.length} ديون مفتوحة ⚡
              </span>
            )}

            {group.phone && (
              <a
                href={`tel:${group.phone}`}
                className="text-[10px] text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-200 font-mono flex items-center gap-1 bg-white dark:bg-stone-900 px-2 py-0.5 rounded-full border border-stone-200 dark:border-stone-700"
              >
                <PhoneCall size={10} /> <span dir="ltr" className="inline-block font-mono">{group.phone}</span>
              </a>
            )}
          </div>

          {/* Unboxed Date & Overdue Metadata */}
          <div className="flex items-center flex-wrap gap-1.5 text-[10px] text-stone-500 dark:text-stone-400 tabular-nums">
            {hasDistinctOpenDates ? (
              <>
                <span>
                  أقدم دين: <span dir="ltr" className="inline-block font-mono">{oldestOpenDisplay}</span>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  آخر دين: <span dir="ltr" className="inline-block font-mono">{latestOpenDisplay}</span>
                </span>
              </>
            ) : (
              <span>
                التاريخ: <span dir="ltr" className="inline-block font-mono">{latestOpenDisplay}</span>
              </span>
            )}
            {daysSinceOldest >= 1 && (
              <>
                <span aria-hidden="true">·</span>
                <span className={daysSinceOldest >= 30 ? 'text-amber-700 dark:text-amber-400 font-bold' : ''}>
                  منذ {daysSinceOldest} يوم
                </span>
              </>
            )}
            {dueInfo.earliestDueDate && (
              <>
                <span aria-hidden="true">·</span>
                <span
                  className={`inline-flex items-center gap-1 font-bold ${
                    dueInfo.hasOverdue
                      ? 'text-red-700 dark:text-red-300'
                      : dueInfo.hasDueToday
                      ? 'text-amber-700 dark:text-amber-300'
                      : 'text-stone-600 dark:text-stone-300'
                  }`}
                >
                  <Calendar size={10} />
                  تاريخ الخلاص: <span dir="ltr" className="inline-block font-mono">{formatDueDateTN(dueInfo.earliestDueDate)}</span>
                </span>
              </>
            )}
          </div>

          {/* Smart Multiple Names / Fuzzy Cluster Alert */}
          {hasMultipleNames && (
            <div className="flex items-center gap-1.5 text-[10px] text-amber-800 dark:text-amber-300 bg-amber-50/80 dark:bg-amber-950/40 px-2.5 py-1 rounded-lg border border-amber-200 dark:border-amber-800/60">
              <Merge size={12} className="shrink-0" />
              <span>رصد أسماء متشابهة: {group.allNames.join(' ، ')}</span>
              {currentRole === 'manager' && (
                <button
                  type="button"
                  onClick={() => onEditCustomer(group)}
                  className="mr-auto font-bold text-amber-900 dark:text-amber-200 underline hover:text-amber-700 cursor-pointer text-[10px]"
                >
                  توحيد الاسم 🪄
                </button>
              )}
            </div>
          )}
        </div>

        {/* Right side: Amount & Settle Actions */}
        <div className="flex items-center gap-2 self-end sm:self-auto">
          <div className="text-right">
            <div className={`text-[10px] ${dueInfo.hasOverdue ? 'text-red-800 dark:text-red-300 font-bold' : dueInfo.hasDueToday ? 'text-amber-800 dark:text-amber-300 font-bold' : 'text-stone-400'}`}>
              إجمالي المتبقي
            </div>
            <div className={`font-mono tabular-nums text-base font-black ${dueInfo.hasOverdue ? 'text-red-700 dark:text-red-300' : dueInfo.hasDueToday ? 'text-amber-900 dark:text-amber-200' : 'text-rose-700 dark:text-rose-400'}`}>
              {group.totalRemaining.toFixed(3)} د.ت
            </div>
          </div>
        </div>
      </div>

      {/* Customer Group Actions Bar */}
      <div className={`flex items-center justify-between gap-2 pt-2 border-t flex-wrap ${dueInfo.hasOverdue ? 'border-red-300 dark:border-red-700/70' : dueInfo.hasDueToday ? 'border-amber-300/80 dark:border-amber-700/60' : 'border-stone-200/60 dark:border-stone-700/60'}`}>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onPayCustomerGroup(group, true)}
            className="bg-emerald-700 hover:bg-emerald-800 text-white font-bold px-2.5 py-1 rounded-lg text-[10px] cursor-pointer transition-colors shadow-xs flex items-center gap-1"
            title="سداد كامل الديون المفتوحة لهذا الحريف دفعة واحدة"
          >
            <Check size={12} /> سداد كامل ({group.totalRemaining.toFixed(3)} د.ت)
          </button>

          <button
            type="button"
            onClick={() => onPayCustomerGroup(group, false)}
            className="bg-amber-600 hover:bg-amber-700 text-white font-bold px-2.5 py-1 rounded-lg text-[10px] cursor-pointer transition-colors shadow-xs flex items-center gap-1"
            title="تسديد دفعة على الحساب يتم توزيعها تلقائياً على أقدم الديون"
          >
            <CreditCard size={12} /> دفعة على الحساب 💵
          </button>
        </div>

        {/* Toggle breakdown button */}
        <button
          type="button"
          onClick={() => onToggleExpand(group.id)}
          className="text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer px-2 py-1 rounded-lg hover:bg-stone-200/60 dark:hover:bg-stone-700 transition-colors"
        >
          <span>تفاصيل الديون ({group.debts.length})</span>
          {isExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
        </button>
      </div>

      {/* Expanded Itemized Debt Records for this customer */}
      {isExpanded && (
        <div className={`pt-2 border-t space-y-2 animate-fade-in ${dueInfo.hasOverdue ? 'border-red-300 dark:border-red-700/70' : dueInfo.hasDueToday ? 'border-amber-300/80 dark:border-amber-700/60' : 'border-stone-200/60 dark:border-stone-700/60'}`}>
          <div className="text-[10px] font-bold text-stone-500 dark:text-stone-400 flex items-center justify-between">
            <span>سجل الديون الفردية الخاصة بـ "{group.canonicalName}":</span>
            {group.paidDebts.length > 0 && (
              <span className="font-normal text-stone-400 tabular-nums">
                {group.openDebts.length} مفتوح · {group.paidDebts.length} مخلص
              </span>
            )}
          </div>
          <div className="space-y-1.5">
            {group.debts.map((d, dIdx) => {
              const dRemaining = Math.max(0, roundTND3(d.amount - d.paid));
              const isPaid = d.status === 'paid' || dRemaining <= 0.001;
              const dueStatus = isPaid ? 'none' : getDebtDueStatus(d.dueDate, todayISO);
              const overdueDays = dueStatus === 'overdue' ? getDaysOverdue(d.dueDate, todayISO) : 0;

              const rowToneClass = isPaid
                ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200/60 dark:border-emerald-800/40 opacity-75'
                : dueStatus === 'overdue'
                ? 'bg-red-100/95 dark:bg-red-950/65 border-red-400 dark:border-red-600'
                : dueStatus === 'due_today'
                ? 'bg-amber-100/90 dark:bg-amber-950/55 border-amber-400 dark:border-amber-600/85'
                : 'bg-white dark:bg-stone-900 border-stone-200 dark:border-stone-700';

              return (
                <div
                  key={d.id || dIdx}
                  className={`p-2 rounded-xl text-xs flex flex-col sm:flex-row sm:items-start justify-between gap-2 border ${rowToneClass}`}
                >
                  <div className="space-y-0.5 flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-stone-800 dark:text-stone-200 text-xs">
                        {d.note || 'دين'}
                      </span>
                      {d.customerName !== group.canonicalName && (
                        <span className="text-[9px] bg-stone-100 dark:bg-stone-800 text-stone-500 px-1.5 py-0.2 rounded">
                          سُجل باسم: {d.customerName}
                        </span>
                      )}
                      {isPaid && (
                        <span className="text-[9px] bg-emerald-100 dark:bg-emerald-900 text-emerald-800 dark:text-emerald-300 font-bold px-1.5 py-0.2 rounded">
                          مخلص بالكامل ✅
                        </span>
                      )}
                      {dueStatus === 'overdue' && (
                        <span className="inline-flex items-center gap-0.5 text-[9px] bg-red-600 text-white font-black px-1.5 py-0.5 rounded-full tabular-nums">
                          <AlertTriangle size={9} /> فات الأجل منذ {overdueDays} يوم
                        </span>
                      )}
                      {dueStatus === 'due_today' && (
                        <span className="inline-flex items-center gap-0.5 text-[9px] bg-amber-500 text-white font-black px-1.5 py-0.5 rounded-full">
                          <Calendar size={9} /> يحل الخلاص اليوم
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-stone-500 dark:text-stone-400 flex items-center flex-wrap gap-x-2 gap-y-0.5 tabular-nums">
                      <span>
                        التاريخ: <span dir="ltr" className="inline-block font-mono">{new Date(d.date).toLocaleDateString('fr-TN')}</span>
                      </span>
                      {d.customerPhone && (
                        <span>
                          📞 <span dir="ltr" className="inline-block font-mono">{d.customerPhone}</span>
                        </span>
                      )}
                      {d.dueDate && (
                        <span
                          className={`inline-flex items-center gap-1 font-bold ${
                            dueStatus === 'overdue'
                              ? 'text-red-700 dark:text-red-300'
                              : dueStatus === 'due_today'
                              ? 'text-amber-700 dark:text-amber-300'
                              : 'text-stone-600 dark:text-stone-300'
                          }`}
                        >
                          <Calendar size={10} />
                          الخلاص: <span dir="ltr" className="inline-block font-mono">{formatDueDateTN(d.dueDate)}</span>
                        </span>
                      )}
                      {!isPaid && (
                        <DebtDueDateEditor
                          debtId={d.id}
                          currentDueDate={d.dueDate}
                          isEditing={editingDueId === d.id}
                          editingValue={editingDueValue}
                          isSaving={isSavingDue}
                          onStartEdit={onStartEditDue}
                          onChangeValue={onChangeDueValue}
                          onSave={onSaveDue}
                          onCancel={onCancelEditDue}
                        />
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                    <div className="text-right font-mono text-xs font-bold tabular-nums">
                      <span className="text-stone-400 text-[10px]">الأصل: {d.amount.toFixed(3)}</span>{' '}
                      <span className={isPaid ? "text-emerald-700 dark:text-emerald-400" : dueStatus === 'overdue' ? "text-red-700 dark:text-red-300" : "text-rose-700 dark:text-rose-400"}>
                        المتبقي: {dRemaining.toFixed(3)} د.ت
                      </span>
                    </div>

                    {!isPaid && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onPayDebt(d.id, true)}
                          className="bg-emerald-700 hover:bg-emerald-800 text-white font-bold px-2 py-0.5 rounded text-[10px] cursor-pointer"
                          title="سداد هذا الدين الفردي"
                        >
                          ✅ سداد
                        </button>
                        <button
                          type="button"
                          onClick={() => onPayDebt(d.id, false)}
                          className="bg-amber-600 hover:bg-amber-700 text-white font-bold px-2 py-0.5 rounded text-[10px] cursor-pointer"
                          title="سداد جزء من هذا الدين"
                        >
                          💵 جزء
                        </button>
                      </div>
                    )}

                    {currentRole === 'manager' && (
                      <button
                        type="button"
                        onClick={() => onDeleteDebt(d.id)}
                        className="text-stone-400 hover:text-red-700 cursor-pointer p-1 rounded hover:bg-red-50 dark:hover:bg-red-950"
                        title="حذف هذا الدين"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
});

export interface DebtsTabProps {
  debts: Debt[];
  groupedCustomerDebts: CustomerDebtGroup[];
  totalOwed: number;
  paidDebts: Debt[];
  currentRole: AppRole;
  onAddManualDebt: (data: { name: string; phone: string; amount: string; note: string; dueDate?: string }) => Promise<boolean>;
  onUpdateDebtDueDate: (debtId: string, dueDate: string) => Promise<boolean>;
  onEditCustomer: (group: CustomerDebtGroup) => void;
  onPayCustomerGroup: (group: CustomerDebtGroup, isFullPayment: boolean) => void;
  onPayDebt: (debtId: string, fullPayment: boolean) => void;
  onDeleteDebt: (id: string) => void;
}

const INITIAL_GROUPED_LIMIT = 40;
const INITIAL_LIST_LIMIT = 50;

export const DebtsTab: React.FC<DebtsTabProps> = React.memo(({
  debts,
  groupedCustomerDebts,
  totalOwed,
  paidDebts,
  currentRole,
  onAddManualDebt,
  onUpdateDebtDueDate,
  onEditCustomer,
  onPayCustomerGroup,
  onPayDebt,
  onDeleteDebt
}) => {
  const [debtSearch, setDebtSearch] = useState('');
  const deferredDebtSearch = useDeferredValue(debtSearch);

  const [debtViewMode, setDebtViewMode] = useState<'grouped' | 'list'>('grouped');
  const [sortBy, setSortBy] = useState<DebtSortOption>(readSavedSortOption);
  const [expandedCustomerGroups, setExpandedCustomerGroups] = useState<Record<string, boolean>>({});
  const [groupedLimit, setGroupedLimit] = useState(INITIAL_GROUPED_LIMIT);
  const [listLimit, setListLimit] = useState(INITIAL_LIST_LIMIT);

  const [todayISO, setTodayISO] = useState<string>(() => getTodayISO());
  const [editingDueId, setEditingDueId] = useState<string | null>(null);
  const [editingDueValue, setEditingDueValue] = useState('');
  const [isSavingDue, setIsSavingDue] = useState(false);

  // Refresh local date marker periodically so overdue state flips cleanly past midnight
  useEffect(() => {
    const syncDate = () => {
      const next = getTodayISO();
      setTodayISO(prev => (prev === next ? prev : next));
    };
    const timer = window.setInterval(syncDate, 60_000);
    window.addEventListener('focus', syncDate);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', syncDate);
    };
  }, []);

  const handleStartEditDue = useCallback((debtId: string, currentDueDate?: string) => {
    setEditingDueId(debtId);
    setEditingDueValue(currentDueDate || '');
  }, []);

  const handleCancelEditDue = useCallback(() => {
    setEditingDueId(null);
    setEditingDueValue('');
  }, []);

  const handleSaveDue = useCallback(async (debtId: string, val: string) => {
    setIsSavingDue(true);
    try {
      const ok = await onUpdateDebtDueDate(debtId, val);
      if (ok) {
        setEditingDueId(null);
        setEditingDueValue('');
      }
    } finally {
      setIsSavingDue(false);
    }
  }, [onUpdateDebtDueDate]);

  const handleSortChange = useCallback((nextSort: DebtSortOption) => {
    setSortBy(nextSort);
    try {
      localStorage.setItem(DEBT_SORT_STORAGE_KEY, nextSort);
    } catch {
      // ignore storage errors
    }
  }, []);

  // Reset pagination limits when search query, view mode, or sort order changes
  useEffect(() => {
    setGroupedLimit(INITIAL_GROUPED_LIMIT);
    setListLimit(INITIAL_LIST_LIMIT);
  }, [deferredDebtSearch, debtViewMode, sortBy]);

  const normalizedQuery = useMemo(() => normalizeArabicFast(deferredDebtSearch), [deferredDebtSearch]);
  const rawSearchTrimmed = useMemo(() => deferredDebtSearch.trim(), [deferredDebtSearch]);

  const openCustomerGroups = useMemo(() => {
    const baseOpen = groupedCustomerDebts.filter(g => g.totalRemaining > 0.001);
    const filtered = (!normalizedQuery && !rawSearchTrimmed)
      ? baseOpen
      : baseOpen.filter(g =>
          g.allNames.some(n => normalizeArabicFast(n).includes(normalizedQuery)) ||
          (g.phone && g.phone.includes(rawSearchTrimmed))
        );

    const sorted = sortCustomerDebtGroups(filtered, sortBy);

    if (!normalizedQuery && !rawSearchTrimmed) {
      return sorted;
    }

    // Prioritize exact / prefix name or phone matches when actively searching
    const getGroupRank = (g: CustomerDebtGroup): number => {
      if (rawSearchTrimmed && g.phone === rawSearchTrimmed) return 3;
      if (normalizedQuery) {
        if (g.allNames.some(n => normalizeArabicFast(n) === normalizedQuery)) return 3;
        if (g.allNames.some(n => normalizeArabicFast(n).startsWith(normalizedQuery))) return 2;
      }
      if (rawSearchTrimmed && g.phone && g.phone.startsWith(rawSearchTrimmed)) return 2;
      return 1;
    };

    return [...sorted].sort((a, b) => getGroupRank(b) - getGroupRank(a));
  }, [groupedCustomerDebts, normalizedQuery, rawSearchTrimmed, sortBy]);

  const openDebts = useMemo(() => {
    const baseOpen = debts.filter(d => d.status === 'open');
    const filtered = (!normalizedQuery && !rawSearchTrimmed)
      ? baseOpen
      : baseOpen.filter(d =>
          normalizeArabicFast(d.customerName).includes(normalizedQuery) ||
          (d.customerPhone && d.customerPhone.includes(rawSearchTrimmed))
        );

    const effectiveSort: DebtSortOption = sortBy === 'most_debts' ? 'highest_amount' : sortBy;
    const sorted = sortIndividualDebts(filtered, effectiveSort);

    if (!normalizedQuery && !rawSearchTrimmed) {
      return sorted;
    }

    const getDebtRank = (d: Debt): number => {
      if (rawSearchTrimmed && d.customerPhone === rawSearchTrimmed) return 3;
      const normName = normalizeArabicFast(d.customerName);
      if (normalizedQuery) {
        if (normName === normalizedQuery) return 3;
        if (normName.startsWith(normalizedQuery)) return 2;
      }
      if (rawSearchTrimmed && d.customerPhone && d.customerPhone.startsWith(rawSearchTrimmed)) return 2;
      return 1;
    };

    return [...sorted].sort((a, b) => getDebtRank(b) - getDebtRank(a));
  }, [debts, normalizedQuery, rawSearchTrimmed, sortBy]);

  const overdueStats = useMemo(() => {
    let overdueDebtCount = 0;
    let overdueTotalAmount = 0;
    let dueTodayCount = 0;
    for (const d of debts) {
      if (d.status !== 'open') continue;
      const rem = Math.max(0, roundTND3((d.amount || 0) - (d.paid || 0)));
      if (rem <= 0.001) continue;
      const status = getDebtDueStatus(d.dueDate, todayISO);
      if (status === 'overdue') {
        overdueDebtCount++;
        overdueTotalAmount += rem;
      } else if (status === 'due_today') {
        dueTodayCount++;
      }
    }
    const overdueCustomerCount = groupedCustomerDebts.filter(
      g => g.totalRemaining > 0.001 && getGroupDueInfo(g, todayISO).hasOverdue
    ).length;
    return {
      overdueDebtCount,
      overdueCustomerCount,
      overdueTotalAmount: roundTND3(overdueTotalAmount),
      dueTodayCount
    };
  }, [debts, groupedCustomerDebts, todayISO]);

  const visibleCustomerGroups = useMemo(() => {
    return openCustomerGroups.slice(0, groupedLimit);
  }, [openCustomerGroups, groupedLimit]);

  const visibleOpenDebts = useMemo(() => {
    return openDebts.slice(0, listLimit);
  }, [openDebts, listLimit]);

  const toggleExpandGroup = useCallback((groupId: string) => {
    setExpandedCustomerGroups(prev => ({ ...prev, [groupId]: !prev[groupId] }));
  }, []);

  const handleGroupedScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    if (el.scrollHeight - el.scrollTop - el.clientHeight < 140) {
      setGroupedLimit(prev => (prev < openCustomerGroups.length ? prev + 40 : prev));
    }
  }, [openCustomerGroups.length]);

  const handleListScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    if (el.scrollHeight - el.scrollTop - el.clientHeight < 140) {
      setListLimit(prev => (prev < openDebts.length ? prev + 50 : prev));
    }
  }, [openDebts.length]);

  const sortOptions = useMemo(() => {
    const base: { id: DebtSortOption; label: string }[] = [
      { id: 'highest_amount', label: 'الأعلى مبلغاً' },
      { id: 'newest', label: 'الأحدث' },
      { id: 'oldest', label: 'الأقدم' },
      { id: 'lowest_amount', label: 'الأقل مبلغاً' },
      { id: 'name_asc', label: 'الاسم (أ-ي)' }
    ];
    if (debtViewMode === 'grouped') {
      base.splice(4, 0, { id: 'most_debts', label: 'الأكثر ديوناً' });
    }
    return base;
  }, [debtViewMode]);

  const activeSortForView: DebtSortOption =
    debtViewMode === 'list' && sortBy === 'most_debts' ? 'highest_amount' : sortBy;

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {/* Add debt form */}
      <ManualDebtForm
        groupedCustomerDebts={groupedCustomerDebts}
        onAddManualDebt={onAddManualDebt}
      />

      {/* Debts listing columns (width 2) */}
      <div className="md:col-span-2 space-y-4">
        <div className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 p-5 shadow-xs space-y-3">

          {/* Header with stats and View Mode Switcher */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-stone-100 dark:border-stone-800">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-extrabold text-stone-800 dark:text-stone-100 text-sm">📋 الديون المفتوحة</h3>
                <span className="bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 px-2.5 py-0.5 rounded-full text-[10px] font-black font-mono tabular-nums">
                  المجموع: {totalOwed.toFixed(3)} د.ت
                </span>
              </div>
              <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5 tabular-nums">
                {openCustomerGroups.length} حرفاء مدينين • إجمالي {openDebts.length} دين مفتوح
              </p>
            </div>

            {/* View Mode Switcher */}
            <div className="flex items-center bg-stone-100 dark:bg-stone-800 p-1 rounded-xl gap-1 text-xs shrink-0 self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setDebtViewMode('grouped')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold transition-all text-[11px] whitespace-nowrap shrink-0 cursor-pointer ${
                  debtViewMode === 'grouped'
                    ? 'bg-white dark:bg-stone-900 text-rose-700 dark:text-rose-400 shadow-xs'
                    : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'
                }`}
              >
                <Users size={13} /> تجميع ذكي للحرفاء ({openCustomerGroups.length})
              </button>
              <button
                type="button"
                onClick={() => setDebtViewMode('list')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold transition-all text-[11px] whitespace-nowrap shrink-0 cursor-pointer ${
                  debtViewMode === 'list'
                    ? 'bg-white dark:bg-stone-900 text-rose-700 dark:text-rose-400 shadow-xs'
                    : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'
                }`}
              >
                <Layers size={13} /> السجلات الفردية ({openDebts.length})
              </button>
            </div>
          </div>

          {/* Search Bar & Sort Toolbar */}
          <div className="space-y-2">
            <div className="relative">
              <input
                type="text"
                placeholder="🔍 فتش باسم الحريف (يتعرف على الحروف المختلفة والأرقام)..."
                value={debtSearch}
                onChange={e => setDebtSearch(e.target.value)}
                className="w-full bg-stone-50 dark:bg-stone-800/80 border border-stone-200 dark:border-stone-700 pl-10 pr-3 py-2 rounded-xl text-xs text-stone-800 dark:text-stone-100 focus:ring-2 focus:ring-rose-500 focus:outline-none"
              />
              <Search className="absolute left-3 top-2.5 text-stone-400" size={14} />
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[11px] font-bold text-stone-500 dark:text-stone-400 flex items-center gap-1 ml-1 shrink-0">
                <ArrowUpDown size={12} /> ترتيب:
              </span>
              <div className="flex items-center flex-wrap gap-1 bg-stone-100/90 dark:bg-stone-800/80 p-1 rounded-xl">
                {sortOptions.map(opt => {
                  const isActive = activeSortForView === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleSortChange(opt.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-white dark:bg-stone-900 text-rose-700 dark:text-rose-400 shadow-xs'
                          : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Overdue & Due-Today Alert Banner */}
          {overdueStats.overdueDebtCount > 0 && (
            <div className="flex items-start sm:items-center justify-between gap-2.5 p-3 rounded-xl bg-red-100/90 dark:bg-red-950/55 border border-red-400 dark:border-red-600 text-red-950 dark:text-red-100 text-xs">
              <div className="flex items-start sm:items-center gap-2">
                <AlertTriangle size={16} className="text-red-600 dark:text-red-400 shrink-0 mt-0.5 sm:mt-0" />
                <div>
                  <span className="font-black">
                    تنبيه: {overdueStats.overdueDebtCount} {overdueStats.overdueDebtCount === 1 ? 'دين فات أجله' : 'ديون فات أجلها'}
                  </span>
                  <span className="text-[11px] text-red-800 dark:text-red-300 mr-1.5 tabular-nums">
                    ({overdueStats.overdueCustomerCount} {overdueStats.overdueCustomerCount === 1 ? 'حريف' : 'حرفاء'} · المجموع {overdueStats.overdueTotalAmount.toFixed(3)} د.ت) — تظهر تلقائياً في أول القائمة
                  </span>
                </div>
              </div>
              {overdueStats.dueTodayCount > 0 && (
                <span className="text-[10px] font-bold bg-amber-100 dark:bg-amber-950 text-amber-900 dark:text-amber-300 px-2 py-0.5 rounded-full whitespace-nowrap shrink-0 tabular-nums">
                  +{overdueStats.dueTodayCount} يحل اليوم
                </span>
              )}
            </div>
          )}
          {overdueStats.overdueDebtCount === 0 && overdueStats.dueTodayCount > 0 && (
            <div className="flex items-center gap-2 p-2.5 rounded-xl bg-amber-100/80 dark:bg-amber-950/45 border border-amber-400 dark:border-amber-600/80 text-amber-950 dark:text-amber-200 text-xs">
              <Calendar size={14} className="text-amber-700 dark:text-amber-400 shrink-0" />
              <span className="font-bold tabular-nums">
                تذكير: يوجد {overdueStats.dueTodayCount} {overdueStats.dueTodayCount === 1 ? 'دين يحل خلاصه اليوم' : 'ديون يحل خلاصها اليوم'} — تظهر تلقائياً في أول القائمة.
              </span>
            </div>
          )}

          {/* GROUPED VIEW */}
          {debtViewMode === 'grouped' && (
            <div
              onScroll={handleGroupedScroll}
              className="space-y-3 max-h-[500px] overflow-y-auto pr-1"
            >
              {openCustomerGroups.length === 0 ? (
                <div className="text-center py-10 space-y-1 text-stone-400 dark:text-stone-500">
                  <CheckCircle size={32} className="mx-auto text-emerald-500 opacity-80" />
                  <p className="font-bold text-xs">لا يوجد أي ديون مفتوحة حالياً 🎉</p>
                  <p className="text-[10px]">كافة الحرفاء قاموا بتسوية مستحقاتهم بالكامل</p>
                </div>
              ) : (
                <>
                  {visibleCustomerGroups.map(group => (
                    <DebtCustomerGroupCard
                      key={group.id}
                      group={group}
                      todayISO={todayISO}
                      isExpanded={!!expandedCustomerGroups[group.id]}
                      currentRole={currentRole}
                      editingDueId={editingDueId}
                      editingDueValue={editingDueValue}
                      isSavingDue={isSavingDue}
                      onStartEditDue={handleStartEditDue}
                      onChangeDueValue={setEditingDueValue}
                      onSaveDue={handleSaveDue}
                      onCancelEditDue={handleCancelEditDue}
                      onToggleExpand={toggleExpandGroup}
                      onEditCustomer={onEditCustomer}
                      onPayCustomerGroup={onPayCustomerGroup}
                      onPayDebt={onPayDebt}
                      onDeleteDebt={onDeleteDebt}
                    />
                  ))}
                  {openCustomerGroups.length > groupedLimit && (
                    <div className="flex items-center justify-center gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => setGroupedLimit(prev => prev + 40)}
                        className="bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-200 font-bold px-4 py-2 rounded-xl text-xs cursor-pointer transition-colors"
                      >
                        عرض المزيد (+{Math.min(40, openCustomerGroups.length - groupedLimit)} من أصل {openCustomerGroups.length - groupedLimit} متبقي)
                      </button>
                      <button
                        type="button"
                        onClick={() => setGroupedLimit(openCustomerGroups.length)}
                        className="text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200 font-bold px-3 py-2 rounded-xl text-[11px] cursor-pointer"
                      >
                        عرض الكل
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* FLAT LIST VIEW */}
          {debtViewMode === 'list' && (
            <div
              onScroll={handleListScroll}
              className="space-y-2 max-h-[500px] overflow-y-auto pr-1"
            >
              {openDebts.length === 0 ? (
                <p className="text-stone-400 text-center py-8 text-xs">لا يوجد أي ديون مفتوحة حالياً 🎉</p>
              ) : (
                <>
                  {visibleOpenDebts.map((d, idx) => {
                    const remaining = Math.max(0, roundTND3(d.amount - d.paid));
                    const dueStatus = getDebtDueStatus(d.dueDate, todayISO);
                    const overdueDays = dueStatus === 'overdue' ? getDaysOverdue(d.dueDate, todayISO) : 0;
                    const rowTone = dueStatus === 'overdue'
                      ? 'bg-red-100/85 dark:bg-red-950/50 hover:bg-red-100 dark:hover:bg-red-950/60 border-red-500 dark:border-red-600 ring-1 ring-red-400/70 dark:ring-red-700/60'
                      : dueStatus === 'due_today'
                      ? 'bg-amber-100/85 dark:bg-amber-950/45 hover:bg-amber-100 dark:hover:bg-amber-950/55 border-amber-400 dark:border-amber-600/85 ring-1 ring-amber-300/80 dark:ring-amber-700/50'
                      : 'bg-stone-50 dark:bg-stone-800/60 hover:bg-stone-100/50 dark:hover:bg-stone-800 border-stone-100 dark:border-stone-700/60';
                    return (
                      <div key={d.id || idx} className={`p-3 border rounded-xl transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${rowTone}`}>
                        <div className="space-y-0.5 flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-stone-900 dark:text-stone-100">{d.customerName}</span>
                            {dueStatus === 'overdue' && (
                              <span className="inline-flex items-center gap-1 bg-red-600 text-white font-black px-2 py-0.5 rounded-full text-[10px] tabular-nums">
                                <AlertTriangle size={10} /> فات الأجل منذ {overdueDays} يوم
                              </span>
                            )}
                            {dueStatus === 'due_today' && (
                              <span className="inline-flex items-center gap-1 bg-amber-600 text-white font-black px-2 py-0.5 rounded-full text-[10px]">
                                <Calendar size={10} /> يحل الخلاص اليوم
                              </span>
                            )}
                          </div>
                          {d.customerPhone && (
                            <div className="text-[10px] text-stone-400 font-mono">
                              📞 <span dir="ltr" className="inline-block font-mono">{d.customerPhone}</span>
                            </div>
                          )}
                          <div className="text-[10px] text-stone-500 dark:text-stone-400 mt-0.5">📝 التفاصيل: {d.note}</div>
                          <div className="text-[10px] text-stone-500 dark:text-stone-400 flex items-center flex-wrap gap-x-2 gap-y-0.5 tabular-nums">
                            <span>
                              التاريخ: <span dir="ltr" className="inline-block font-mono">{formatDateTN(d.date)}</span>
                            </span>
                            {d.dueDate && (
                              <span
                                className={`inline-flex items-center gap-1 font-bold ${
                                  dueStatus === 'overdue'
                                    ? 'text-red-700 dark:text-red-300'
                                    : dueStatus === 'due_today'
                                    ? 'text-amber-700 dark:text-amber-300'
                                    : 'text-stone-600 dark:text-stone-300'
                                }`}
                              >
                                <Calendar size={10} />
                                تاريخ الخلاص: <span dir="ltr" className="inline-block font-mono">{formatDueDateTN(d.dueDate)}</span>
                              </span>
                            )}
                            <DebtDueDateEditor
                              debtId={d.id}
                              currentDueDate={d.dueDate}
                              isEditing={editingDueId === d.id}
                              editingValue={editingDueValue}
                              isSaving={isSavingDue}
                              onStartEdit={handleStartEditDue}
                              onChangeValue={setEditingDueValue}
                              onSave={handleSaveDue}
                              onCancel={handleCancelEditDue}
                            />
                          </div>
                        </div>
                        <div className="flex flex-col items-end gap-1.5 shrink-0">
                          <div className="font-bold font-mono tabular-nums">
                            <span className="text-stone-400">المجموع: {d.amount.toFixed(3)}</span>{' '}
                            <span className={dueStatus === 'overdue' ? 'text-red-700 dark:text-red-300' : dueStatus === 'due_today' ? 'text-amber-900 dark:text-amber-200' : 'text-rose-700 dark:text-rose-400'}>
                              المتبقي: {remaining.toFixed(3)} د.ت
                            </span>
                          </div>
                          <div className="flex gap-1.5">
                            <button onClick={() => onPayDebt(d.id, true)} className="bg-emerald-700 hover:bg-emerald-800 text-white font-bold px-2 py-1 rounded-lg text-[10px] cursor-pointer">
                              ✅ سداد كامل
                            </button>
                            <button onClick={() => onPayDebt(d.id, false)} className="bg-amber-600 hover:bg-amber-700 text-white font-bold px-2 py-1 rounded-lg text-[10px] cursor-pointer">
                              💵 جزء
                            </button>
                            {currentRole === 'manager' && (
                              <button onClick={() => onDeleteDebt(d.id)} className="text-stone-400 hover:text-red-700 cursor-pointer p-1">
                                <Trash2 size={13} />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  {openDebts.length > listLimit && (
                    <div className="flex items-center justify-center gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => setListLimit(prev => prev + 50)}
                        className="bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-200 font-bold px-4 py-2 rounded-xl text-xs cursor-pointer transition-colors"
                      >
                        عرض المزيد (+{Math.min(50, openDebts.length - listLimit)} من أصل {openDebts.length - listLimit} متبقي)
                      </button>
                      <button
                        type="button"
                        onClick={() => setListLimit(openDebts.length)}
                        className="text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200 font-bold px-3 py-2 rounded-xl text-[11px] cursor-pointer"
                      >
                        عرض الكل
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        {/* Recently paid debts */}
        <div className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 p-5 shadow-xs text-xs">
          <h3 className="font-extrabold text-stone-800 dark:text-stone-100 text-xs mb-3 text-emerald-800 dark:text-emerald-400 flex items-center gap-1.5">
            <CheckCircle size={14} /> ديون مخلصة مؤخراً
          </h3>
          {paidDebts.length === 0 ? (
            <p className="text-stone-400 dark:text-stone-500 text-center py-6">لا توجد ديون مخلصة مسجلة</p>
          ) : (
            <div className="space-y-1.5">
              {paidDebts.map((d, idx) => (
                <div key={d.id || idx} className="flex justify-between items-center p-2.5 bg-emerald-50/45 dark:bg-emerald-950/30 rounded-xl border border-emerald-100 dark:border-emerald-900/40 gap-2">
                  <div className="min-w-0">
                    <span className="font-bold text-stone-800 dark:text-stone-200">{d.customerName}</span>
                    {d.note && <span className="text-[10px] text-stone-400 mr-2">{d.note}</span>}
                    <span className="text-[10px] text-stone-400 mr-2 tabular-nums">
                      · <span dir="ltr" className="inline-block font-mono">{formatDateTN(d.date)}</span>
                    </span>
                  </div>
                  <span className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400 font-bold shrink-0">{d.amount.toFixed(3)} د.ت</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
});
