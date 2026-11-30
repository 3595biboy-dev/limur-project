import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import { ProjectStage, TeamExpense } from '../types/dashboard';
import {
  ProjectFinancialSummary,
  formatNumber,
  getStageExpensesBreakdown,
} from '../data/defaultData';

interface FinancialChartsProps {
  currency: string;
  summary: ProjectFinancialSummary;
  stages: ProjectStage[];
  team: TeamExpense[];
}

const DONUT_PALETTE = [
  '#1F1D1A', // Deep Graphite
  '#B8956A', // Brushed Brass
  '#4E735D', // Muted Sage
  '#C46D5E', // Soft Terracotta
  '#8C847A', // Warm Taupe
  '#D4B48C', // Champagne Gold
  '#6E8C7A', // Light Sage
];

export const FinancialCharts: React.FC<FinancialChartsProps> = ({
  currency,
  summary,
  stages,
  team,
}) => {
  const [hoveredOverallIdx, setHoveredOverallIdx] = useState<number | null>(null);
  const [hoveredStageIdx, setHoveredStageIdx] = useState<number | null>(null);
  const [hoveredRoleIdx, setHoveredRoleIdx] = useState<number | null>(null);

  const totalTeamPlanned = team.reduce((sum, m) => sum + m.plannedAmount, 0);
  const isPlannedLoss = summary.plannedProfit < 0;
  const plannedMarginPct =
    summary.totalIncome > 0
      ? ((summary.plannedProfit / summary.totalIncome) * 100).toFixed(1)
      : '0.0';

  // 1. Single Overall Project Chart Data
  const overallMetrics = useMemo(() => {
    const maxVal = Math.max(
      1,
      summary.totalIncome,
      summary.projectExpensesPlanned,
      summary.salaryExpensesPlanned,
      Math.abs(summary.plannedProfit),
      Math.abs(summary.actualBalance)
    );

    return {
      maxVal,
      rows: [
        {
          id: 'income',
          label: 'Доход проекта',
          scopeTag: 'План на весь проект',
          total: summary.totalIncome,
          paid: summary.paidIncome,
          displayValue: formatNumber(summary.totalIncome),
          subLabel: `Факт на сегодня: получено ${formatNumber(summary.paidIncome)} ${currency}`,
          tooltip: `Договор (весь проект): ${formatNumber(summary.totalIncome)} ${currency} · Получено от заказчика на сегодня: ${formatNumber(summary.paidIncome)} ${currency}`,
          color: '#4E735D',
          trackColor: '#EEF3F0',
        },
        {
          id: 'project-exp',
          label: 'Расходы (этапы и подряд)',
          scopeTag: 'План на весь проект',
          total: summary.projectExpensesPlanned,
          paid: summary.projectExpensesPaid,
          displayValue: formatNumber(summary.projectExpensesPlanned),
          subLabel: `Выплачено: ${formatNumber(summary.projectExpensesPaid)} · Сейчас: ${formatNumber(summary.projectExpensesDueNow)} ${currency}`,
          tooltip: `План на весь проект: ${formatNumber(summary.projectExpensesPlanned)} ${currency} · Выплачено (факт): ${formatNumber(summary.projectExpensesPaid)} ${currency} · К оплате сейчас: ${formatNumber(summary.projectExpensesDueNow)} ${currency}`,
          color: '#B8956A',
          trackColor: '#F3EFE9',
        },
        {
          id: 'salary-exp',
          label: 'Выплаты на ЗП (Оклад)',
          scopeTag: 'План на весь проект',
          total: summary.salaryExpensesPlanned,
          paid: summary.salaryExpensesPaid,
          displayValue: formatNumber(summary.salaryExpensesPlanned),
          subLabel: `Выплачено: ${formatNumber(summary.salaryExpensesPaid)} · Сейчас: ${formatNumber(summary.salaryExpensesDueNow)} ${currency}`,
          tooltip: `План ЗП на весь проект: ${formatNumber(summary.salaryExpensesPlanned)} ${currency} · Выплачено (факт): ${formatNumber(summary.salaryExpensesPaid)} ${currency} · К оплате сейчас: ${formatNumber(summary.salaryExpensesDueNow)} ${currency}`,
          color: '#1F1D1A',
          trackColor: '#ECE9E4',
        },
        {
          id: 'planned-profit',
          label: 'Плановая прибыль проекта',
          scopeTag: 'План на весь проект',
          total: Math.abs(summary.plannedProfit),
          paid: Math.abs(summary.plannedProfit),
          displayValue: `${summary.plannedProfit > 0 ? '+' : ''}${formatNumber(summary.plannedProfit)}`,
          subLabel:
            summary.plannedProfit >= 0
              ? `План: договор − все плановые расходы (${plannedMarginPct}%)`
              : 'План расходов превышает бюджет договора',
          tooltip: `План на весь проект: Бюджет (${formatNumber(summary.totalIncome)}) − Сумма всех плановых расходов (${formatNumber(summary.totalPlannedExpenses)}) = ${summary.plannedProfit > 0 ? '+' : ''}${formatNumber(summary.plannedProfit)} ${currency}`,
          color: isPlannedLoss ? '#C46D5E' : '#4E735D',
          trackColor: isPlannedLoss ? '#FAF0EE' : '#EEF3F0',
        },
        {
          id: 'actual-balance',
          label: 'Фактический баланс объекта',
          scopeTag: 'Факт на сегодня',
          total: Math.abs(summary.actualBalance),
          paid: Math.abs(summary.actualBalance),
          displayValue: `${summary.actualBalance > 0 ? '+' : ''}${formatNumber(summary.actualBalance)}`,
          subLabel: summary.hasCashGap
            ? `Кассовый разрыв: не хватает ${formatNumber(summary.cashGapAmount)} ${currency}`
            : `После текущих выплат (${formatNumber(summary.totalDueNowExpenses)}): ${summary.freeCashAfterDueNow >= 0 ? '+' : ''}${formatNumber(summary.freeCashAfterDueNow)} ${currency}`,
          tooltip: `Факт на сегодня: Получено от клиента (${formatNumber(summary.paidIncome)}) − Фактически выплачено (${formatNumber(summary.totalPaidExpenses)}) = ${summary.actualBalance > 0 ? '+' : ''}${formatNumber(summary.actualBalance)} ${currency}. Будущие плановые затраты здесь не считаются разрывом.`,
          color:
            summary.actualBalance < 0 || summary.hasCashGap
              ? '#C46D5E'
              : '#4E735D',
          trackColor:
            summary.actualBalance < 0 || summary.hasCashGap
              ? '#FAF0EE'
              : '#EEF3F0',
        },
      ],
    };
  }, [summary, currency, isPlannedLoss, plannedMarginPct]);

  // 2. Per-Stage Income vs Expense Chart Data
  const stageBars = useMemo(() => {
    const items = stages.map((st) => {
      const exp = getStageExpensesBreakdown(st, team);
      const surplus = st.amount - exp.totalExpenses;
      return {
        id: st.id,
        name: st.name,
        income: st.amount,
        paidIncome: st.paid ? st.amount : 0,
        expenses: exp.totalExpenses,
        dueNowExpenses: exp.dueNowExpenses,
        paidExpenses: exp.paidExpenses,
        surplus,
        paid: st.paid,
      };
    });

    const maxStageVal = Math.max(
      1,
      ...items.map((i) => Math.max(i.income, i.expenses))
    );

    return { items, maxStageVal };
  }, [stages, team]);

  // 3. Team Donut Data (based on plannedAmount)
  const donutSegments = useMemo(() => {
    const radius = 56;
    const circumference = 2 * Math.PI * radius;
    let cumulativeFraction = 0;

    return team.map((item, idx) => {
      const share =
        totalTeamPlanned > 0 ? item.plannedAmount / totalTeamPlanned : 0;
      const pct = share * 100;
      const dashLength = share * circumference;
      const dashOffset = -cumulativeFraction * circumference;
      cumulativeFraction += share;

      return {
        ...item,
        sharePct: pct,
        color: DONUT_PALETTE[idx % DONUT_PALETTE.length],
        dashArray: `${dashLength} ${circumference}`,
        dashOffset,
        radius,
      };
    });
  }, [team, totalTeamPlanned]);

  const activeDonutItem =
    hoveredRoleIdx !== null ? donutSegments[hoveredRoleIdx] : null;

  return (
    <section className="space-y-5">
      <div>
        <h2 className="font-serif-display text-2xl font-bold text-[#1F1D1A]">
          Финансовая аналитика
        </h2>
        <p className="text-xs text-[#7A736A] mt-0.5">
          Раздельный контроль: «Факт на сегодня» (баланс и кассовый разрыв) и «План на весь проект» (плановая прибыль)
        </p>
      </div>

      {/* Top Row: Single Overall Project Chart + Per-Stage Income vs Expense Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* 1. Single Overall Project Chart */}
        <div className="bg-white border border-[#E6DFD5] rounded-xl p-6 flex flex-col justify-between gap-5 print-break-avoid">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-[#1F1D1A]">
                Общая экономика проекта
              </h3>
              <p className="text-xs text-[#7A736A] mt-0.5">
                Доход, расходы, ЗП, плановая прибыль и фактический баланс
              </p>
            </div>

            {summary.hasCashGap ? (
              <span
                title={`Получено от заказчика (${formatNumber(summary.paidIncome)}) меньше суммы выплаченного (${formatNumber(summary.totalPaidExpenses)}) и обязательств «к оплате сейчас» (${formatNumber(summary.totalDueNowExpenses)}).`}
                className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-md bg-[#FAF0EE] text-[#C46D5E] border border-[#C46D5E]/40 tabular-nums shrink-0"
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>
                  Кассовый разрыв: −{formatNumber(summary.cashGapAmount)}{' '}
                  {currency}
                </span>
              </span>
            ) : (
              <span
                title="Поступивших от заказчика средств хватает на все фактические выплаты и текущие обязательства («к оплате сейчас»). Будущие плановые затраты не считаются кассовым разрывом."
                className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-md bg-[#EEF3F0] text-[#4E735D] shrink-0"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Без кассового разрыва</span>
              </span>
            )}
          </div>

          {/* Fact Today vs Full Project Plan Comparison Box */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div
              className={`rounded-lg border p-3.5 space-y-1 ${
                summary.hasCashGap
                  ? 'bg-[#FAF0EE]/50 border-[#C46D5E]/40'
                  : 'bg-[#FAF8F5] border-[#E6DFD5]'
              }`}
              title="Факт на сегодня: Получено от заказчика − Фактически выплачено. Кассовый разрыв возникает только при нехватке поступлений на (Выплачено + К оплате сейчас)."
            >
              <div className="flex items-center justify-between gap-1 text-[10px] font-semibold uppercase tracking-wider text-[#7A736A]">
                <span>Факт на сегодня</span>
                <Info className="w-3 h-3 text-[#B8956A]" />
              </div>
              <div className="text-xs text-[#6B655D]">
                Фактический баланс объекта
              </div>
              <div
                className={`text-lg font-bold tabular-nums ${
                  summary.actualBalance < 0 || summary.hasCashGap
                    ? 'text-[#C46D5E]'
                    : 'text-[#4E735D]'
                }`}
              >
                {summary.actualBalance > 0 ? '+' : ''}
                {formatNumber(summary.actualBalance)} {currency}
              </div>
              <div className="text-[11px] text-[#7A736A] tabular-nums">
                К оплате сейчас: {formatNumber(summary.totalDueNowExpenses)}{' '}
                {currency}
              </div>
            </div>

            <div
              className={`rounded-lg border p-3.5 space-y-1 ${
                isPlannedLoss
                  ? 'bg-[#FAF0EE]/50 border-[#C46D5E]/40'
                  : 'bg-[#FAF8F5] border-[#E6DFD5]'
              }`}
              title="План на весь проект: Общий бюджет по договору − Сумма всех плановых расходов (включая будущие этапы и оклады)."
            >
              <div className="flex items-center justify-between gap-1 text-[10px] font-semibold uppercase tracking-wider text-[#7A736A]">
                <span>План на весь проект</span>
                <Info className="w-3 h-3 text-[#B8956A]" />
              </div>
              <div className="text-xs text-[#6B655D]">
                Плановая прибыль проекта
              </div>
              <div className="flex items-center gap-2">
                <span
                  className={`text-lg font-bold tabular-nums ${
                    isPlannedLoss ? 'text-[#C46D5E]' : 'text-[#4E735D]'
                  }`}
                >
                  {summary.plannedProfit > 0 ? '+' : ''}
                  {formatNumber(summary.plannedProfit)} {currency}
                </span>
                {isPlannedLoss && (
                  <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-[#FAF0EE] text-[#C46D5E]">
                    МИНУС
                  </span>
                )}
              </div>
              <div className="text-[11px] text-[#7A736A] tabular-nums">
                План расходов: {formatNumber(summary.totalPlannedExpenses)}{' '}
                {currency} · {plannedMarginPct}%
              </div>
            </div>
          </div>

          <div className="space-y-3.5">
            {overallMetrics.rows.map((row, idx) => {
              const totalPct = Math.min(
                100,
                (row.total / overallMetrics.maxVal) * 100
              );
              const paidPct = Math.min(
                100,
                (row.paid / overallMetrics.maxVal) * 100
              );
              const isSolidRow =
                row.id === 'planned-profit' || row.id === 'actual-balance';

              return (
                <div
                  key={row.id}
                  onMouseEnter={() => setHoveredOverallIdx(idx)}
                  onMouseLeave={() => setHoveredOverallIdx(null)}
                  className="relative space-y-1"
                >
                  {hoveredOverallIdx === idx && (
                    <div className="absolute -top-10 right-0 z-20 max-w-full bg-[#1F1D1A] text-[#FAF8F5] text-[11px] px-3 py-1.5 rounded-lg shadow-md pointer-events-none tabular-nums">
                      {row.tooltip}
                    </div>
                  )}

                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="font-medium text-[#1F1D1A] truncate">
                        {row.label}
                      </span>
                      <span className="text-[10px] text-[#7A736A] bg-[#FAF8F5] border border-[#E6DFD5] px-1.5 py-0.2 rounded shrink-0 hidden sm:inline">
                        {row.scopeTag}
                      </span>
                    </div>
                    <span
                      className="font-bold tabular-nums shrink-0"
                      style={{ color: row.color }}
                    >
                      {row.displayValue} {currency}
                    </span>
                  </div>

                  {/* Custom CSS Dual-Layer Bar */}
                  <div
                    className="relative h-3 w-full rounded-md overflow-hidden cursor-default"
                    style={{ backgroundColor: row.trackColor }}
                  >
                    <div
                      className="absolute inset-y-0 left-0 rounded-md opacity-30 transition-all duration-300"
                      style={{
                        width: `${totalPct}%`,
                        backgroundColor: row.color,
                      }}
                    />
                    <div
                      className="absolute inset-y-0 left-0 rounded-md transition-all duration-300"
                      style={{
                        width: `${isSolidRow ? totalPct : paidPct}%`,
                        backgroundColor: row.color,
                      }}
                    />
                  </div>

                  <div className="text-[11px] text-[#7A736A] tabular-nums">
                    {row.subLabel}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* 2. Per-Stage Income vs Expense Chart */}
        <div className="bg-white border border-[#E6DFD5] rounded-xl p-6 flex flex-col justify-between gap-5 print-break-avoid">
          <div>
            <h3 className="text-base font-semibold text-[#1F1D1A]">
              Доходы и расходы по этапам
            </h3>
            <p className="text-xs text-[#7A736A] mt-0.5">
              План на весь проект по каждому этапу: поступление, плановые расходы и сальдо
            </p>
          </div>

          {stageBars.items.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#7A736A]">
              Добавьте этапы для отображения разбивки доходов и расходов.
            </div>
          ) : (
            <div className="space-y-4">
              {stageBars.items.map((item, idx) => {
                const incomeW = Math.min(
                  100,
                  (item.income / stageBars.maxStageVal) * 100
                );
                const expenseW = Math.min(
                  100,
                  (item.expenses / stageBars.maxStageVal) * 100
                );
                const isSurplus = item.surplus >= 0;

                return (
                  <div
                    key={item.id}
                    onMouseEnter={() => setHoveredStageIdx(idx)}
                    onMouseLeave={() => setHoveredStageIdx(null)}
                    className="relative space-y-1.5"
                  >
                    {hoveredStageIdx === idx && (
                      <div className="absolute -top-9 right-0 z-20 bg-[#1F1D1A] text-[#FAF8F5] text-[11px] px-3 py-1.5 rounded-lg shadow-md whitespace-nowrap pointer-events-none tabular-nums">
                        План: +{formatNumber(item.income)} / −
                        {formatNumber(item.expenses)} {currency} · Факт выпл.:{' '}
                        {formatNumber(item.paidExpenses)} · Сейчас:{' '}
                        {formatNumber(item.dueNowExpenses)} {currency}
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-[#1F1D1A] truncate">
                        {item.name}
                      </span>
                      <div className="flex items-center gap-2 tabular-nums shrink-0 text-[11px]">
                        <span className="text-[#4E735D] font-semibold">
                          +{formatNumber(item.income)}
                        </span>
                        <span className="text-[#D4CBC0]">/</span>
                        <span className="text-[#8C6D46] font-semibold">
                          −{formatNumber(item.expenses)}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded font-bold ${
                            item.surplus > 0
                              ? 'bg-[#EEF3F0] text-[#4E735D]'
                              : item.surplus < 0
                                ? 'bg-[#FAF0EE] text-[#C46D5E]'
                                : 'bg-[#F3EFE9] text-[#6B655D]'
                          }`}
                        >
                          {isSurplus && item.surplus > 0 ? '+' : ''}
                          {formatNumber(item.surplus)} {currency}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-1 cursor-default">
                      <div className="h-2 w-full bg-[#F3EFE9] rounded-sm overflow-hidden">
                        <div
                          className="h-full bg-[#4E735D] rounded-sm transition-all duration-300"
                          style={{ width: `${incomeW}%` }}
                        />
                      </div>
                      <div className="h-2 w-full bg-[#F3EFE9] rounded-sm overflow-hidden">
                        <div
                          className="h-full rounded-sm transition-all duration-300"
                          style={{
                            width: `${expenseW}%`,
                            backgroundColor:
                              item.surplus < 0 ? '#C46D5E' : '#B8956A',
                          }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="pt-3 border-t border-[#E6DFD5] flex flex-wrap items-center gap-5 text-[11px] text-[#6B655D]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#4E735D]" />
              <span>Доход этапа (план)</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#B8956A]" />
              <span>Расходы этапа (план)</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#C46D5E]" />
              <span>Дефицит этапа</span>
            </span>
          </div>
        </div>
      </div>

      {/* Bottom Row: Team Cost Distribution SVG Donut */}
      <div className="bg-white border border-[#E6DFD5] rounded-xl p-6 print-break-avoid">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
          <div>
            <h3 className="text-base font-semibold text-[#1F1D1A]">
              Структура плановых затрат команды
            </h3>
            <p className="text-xs text-[#7A736A] mt-0.5">
              Доля каждой роли и статьи в общем плане на весь проект ({currency})
            </p>
          </div>
        </div>

        <div className="relative flex flex-col md:flex-row items-center gap-8">
          {activeDonutItem && (
            <div className="absolute -top-9 left-0 z-20 bg-[#1F1D1A] text-[#FAF8F5] text-[11px] px-3 py-1.5 rounded-lg shadow-md whitespace-nowrap pointer-events-none tabular-nums">
              <span className="font-semibold">{activeDonutItem.role}:</span>{' '}
              План {formatNumber(activeDonutItem.plannedAmount)} {currency} (
              {activeDonutItem.sharePct.toFixed(1)}%) · Сейчас:{' '}
              {formatNumber(activeDonutItem.dueNowAmount)} · Выплачено:{' '}
              {formatNumber(activeDonutItem.paidAmount)} {currency}
            </div>
          )}

          <div className="relative w-[164px] h-[164px] shrink-0">
            <svg
              viewBox="0 0 150 150"
              className="w-full h-full -rotate-90"
              role="img"
              aria-label="Диаграмма распределения плановых затрат"
            >
              <circle
                cx="75"
                cy="75"
                r="56"
                fill="none"
                stroke="#F3EFE9"
                strokeWidth="22"
              />
              {donutSegments.map((seg, idx) => (
                <circle
                  key={seg.id}
                  cx="75"
                  cy="75"
                  r={seg.radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={hoveredRoleIdx === idx ? '25' : '22'}
                  strokeDasharray={seg.dashArray}
                  strokeDashoffset={seg.dashOffset}
                  className="transition-all duration-200 cursor-pointer"
                  onMouseEnter={() => setHoveredRoleIdx(idx)}
                  onMouseLeave={() => setHoveredRoleIdx(null)}
                />
              ))}
            </svg>

            <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-4">
              {activeDonutItem ? (
                <>
                  <span className="text-[11px] font-medium text-[#7A736A] truncate max-w-[90px]">
                    {activeDonutItem.role}
                  </span>
                  <span className="text-base font-bold text-[#1F1D1A] tabular-nums">
                    {formatNumber(activeDonutItem.plannedAmount)} {currency}
                  </span>
                  <span className="text-[10px] font-semibold text-[#B8956A] tabular-nums">
                    {activeDonutItem.sharePct.toFixed(1)}%
                  </span>
                </>
              ) : (
                <>
                  <span className="text-[11px] text-[#7A736A]">План всего</span>
                  <span className="text-base font-bold text-[#1F1D1A] tabular-nums">
                    {formatNumber(totalTeamPlanned)}
                  </span>
                  <span className="text-[10px] text-[#7A736A]">{currency}</span>
                </>
              )}
            </div>
          </div>

          <div className="w-full grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 min-w-0">
            {donutSegments.map((seg, idx) => (
              <div
                key={seg.id}
                onMouseEnter={() => setHoveredRoleIdx(idx)}
                onMouseLeave={() => setHoveredRoleIdx(null)}
                className={`flex items-center justify-between gap-2 text-xs px-3 py-2 rounded-lg border border-[#E6DFD5]/70 transition-colors cursor-default ${
                  hoveredRoleIdx === idx ? 'bg-[#FAF8F5] border-[#B8956A]' : 'bg-white'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-xs shrink-0"
                    style={{ backgroundColor: seg.color }}
                  />
                  <span className="text-[#1F1D1A] truncate font-medium">
                    {seg.role}
                  </span>
                </div>
                <span className="font-semibold text-[#4A453E] tabular-nums shrink-0">
                  {formatNumber(seg.plannedAmount)} {currency} · {seg.sharePct.toFixed(1)}%
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
