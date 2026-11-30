import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  ArrowRight,
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  Briefcase,
  Calendar,
  CheckCircle2,
  Clock,
  Plus,
  Receipt,
  Trash2,
  Users,
  Wallet,
} from 'lucide-react';
import { CashboxOperation, MultiProjectStore, ProjectRecord } from '../types/dashboard';
import {
  formatFullDate,
  formatNumber,
  getProjectFinancialSummary,
  getStageCompletionPercent,
  getStageDateBounds,
} from '../data/defaultData';

export interface OverdueItem {
  id: string;
  projectId: string;
  projectTitle: string;
  stageName: string;
  itemTitle: string;
  kind: 'work' | 'payment';
  assignee?: string;
  deadline: string;
  daysOverdue: number;
  statusLabel: string;
}

function diffDaysIso(laterIso: string, earlierIso: string): number {
  const a = new Date(`${laterIso}T00:00:00Z`).getTime();
  const b = new Date(`${earlierIso}T00:00:00Z`).getTime();
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 0;
  return Math.max(0, Math.round((a - b) / 86400000));
}

export function getOverdueItems(
  projects: ProjectRecord[],
  referenceIso = new Date().toISOString().slice(0, 10)
): OverdueItem[] {
  const items: OverdueItem[] = [];

  for (const project of projects) {
    if (project.status !== 'active') continue;

    for (const stage of project.stages) {
      const bounds = getStageDateBounds(stage);

      if (stage.workStages && stage.workStages.length > 0) {
        for (const ws of stage.workStages) {
          if (ws.progress < 100 && ws.plannedEnd && ws.plannedEnd < referenceIso) {
            items.push({
              id: `${project.id}-${stage.id}-${ws.id}`,
              projectId: project.id,
              projectTitle: project.title,
              stageName: stage.name,
              itemTitle: ws.title,
              kind: 'work',
              assignee: ws.assignee,
              deadline: ws.plannedEnd,
              daysOverdue: diffDaysIso(referenceIso, ws.plannedEnd),
              statusLabel: `Готовность ${ws.progress}%`,
            });
          }
        }
      }

      if (!stage.paid && bounds.endDate && bounds.endDate < referenceIso) {
        const pct = getStageCompletionPercent(stage);
        items.push({
          id: `${project.id}-${stage.id}-payment`,
          projectId: project.id,
          projectTitle: project.title,
          stageName: stage.name,
          itemTitle: stage.name,
          kind: 'payment',
          deadline: bounds.endDate,
          daysOverdue: diffDaysIso(referenceIso, bounds.endDate),
          statusLabel: `Ожидается оплата (${formatNumber(stage.amount)} ${project.currency}) · работы ${pct}%`,
        });
      }
    }
  }

  return items.sort((a, b) => b.daysOverdue - a.daysOverdue);
}

interface GlobalDashboardProps {
  store: MultiProjectStore;
  onJumpToProject: (projectId: string) => void;
  onUpdateCashboxSettings: (patch: Partial<MultiProjectStore>) => void;
  onAddCashboxOperation: () => void;
  onUpdateCashboxOperation: (id: string, patch: Partial<CashboxOperation>) => void;
  onDeleteCashboxOperation: (id: string) => void;
}

type PortfolioFilter = 'all' | 'active' | 'archived';

const MONTH_NAMES_RU = [
  'Январь',
  'Февраль',
  'Март',
  'Апрель',
  'Май',
  'Июнь',
  'Июль',
  'Август',
  'Сентябрь',
  'Октябрь',
  'Ноябрь',
  'Декабрь',
];

function formatMonthKey(year: number, month: number): string {
  return `${year}-${String(month + 1).padStart(2, '0')}`;
}

function parseMonthKey(ym: string): { year: number; month: number; label: string } {
  const [y, m] = ym.split('-').map(Number);
  const year = y || 2026;
  const month = (m || 1) - 1;
  return {
    year,
    month,
    label: `${MONTH_NAMES_RU[month]} ${year}`,
  };
}

export const GlobalDashboard: React.FC<GlobalDashboardProps> = ({
  store,
  onJumpToProject,
  onUpdateCashboxSettings,
  onAddCashboxOperation,
  onUpdateCashboxOperation,
  onDeleteCashboxOperation,
}) => {
  const { projects, cashboxOpeningBalance, cashboxOpeningDate, cashboxOperations } = store;
  const [scope, setScope] = useState<PortfolioFilter>('all');
  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);

  // Available months list derived from opening date, stage payment dates, team payout dates, and operations
  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    const nowYm = todayIso.slice(0, 7);
    set.add(nowYm);
    if (cashboxOpeningDate) {
      set.add(cashboxOpeningDate.slice(0, 7));
    }

    projects.forEach((p) => {
      p.stages.forEach((s) => {
        if (s.paid && s.paidDate) {
          set.add(s.paidDate.slice(0, 7));
        }
      });
      p.team.forEach((t) => {
        if (t.paidAmount > 0 && t.paidDate) {
          set.add(t.paidDate.slice(0, 7));
        }
      });
    });

    cashboxOperations.forEach((op) => {
      if (op.date) {
        set.add(op.date.slice(0, 7));
      }
    });

    const sorted = Array.from(set).sort((a, b) => b.localeCompare(a));
    return sorted;
  }, [projects, cashboxOperations, cashboxOpeningDate, todayIso]);

  const [selectedMonth, setSelectedMonth] = useState<string>(() => {
    const currentYm = todayIso.slice(0, 7);
    return availableMonths.includes(currentYm) ? currentYm : availableMonths[0] || currentYm;
  });

  const filteredProjects = useMemo(() => {
    if (scope === 'active') return projects.filter((p) => p.status === 'active');
    if (scope === 'archived') {
      return projects.filter((p) => p.status === 'archived');
    }
    return projects;
  }, [projects, scope]);

  // Cashbox Today Calculation
  const cashboxToday = useMemo(() => {
    let balance = Number(cashboxOpeningBalance) || 0;

    // Client inflows up to today
    projects.forEach((p) => {
      p.stages.forEach((s) => {
        if (s.paid) {
          const dt = s.paidDate || s.endDate || todayIso;
          if (dt <= todayIso) {
            balance += s.amount;
          }
        }
      });
    });

    // Team payouts up to today
    projects.forEach((p) => {
      p.team.forEach((t) => {
        if (t.paidAmount > 0) {
          const dt = t.paidDate || todayIso;
          if (dt <= todayIso) {
            balance -= t.paidAmount;
          }
        }
      });
    });

    // Studio cashbox operations up to today
    cashboxOperations.forEach((op) => {
      if (op.date <= todayIso) {
        if (op.type === 'income') {
          balance += op.amount;
        } else {
          balance -= op.amount;
        }
      }
    });

    return balance;
  }, [projects, cashboxOperations, cashboxOpeningBalance, todayIso]);

  // Selected Month Debit/Credit breakdown
  const monthStats = useMemo(() => {
    let debit = 0;
    let credit = 0;
    const debitCategories: Record<string, number> = {
      'Оплаты по договорам': 0,
      'Прочие приходы': 0,
    };
    const creditCategories: Record<string, number> = {
      'ЗП команды': 0,
      'Налоги': 0,
      'Аренда': 0,
      'Прочие расходы': 0,
    };

    // Client inflows in selectedMonth
    projects.forEach((p) => {
      p.stages.forEach((s) => {
        if (s.paid) {
          const dt = s.paidDate || s.endDate || '';
          if (dt.startsWith(selectedMonth)) {
            debit += s.amount;
            debitCategories['Оплаты по договорам'] =
              (debitCategories['Оплаты по договорам'] || 0) + s.amount;
          }
        }
      });
    });

    // Team payouts in selectedMonth
    projects.forEach((p) => {
      p.team.forEach((t) => {
        if (t.paidAmount > 0) {
          const dt = t.paidDate || '';
          if (dt.startsWith(selectedMonth)) {
            credit += t.paidAmount;
            creditCategories['ЗП команды'] =
              (creditCategories['ЗП команды'] || 0) + t.paidAmount;
          }
        }
      });
    });

    // Studio operations in selectedMonth
    cashboxOperations.forEach((op) => {
      if (op.date && op.date.startsWith(selectedMonth)) {
        if (op.type === 'income') {
          debit += op.amount;
          const cat = op.category || 'Прочие приходы';
          debitCategories[cat] = (debitCategories[cat] || 0) + op.amount;
        } else {
          credit += op.amount;
          const cat = op.category || 'Прочие расходы';
          creditCategories[cat] = (creditCategories[cat] || 0) + op.amount;
        }
      }
    });

    const netMonthly = debit - credit;

    return {
      debit,
      credit,
      netMonthly,
      debitCategories: Object.entries(debitCategories).filter(([_, v]) => v > 0),
      creditCategories: Object.entries(creditCategories).filter(([_, v]) => v > 0),
    };
  }, [projects, cashboxOperations, selectedMonth]);

  const portfolioMetrics = useMemo(() => {
    let receivedFromClients = 0;
    let totalPlannedIncome = 0;
    let spentOnSalaries = 0;
    let plannedSalaries = 0;
    let spentOnExpenses = 0;
    let plannedExpenses = 0;

    const projectRows = filteredProjects.map((project) => {
      const fin = getProjectFinancialSummary(project);
      receivedFromClients += fin.paidIncome;
      totalPlannedIncome += fin.totalIncome;
      spentOnSalaries += fin.salaryExpensesPaid;
      plannedSalaries += fin.salaryExpensesPlanned;
      spentOnExpenses += fin.projectExpensesPaid;
      plannedExpenses += fin.projectExpensesPlanned;

      const projectOverdue = getOverdueItems([project], todayIso);

      return {
        project,
        fin,
        overdueCount: projectOverdue.length,
      };
    });

    const overdueItems = getOverdueItems(filteredProjects, todayIso);

    return {
      receivedFromClients,
      totalPlannedIncome,
      spentOnSalaries,
      plannedSalaries,
      spentOnExpenses,
      plannedExpenses,
      overdueItems,
      projectRows,
    };
  }, [filteredProjects, todayIso]);

  const activeCount = projects.filter((p) => p.status === 'active').length;
  const archivedCount = projects.filter((p) => p.status === 'archived').length;
  const primaryCurrency = projects[0]?.currency || 'тыс. ₽';

  return (
    <div className="space-y-8">
      {/* Top Header + Filter */}
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-[#B8956A]">
            Сводка студии
          </p>
          <h1 className="font-serif-display text-3xl sm:text-4xl font-bold tracking-tight text-[#1F1D1A]">
            Общий дашборд и касса студии
          </h1>
          <p className="text-xs text-[#7A736A]">
            Контроль остатка в кассе, месячный Debit/Credit, поступления, выплаты и просрочки по объектам
          </p>
        </div>

        <div className="inline-flex items-center p-1 rounded-xl border border-[#E6DFD5] bg-white shrink-0 self-start md:self-auto">
          {(
            [
              { key: 'all', label: `Все (${projects.length})` },
              { key: 'active', label: `Активные (${activeCount})` },
              { key: 'archived', label: `Архив (${archivedCount})` },
            ] as const
          ).map((tab) => {
            const active = scope === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setScope(tab.key)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#1F1D1A] text-[#FAF8F5]'
                    : 'text-[#6B655D] hover:text-[#1F1D1A]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* ==================== GLOBAL CASHBOX BLOCK ("КАССА") ==================== */}
      <section className="bg-white border border-[#E6DFD5] rounded-xl p-6 lg:p-8 space-y-6 print-break-avoid">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-[#E6DFD5]">
          <div>
            <div className="flex items-center gap-2">
              <Wallet className="w-5 h-5 text-[#B8956A]" />
              <h2 className="font-serif-display text-2xl font-bold text-[#1F1D1A]">
                Касса студии и движение средств
              </h2>
            </div>
            <p className="text-xs text-[#7A736A] mt-1">
              Остаток средств на сегодня, начальный баланс, месячный Дебет / Кредит и прочие операции студии
            </p>
          </div>

          {/* Opening Balance Settings */}
          <div className="flex flex-wrap items-center gap-3 bg-[#FAF8F5] border border-[#E6DFD5] rounded-xl p-3">
            <label className="text-xs text-[#6B655D] flex flex-col gap-1">
              <span>Начальный остаток ({primaryCurrency}):</span>
              <input
                type="number"
                step="1"
                value={cashboxOpeningBalance}
                onChange={(e) =>
                  onUpdateCashboxSettings({
                    cashboxOpeningBalance: Number(e.target.value) || 0,
                  })
                }
                className="w-28 text-xs font-bold text-[#1F1D1A] bg-white border border-[#E6DFD5] focus:border-[#B8956A] focus:outline-none rounded px-2 py-1 tabular-nums"
              />
            </label>
            <label className="text-xs text-[#6B655D] flex flex-col gap-1">
              <span>Дата отсчёта:</span>
              <input
                type="date"
                value={cashboxOpeningDate}
                onChange={(e) =>
                  onUpdateCashboxSettings({
                    cashboxOpeningDate: e.target.value || '2026-11-01',
                  })
                }
                className="text-xs font-medium text-[#1F1D1A] bg-white border border-[#E6DFD5] focus:border-[#B8956A] focus:outline-none rounded px-2 py-1 tabular-nums"
              />
            </label>
          </div>
        </div>

        {/* 2 Prominent Cashbox Cards: Today Balance + Monthly Summary */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Card 1: Остаток в кассе на сегодня */}
          <div className="bg-[#FAF8F5] border border-[#E6DFD5] rounded-xl p-6 flex flex-col justify-between gap-4">
            <div className="flex items-start justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#6B655D]">
                Остаток в кассе на сегодня
              </span>
              <span className="inline-flex items-center gap-1 text-[10px] font-medium bg-white border border-[#E6DFD5] px-2 py-0.5 rounded text-[#7A736A] tabular-nums">
                на {formatFullDate(todayIso)}
              </span>
            </div>
            <div className="space-y-1">
              <div
                className={`text-4xl font-bold tabular-nums tracking-tight ${
                  cashboxToday < 0 ? 'text-[#C46D5E]' : 'text-[#1F1D1A]'
                }`}
              >
                {cashboxToday > 0 ? '+' : ''}
                {formatNumber(cashboxToday)}{' '}
                <span className="text-base font-medium text-[#7A736A]">
                  {primaryCurrency}
                </span>
              </div>
              <p className="text-xs text-[#7A736A]">
                Нач. остаток ({formatNumber(cashboxOpeningBalance)}) + приходы до сегодня − выплаты до сегодня
              </p>
            </div>
          </div>

          {/* Card 2 & 3: Monthly Debit / Credit Selector */}
          <div className="lg:col-span-2 bg-[#FAF8F5] border border-[#E6DFD5] rounded-xl p-6 flex flex-col justify-between gap-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#B8956A]" />
                <span className="text-xs font-semibold uppercase tracking-wider text-[#6B655D]">
                  Движение средств за месяц
                </span>
              </div>

              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                aria-label="Выбрать месяц кассы"
                className="text-xs font-bold text-[#1F1D1A] bg-white border border-[#E6DFD5] focus:border-[#B8956A] focus:outline-none rounded-lg px-3 py-1.5 cursor-pointer tabular-nums"
              >
                {availableMonths.map((ym) => {
                  const parsed = parseMonthKey(ym);
                  return (
                    <option key={ym} value={ym}>
                      {parsed.label}
                    </option>
                  );
                })}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
              <div className="bg-white border border-[#E6DFD5] rounded-lg p-3 space-y-1">
                <div className="flex items-center gap-1 text-[11px] text-[#4E735D] font-semibold">
                  <ArrowDownLeft className="w-3.5 h-3.5" />
                  <span>Приход за месяц</span>
                </div>
                <div className="text-xl font-bold text-[#4E735D] tabular-nums">
                  +{formatNumber(monthStats.debit)} {primaryCurrency}
                </div>
                <div className="text-[10px] text-[#7A736A] truncate">
                  {monthStats.debitCategories.map(([cat, val]) => `${cat}: ${formatNumber(val)}`).join(' · ') || 'Нет приходов'}
                </div>
              </div>

              <div className="bg-white border border-[#E6DFD5] rounded-lg p-3 space-y-1">
                <div className="flex items-center gap-1 text-[11px] text-[#C46D5E] font-semibold">
                  <ArrowUpRight className="w-3.5 h-3.5" />
                  <span>Расход + ЗП за месяц</span>
                </div>
                <div className="text-xl font-bold text-[#C46D5E] tabular-nums">
                  −{formatNumber(monthStats.credit)} {primaryCurrency}
                </div>
                <div className="text-[10px] text-[#7A736A] truncate">
                  {monthStats.creditCategories.map(([cat, val]) => `${cat}: ${formatNumber(val)}`).join(' · ') || 'Нет расходов'}
                </div>
              </div>

              <div className="bg-white border border-[#E6DFD5] rounded-lg p-3 space-y-1">
                <div className="text-[11px] text-[#6B655D] font-semibold">
                  Итого за месяц
                </div>
                <div
                  className={`text-xl font-bold tabular-nums ${
                    monthStats.netMonthly < 0 ? 'text-[#C46D5E]' : 'text-[#4E735D]'
                  }`}
                >
                  {monthStats.netMonthly > 0 ? '+' : ''}
                  {formatNumber(monthStats.netMonthly)} {primaryCurrency}
                </div>
                <div className="text-[10px] text-[#7A736A]">
                  Дебет − Кредит
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Proчие операции кассы (General studio expenses / manual adjustments) */}
        <div className="space-y-4 pt-4 border-t border-[#E6DFD5]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-[#1F1D1A]">
                Прочие операции кассы (студийные расходы и приходы)
              </h3>
              <p className="text-xs text-[#7A736A]">
                Аренда, налоги, фиксированные оклады студии, подписки или ручные корректировки баланса
              </p>
            </div>

            <button
              type="button"
              onClick={onAddCashboxOperation}
              className="no-print inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#1F1D1A] text-[#FAF8F5] hover:bg-[#332F2A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-[#B8956A]" />
              <span>Добавить операцию</span>
            </button>
          </div>

          {cashboxOperations.length === 0 ? (
            <div className="bg-[#FAF8F5] border border-[#E6DFD5] rounded-xl p-6 text-center text-xs text-[#7A736A]">
              Прочие операции пока не добавлены.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[720px]">
                <thead>
                  <tr className="bg-[#FAF8F5] border-b border-[#E6DFD5] text-[11px] font-semibold uppercase tracking-wider text-[#7A736A]">
                    <th className="py-2.5 px-4">Название / Описание</th>
                    <th className="py-2.5 px-3">Категория</th>
                    <th className="py-2.5 px-3">Тип</th>
                    <th className="py-2.5 px-3">Дата</th>
                    <th className="py-2.5 px-4 text-right">Сумма ({primaryCurrency})</th>
                    <th className="no-print py-2.5 px-4 w-12" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E6DFD5]/70 text-sm">
                  {cashboxOperations.map((op) => (
                    <tr key={op.id} className="hover:bg-[#FAF8F5]/70 transition-colors">
                      <td className="py-3 px-4 font-medium text-[#1F1D1A]">
                        <input
                          type="text"
                          value={op.title}
                          onChange={(e) =>
                            onUpdateCashboxOperation(op.id, { title: e.target.value })
                          }
                          aria-label="Название операции"
                          className="w-full text-sm font-medium text-[#1F1D1A] bg-transparent border-b border-transparent focus:border-[#B8956A] focus:outline-none px-1 py-0.5"
                        />
                      </td>
                      <td className="py-3 px-3 text-xs">
                        <select
                          value={op.category}
                          onChange={(e) =>
                            onUpdateCashboxOperation(op.id, { category: e.target.value })
                          }
                          aria-label="Категория операции"
                          className="text-xs text-[#4A453E] bg-[#FAF8F5] border border-[#E6DFD5] focus:border-[#B8956A] focus:outline-none rounded px-2 py-1 cursor-pointer"
                        >
                          <option value="Аренда">Аренда</option>
                          <option value="Налоги">Налоги</option>
                          <option value="ЗП студии">ЗП студии</option>
                          <option value="Софт и связь">Софт и связь</option>
                          <option value="Корректировка">Корректировка</option>
                          <option value="Прочее">Прочее</option>
                        </select>
                      </td>
                      <td className="py-3 px-3 text-xs">
                        <select
                          value={op.type}
                          onChange={(e) =>
                            onUpdateCashboxOperation(op.id, {
                              type: e.target.value as 'income' | 'expense',
                            })
                          }
                          aria-label="Тип операции"
                          className={`text-xs font-semibold rounded px-2 py-1 cursor-pointer ${
                            op.type === 'income'
                              ? 'bg-[#EEF3F0] text-[#4E735D]'
                              : 'bg-[#FAF0EE] text-[#C46D5E]'
                          }`}
                        >
                          <option value="income">Приход</option>
                          <option value="expense">Расход</option>
                        </select>
                      </td>
                      <td className="py-3 px-3 text-xs tabular-nums text-[#6B655D]">
                        <input
                          type="date"
                          value={op.date}
                          onChange={(e) =>
                            onUpdateCashboxOperation(op.id, { date: e.target.value })
                          }
                          aria-label="Дата операции"
                          className="text-xs text-[#1F1D1A] bg-transparent border-b border-transparent focus:border-[#B8956A] focus:outline-none px-1 py-0.5"
                        />
                      </td>
                      <td
                        className={`py-3 px-4 text-right tabular-nums font-bold ${
                          op.type === 'income' ? 'text-[#4E735D]' : 'text-[#C46D5E]'
                        }`}
                      >
                        <input
                          type="number"
                          min={0}
                          step="0.5"
                          value={op.amount}
                          onChange={(e) =>
                            onUpdateCashboxOperation(op.id, {
                              amount: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          aria-label="Сумма операции"
                          className="w-24 text-right text-sm font-bold tabular-nums bg-transparent border-b border-transparent focus:border-[#B8956A] focus:outline-none px-1 py-0.5"
                        />{' '}
                        <span className="text-xs font-normal text-[#7A736A]">
                          {primaryCurrency}
                        </span>
                      </td>
                      <td className="no-print py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => onDeleteCashboxOperation(op.id)}
                          aria-label={`Удалить операцию ${op.title}`}
                          className="p-1.5 text-[#7A736A] hover:text-[#C46D5E] hover:bg-[#FAF0EE] rounded-md transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* 4 Portfolio KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 print-break-avoid">
        {/* 1. Получено от заказчиков */}
        <div className="bg-white border border-[#E6DFD5] rounded-xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-2">
            <span className="text-xs font-medium text-[#6B655D]">
              Получено от заказчиков
            </span>
            <Banknote className="w-4 h-4 text-[#4E735D] shrink-0" />
          </div>
          <div className="space-y-1">
            <div className="text-2xl font-bold text-[#4E735D] tabular-nums">
              {formatNumber(portfolioMetrics.receivedFromClients)}{' '}
              <span className="text-sm font-medium text-[#7A736A]">
                {primaryCurrency}
              </span>
            </div>
            <p className="text-[11px] text-[#7A736A] tabular-nums">
              Из общего плана: {formatNumber(portfolioMetrics.totalPlannedIncome)}{' '}
              {primaryCurrency}
            </p>
          </div>
        </div>

        {/* 2. Потрачено на ЗП */}
        <div className="bg-white border border-[#E6DFD5] rounded-xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-2">
            <span className="text-xs font-medium text-[#6B655D]">
              Потрачено на ЗП
            </span>
            <Users className="w-4 h-4 text-[#1F1D1A] shrink-0" />
          </div>
          <div className="space-y-1">
            <div className="text-2xl font-bold text-[#1F1D1A] tabular-nums">
              {formatNumber(portfolioMetrics.receivedFromClients > 0 ? portfolioMetrics.projectRows.reduce((acc, r) => acc + r.fin.salaryExpensesPaid, 0) : 0)}{' '}
              <span className="text-sm font-medium text-[#7A736A]">
                {primaryCurrency}
              </span>
            </div>
            <p className="text-[11px] text-[#7A736A] tabular-nums">
              План по ЗП: {formatNumber(portfolioMetrics.plannedSalaries)}{' '}
              {primaryCurrency}
            </p>
          </div>
        </div>

        {/* 3. Потрачено на расходы */}
        <div className="bg-white border border-[#E6DFD5] rounded-xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-2">
            <span className="text-xs font-medium text-[#6B655D]">
              Потрачено на расходы
            </span>
            <Receipt className="w-4 h-4 text-[#B8956A] shrink-0" />
          </div>
          <div className="space-y-1">
            <div className="text-2xl font-bold text-[#1F1D1A] tabular-nums">
              {formatNumber(portfolioMetrics.projectRows.reduce((acc, r) => acc + r.fin.projectExpensesPaid, 0))}{' '}
              <span className="text-sm font-medium text-[#7A736A]">
                {primaryCurrency}
              </span>
            </div>
            <p className="text-[11px] text-[#7A736A] tabular-nums">
              План по расходам: {formatNumber(portfolioMetrics.plannedExpenses)}{' '}
              {primaryCurrency}
            </p>
          </div>
        </div>

        {/* 4. Просрочки */}
        <div
          className={`border rounded-xl p-5 flex flex-col justify-between gap-3 ${
            portfolioMetrics.overdueItems.length > 0
              ? 'bg-[#FAF0EE]/50 border-[#C46D5E]/40'
              : 'bg-white border-[#E6DFD5]'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <span className="text-xs font-medium text-[#6B655D]">
              Просрочки
            </span>
            {portfolioMetrics.overdueItems.length > 0 ? (
              <AlertTriangle className="w-4 h-4 text-[#C46D5E] shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-[#4E735D] shrink-0" />
            )}
          </div>
          <div className="space-y-1">
            <div
              className={`text-2xl font-bold tabular-nums ${
                portfolioMetrics.overdueItems.length > 0
                  ? 'text-[#C46D5E]'
                  : 'text-[#4E735D]'
              }`}
            >
              {portfolioMetrics.overdueItems.length}
            </div>
            <p className="text-[11px] text-[#7A736A]">
              {portfolioMetrics.overdueItems.length > 0
                ? 'Требуют внимания в активных проектах'
                : 'Все активные этапы в графике'}
            </p>
          </div>
        </div>
      </section>

      {/* Overdue Items Section */}
      <section className="bg-white border border-[#E6DFD5] rounded-xl p-6 flex flex-col gap-4 print-break-avoid">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#1F1D1A] flex items-center gap-2">
              <span>Просрочки по проектам</span>
              <span
                className={`inline-flex items-center justify-center min-w-[22px] h-5 px-1.5 rounded-full text-[11px] font-bold tabular-nums ${
                  portfolioMetrics.overdueItems.length > 0
                    ? 'bg-[#FAF0EE] text-[#C46D5E]'
                    : 'bg-[#EEF3F0] text-[#4E735D]'
                }`}
              >
                {portfolioMetrics.overdueItems.length}
              </span>
            </h2>
            <p className="text-xs text-[#7A736A] mt-0.5">
              Незавершённые этапы работ и неоплаченные этапы с истёкшим плановым сроком на{' '}
              {formatFullDate(todayIso)}
            </p>
          </div>
        </div>

        {portfolioMetrics.overdueItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center text-center py-6 px-4 rounded-xl bg-[#FAF8F5] border border-[#E6DFD5]/80">
            <CheckCircle2 className="w-7 h-7 text-[#4E735D] mb-1.5" />
            <p className="text-sm font-semibold text-[#1F1D1A]">
              Просроченных этапов и задач нет
            </p>
            <p className="text-xs text-[#7A736A] mt-0.5 max-w-sm">
              Все активные проекты идут в пределах плановых дат и согласованного графика оплат.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
            {portfolioMetrics.overdueItems.map((item) => (
              <div
                key={item.id}
                className="bg-[#FAF8F5] border border-[#E6DFD5] rounded-lg p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-[#1F1D1A]">
                      {item.projectTitle}
                    </span>
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded ${
                        item.kind === 'payment'
                          ? 'bg-[#FAF0EE] text-[#C46D5E]'
                          : 'bg-[#F3EFE9] text-[#8C6D46]'
                      }`}
                    >
                      {item.kind === 'payment'
                        ? 'Этап оплаты'
                        : `Работа · ${item.assignee || 'Команда'}`}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#C46D5E] tabular-nums">
                      <Clock className="w-3 h-3" />
                      Просрочено на {item.daysOverdue} дн.
                    </span>
                  </div>

                  <div className="text-xs font-medium text-[#1F1D1A] truncate">
                    {item.itemTitle}
                    {item.kind === 'work' && (
                      <span className="text-[#7A736A] font-normal">
                        {' '}
                        ({item.stageName})
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#7A736A] tabular-nums">
                    <span>Срок: {formatFullDate(item.deadline)}</span>
                    <span>·</span>
                    <span>{item.statusLabel}</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onJumpToProject(item.projectId)}
                  className="no-print inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#1F1D1A] text-[#FAF8F5] hover:bg-[#332F2A] transition-colors shrink-0 self-start sm:self-center cursor-pointer"
                >
                  <span>Перейти к проекту</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#B8956A]" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* All Projects Summary Table */}
      <section className="bg-white border border-[#E6DFD5] rounded-xl overflow-hidden print-break-avoid">
        <div className="p-6 border-b border-[#E6DFD5] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="font-serif-display text-2xl font-bold text-[#1F1D1A]">
              Сводка по проектам
            </h2>
            <p className="text-xs text-[#7A736A] mt-0.5">
              Сравнение доходов, расходов на ЗП, прочих затрат, маржи и просрочек по каждому объекту
            </p>
          </div>
        </div>

        {portfolioMetrics.projectRows.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#7A736A]">
            В выбранной категории пока нет проектов.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[820px]">
              <thead>
                <tr className="bg-[#FAF8F5] border-b border-[#E6DFD5] text-[11px] font-semibold uppercase tracking-wider text-[#7A736A]">
                  <th className="py-3 px-6">Проект</th>
                  <th className="py-3 px-3">Статус</th>
                  <th className="py-3 px-3 text-right">Получено / Бюджет</th>
                  <th className="py-3 px-3 text-right">ЗП (факт / план)</th>
                  <th className="py-3 px-3 text-right">Расходы (факт / план)</th>
                  <th className="py-3 px-3 text-right" title="Факт на сегодня: Получено − Выплачено. Кассовый разрыв только если получено меньше (выплачено + к оплате сейчас).">
                    Факт. баланс
                  </th>
                  <th className="py-3 px-3 text-right" title="План на весь проект: Общий бюджет − Сумма всех плановых расходов.">
                    План. прибыль
                  </th>
                  <th className="py-3 px-3 text-center">Просрочки</th>
                  <th className="no-print py-3 px-5 text-right">Действие</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6DFD5]/70 text-sm">
                {portfolioMetrics.projectRows.map(({ project, fin, overdueCount }) => {
                  const isPlannedNegative = fin.plannedProfit < 0;
                  return (
                    <tr
                      key={project.id}
                      className="hover:bg-[#FAF8F5]/70 transition-colors"
                    >
                      <td className="py-3.5 px-6">
                        <div className="font-semibold text-[#1F1D1A]">
                          {project.title}
                        </div>
                        <div className="text-[11px] text-[#7A736A] tabular-nums">
                          от {formatFullDate(project.projectDate)}
                        </div>
                      </td>
                      <td className="py-3.5 px-3">
                        {project.status === 'active' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-[#EEF3F0] text-[#4E735D]">
                            <Briefcase className="w-3 h-3" />
                            <span>В работе</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-[#F3EFE9] text-[#6B655D]">
                            <Archive className="w-3 h-3" />
                            <span>Архив</span>
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-3 text-right tabular-nums text-xs">
                        <span className="font-semibold text-[#4E735D]">
                          {formatNumber(fin.paidIncome)}
                        </span>
                        <span className="text-[#7A736A]">
                          {' '}
                          / {formatNumber(fin.totalIncome)} {project.currency}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 text-right tabular-nums text-xs">
                        <span className="font-semibold text-[#1F1D1A]">
                          {formatNumber(fin.salaryExpensesPaid)}
                        </span>
                        <span className="text-[#7A736A]">
                          {' '}
                          / {formatNumber(fin.salaryExpensesPlanned)} {project.currency}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 text-right tabular-nums text-xs">
                        <span className="font-semibold text-[#1F1D1A]">
                          {formatNumber(fin.projectExpensesPaid)}
                        </span>
                        <span className="text-[#7A736A]">
                          {' '}
                          / {formatNumber(fin.projectExpensesPlanned)} {project.currency}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 text-right tabular-nums text-xs">
                        <div className="inline-flex flex-col items-end gap-0.5">
                          <span
                            className={`font-bold ${
                              fin.actualBalance < 0 || fin.hasCashGap
                                ? 'text-[#C46D5E]'
                                : 'text-[#4E735D]'
                            }`}
                          >
                            {fin.actualBalance > 0 ? '+' : ''}
                            {formatNumber(fin.actualBalance)} {project.currency}
                          </span>
                          {fin.hasCashGap && (
                            <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-[#FAF0EE] text-[#C46D5E]">
                              Разрыв −{formatNumber(fin.cashGapAmount)}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-3 text-right tabular-nums text-xs">
                        <div className="inline-flex items-center gap-1.5">
                          {isPlannedNegative && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#FAF0EE] text-[#C46D5E]">
                              МИНУС
                            </span>
                          )}
                          <span
                            className={`font-bold ${
                              isPlannedNegative ? 'text-[#C46D5E]' : 'text-[#4E735D]'
                            }`}
                          >
                            {fin.plannedProfit > 0 ? '+' : ''}
                            {formatNumber(fin.plannedProfit)} {project.currency}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-3 text-center tabular-nums">
                        {overdueCount > 0 ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-bold bg-[#FAF0EE] text-[#C46D5E]">
                            {overdueCount}
                          </span>
                        ) : (
                          <span className="text-xs text-[#4E735D] font-medium">
                            0
                          </span>
                        )}
                      </td>
                      <td className="no-print py-3.5 px-5 text-right">
                        <button
                          type="button"
                          onClick={() => onJumpToProject(project.id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-[#E6DFD5] bg-white text-[#1F1D1A] hover:border-[#B8956A] transition-colors cursor-pointer"
                        >
                          <span>Открыть</span>
                          <ArrowRight className="w-3 h-3 text-[#B8956A]" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
