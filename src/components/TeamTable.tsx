import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, Info, Plus, Trash2 } from 'lucide-react';
import {
  PayoutType,
  ProjectStage,
  TeamExpense,
  ViewMode,
} from '../types/dashboard';
import { formatNumber } from '../data/defaultData';

interface TeamTableProps {
  team: TeamExpense[];
  stages: ProjectStage[];
  currency: string;
  areaM2: number;
  mode: ViewMode;
  totalTeamPlanned: number;
  totalTeamDueNow: number;
  paidTeamAmount: number;
  hasCashGap: boolean;
  onUpdateAreaM2: (area: number) => void;
  onAddTeamItem: () => void;
  onUpdateTeamItem: (id: string, patch: Partial<TeamExpense>) => void;
  onDeleteTeamItem: (id: string) => void;
}

export const TeamTable: React.FC<TeamTableProps> = ({
  team,
  stages,
  currency,
  areaM2,
  mode,
  totalTeamPlanned,
  totalTeamDueNow,
  paidTeamAmount,
  hasCashGap,
  onUpdateAreaM2,
  onAddTeamItem,
  onUpdateTeamItem,
  onDeleteTeamItem,
}) => {
  const isEditor = mode === 'editor';
  const [clientExpanded, setClientExpanded] = useState(false);

  useEffect(() => {
    if (!isEditor) {
      setClientExpanded(false);
    }
  }, [isEditor]);

  const showTable = isEditor || clientExpanded;
  const safeArea = areaM2 > 0 ? areaM2 : 1;
  const remainingPlannedTotal = Math.max(0, totalTeamPlanned - paidTeamAmount);

  return (
    <section className="bg-white border border-[#E6DFD5] rounded-xl overflow-hidden print-break-avoid">
      <div className="p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="font-serif-display text-2xl font-bold text-[#1F1D1A]">
            Команда проекта: план, текущие выплаты и факт
          </h2>
          <p className="text-xs text-[#7A736A] mt-0.5">
            Разделение на общий план по проекту, «к оплате сейчас» (0 для будущих работ) и фактически выплаченные суммы ({currency})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[#E6DFD5] bg-[#FAF8F5] text-xs">
            <span className="text-[#6B655D]">Площадь:</span>
            {isEditor ? (
              <input
                type="number"
                min={1}
                step="1"
                value={areaM2}
                onChange={(e) =>
                  onUpdateAreaM2(Math.max(1, Number(e.target.value) || 1))
                }
                aria-label="Площадь объекта в м²"
                className="w-16 text-right font-semibold text-[#1F1D1A] tabular-nums bg-white border border-[#E6DFD5] focus:border-[#B8956A] focus:outline-none rounded px-1.5 py-0.5"
              />
            ) : (
              <span className="font-semibold text-[#1F1D1A] tabular-nums">
                {formatNumber(areaM2)}
              </span>
            )}
            <span className="text-[#7A736A]">м²</span>
          </div>

          <div className="no-print flex items-center gap-2">
            {!isEditor ? (
              <button
                type="button"
                onClick={() => setClientExpanded((prev) => !prev)}
                aria-expanded={clientExpanded}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg border border-[#E6DFD5] bg-[#FAF8F5] text-[#1F1D1A] hover:border-[#B8956A] transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B8956A]"
              >
                <span>
                  {clientExpanded ? 'Скрыть детализацию' : 'Показать детализацию'}
                </span>
                {clientExpanded ? (
                  <ChevronUp className="w-4 h-4 text-[#B8956A]" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-[#B8956A]" />
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={onAddTeamItem}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#1F1D1A] text-[#FAF8F5] hover:bg-[#332F2A] transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B8956A]"
              >
                <Plus className="w-3.5 h-3.5 text-[#B8956A]" />
                <span>Добавить статью</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {showTable && (
        <div className="border-t border-[#E6DFD5] overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[1040px]">
            <thead>
              <tr className="bg-[#FAF8F5] border-b border-[#E6DFD5] text-[11px] font-semibold uppercase tracking-wider text-[#7A736A]">
                <th className="py-3 px-6">Команда / Статья</th>
                <th className="py-3 px-3">Тип выплаты</th>
                <th className="py-3 px-3">Этап оплаты</th>
                <th className="py-3 px-3 text-right">
                  <span
                    className="inline-flex items-center justify-end gap-1"
                    title="План на весь проект (например, работа визера через 1,5 месяца). Участвует в плановой прибыли, но не создаёт кассовый разрыв сегодня."
                  >
                    <span>План по проекту</span>
                    <Info className="w-3 h-3 text-[#B8956A]" />
                  </span>
                </th>
                <th className="py-3 px-3 text-right">Ставка / м²</th>
                <th className="py-3 px-3 text-right">
                  <span
                    className="inline-flex items-center justify-end gap-1"
                    title="Факт на сегодня: сумма, которую нужно выплатить по текущему этапу сейчас. Для будущих этапов оставляйте 0."
                  >
                    <span>К оплате сейчас</span>
                    <Info className="w-3 h-3 text-[#B8956A]" />
                  </span>
                </th>
                <th className="py-3 px-3 text-right">
                  <span
                    className="inline-flex items-center justify-end gap-1"
                    title="Факт на сегодня: уже фактически перечислено исполнителю."
                  >
                    <span>Выплачено</span>
                    <Info className="w-3 h-3 text-[#4E735D]" />
                  </span>
                </th>
                <th className="py-3 px-3 text-right">
                  <span
                    title="Оставшийся плановый бюджет статьи (План − Выплачено) на весь срок проекта."
                  >
                    Остаток по плану
                  </span>
                </th>
                <th className="py-3 px-5 text-right">Доля (%)</th>
                {isEditor && <th className="no-print py-3 px-4 w-12" />}
              </tr>
            </thead>

            <tbody className="divide-y divide-[#E6DFD5]/70 text-sm">
              {team.length === 0 ? (
                <tr>
                  <td
                    colSpan={isEditor ? 10 : 9}
                    className="py-8 text-center text-sm text-[#7A736A]"
                  >
                    Статьи расходов не добавлены.
                  </td>
                </tr>
              ) : (
                team.map((item) => {
                  const remainingPlanned = Math.max(
                    0,
                    item.plannedAmount - item.paidAmount
                  );
                  const sharePct =
                    totalTeamPlanned > 0
                      ? (item.plannedAmount / totalTeamPlanned) * 100
                      : 0;
                  const perM2 = (item.plannedAmount * 1000) / safeArea;
                  const payoutType: PayoutType =
                    item.payoutType === 'salary' ? 'salary' : 'project';
                  const linkedStageName =
                    stages.find((s) => s.id === item.stageId)?.name || 'Общий';

                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-[#FAF8F5]/70 transition-colors"
                    >
                      <td className="py-3 px-6 font-medium text-[#1F1D1A]">
                        {isEditor ? (
                          <input
                            type="text"
                            value={item.role}
                            onChange={(e) =>
                              onUpdateTeamItem(item.id, {
                                role: e.target.value,
                              })
                            }
                            aria-label="Название роли или статьи"
                            className="w-full max-w-[175px] text-sm font-medium text-[#1F1D1A] bg-[#FAF8F5] border border-[#E6DFD5] focus:border-[#B8956A] focus:outline-none rounded-md px-2.5 py-1.5"
                          />
                        ) : (
                          item.role
                        )}
                      </td>

                      <td className="py-3 px-3 text-xs">
                        {isEditor ? (
                          <select
                            value={payoutType}
                            onChange={(e) =>
                              onUpdateTeamItem(item.id, {
                                payoutType: e.target.value as PayoutType,
                              })
                            }
                            aria-label={`Тип выплаты: ${item.role}`}
                            className="text-xs font-medium text-[#4A453E] bg-[#FAF8F5] border border-[#E6DFD5] focus:border-[#B8956A] focus:outline-none rounded-md px-2 py-1.5 cursor-pointer"
                          >
                            <option value="project">По объекту</option>
                            <option value="salary">Оклад (ЗП)</option>
                          </select>
                        ) : (
                          <span className="text-[#6B655D]">
                            {payoutType === 'salary'
                              ? 'Оклад (ЗП)'
                              : 'По объекту'}
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-3 text-xs">
                        {isEditor ? (
                          <select
                            value={item.stageId || ''}
                            onChange={(e) =>
                              onUpdateTeamItem(item.id, {
                                stageId: e.target.value || undefined,
                              })
                            }
                            aria-label={`Этап оплаты: ${item.role}`}
                            className="max-w-[165px] text-xs text-[#4A453E] bg-[#FAF8F5] border border-[#E6DFD5] focus:border-[#B8956A] focus:outline-none rounded-md px-2 py-1.5 cursor-pointer"
                          >
                            <option value="">Без привязки</option>
                            {stages.map((st) => (
                              <option key={st.id} value={st.id}>
                                {st.name}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="text-[#6B655D] truncate block max-w-[155px]">
                            {linkedStageName}
                          </span>
                        )}
                      </td>

                      {/* plannedAmount */}
                      <td className="py-3 px-3 text-right tabular-nums text-[#1F1D1A]">
                        {isEditor ? (
                          <input
                            type="number"
                            min={0}
                            step="0.5"
                            value={item.plannedAmount}
                            onChange={(e) =>
                              onUpdateTeamItem(item.id, {
                                plannedAmount: Math.max(
                                  0,
                                  Number(e.target.value) || 0
                                ),
                              })
                            }
                            aria-label={`План по проекту: ${item.role}`}
                            className="w-20 text-right text-sm font-medium text-[#1F1D1A] tabular-nums bg-[#FAF8F5] border border-[#E6DFD5] focus:border-[#B8956A] focus:outline-none rounded-md px-2 py-1.5"
                          />
                        ) : (
                          <span>
                            {formatNumber(item.plannedAmount)}{' '}
                            <span className="text-xs text-[#7A736A]">
                              {currency}
                            </span>
                          </span>
                        )}
                      </td>

                      {/* rate / m2 */}
                      <td className="py-3 px-3 text-right tabular-nums text-xs text-[#6B655D]">
                        {Math.round(perM2).toLocaleString('ru-RU')} ₽/м²
                      </td>

                      {/* dueNowAmount */}
                      <td className="py-3 px-3 text-right tabular-nums">
                        {isEditor ? (
                          <input
                            type="number"
                            min={0}
                            step="0.5"
                            value={item.dueNowAmount}
                            onChange={(e) =>
                              onUpdateTeamItem(item.id, {
                                dueNowAmount: Math.max(
                                  0,
                                  Number(e.target.value) || 0
                                ),
                              })
                            }
                            aria-label={`К оплате сейчас: ${item.role}`}
                            className={`w-20 text-right text-sm font-semibold tabular-nums bg-[#FAF8F5] border focus:border-[#B8956A] focus:outline-none rounded-md px-2 py-1.5 ${
                              item.dueNowAmount > 0
                                ? hasCashGap
                                  ? 'border-[#C46D5E]/50 text-[#C46D5E]'
                                  : 'border-[#B8956A]/60 text-[#8C6D46]'
                                : 'border-[#E6DFD5] text-[#7A736A]'
                            }`}
                          />
                        ) : (
                          <span
                            className={`font-semibold ${
                              item.dueNowAmount > 0
                                ? hasCashGap
                                  ? 'text-[#C46D5E]'
                                  : 'text-[#8C6D46]'
                                : 'text-[#7A736A]'
                            }`}
                          >
                            {formatNumber(item.dueNowAmount)}{' '}
                            <span className="text-xs font-normal text-[#7A736A]">
                              {currency}
                            </span>
                          </span>
                        )}
                      </td>

                      {/* paidAmount */}
                      <td className="py-3 px-3 text-right tabular-nums text-[#4E735D] font-medium">
                        {isEditor ? (
                          <input
                            type="number"
                            min={0}
                            step="0.5"
                            value={item.paidAmount}
                            onChange={(e) =>
                              onUpdateTeamItem(item.id, {
                                paidAmount: Math.max(
                                  0,
                                  Number(e.target.value) || 0
                                ),
                              })
                            }
                            aria-label={`Выплачено: ${item.role}`}
                            className="w-20 text-right text-sm font-medium text-[#4E735D] tabular-nums bg-[#FAF8F5] border border-[#E6DFD5] focus:border-[#B8956A] focus:outline-none rounded-md px-2 py-1.5"
                          />
                        ) : (
                          <span>
                            {formatNumber(item.paidAmount)}{' '}
                            <span className="text-xs text-[#7A736A]">
                              {currency}
                            </span>
                          </span>
                        )}
                      </td>

                      {/* Remaining planned (neutral — future work is NOT an immediate debt!) */}
                      <td
                        className={`py-3 px-3 text-right tabular-nums font-medium ${
                          remainingPlanned === 0
                            ? 'text-[#4E735D]'
                            : 'text-[#6B655D]'
                        }`}
                      >
                        {formatNumber(remainingPlanned)}{' '}
                        <span className="text-xs font-normal text-[#7A736A]">
                          {currency}
                        </span>
                      </td>

                      <td className="py-3 px-5 text-right tabular-nums text-[#6B655D]">
                        {sharePct.toFixed(1)}%
                      </td>

                      {isEditor && (
                        <td className="no-print py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => onDeleteTeamItem(item.id)}
                            aria-label={`Удалить статью ${item.role}`}
                            className="p-1.5 text-[#7A736A] hover:text-[#C46D5E] hover:bg-[#FAF0EE] rounded-md transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>

            {team.length > 0 && (
              <tfoot>
                <tr className="bg-[#FAF8F5] border-t border-[#E6DFD5] text-sm font-bold text-[#1F1D1A]">
                  <td className="py-3.5 px-6" colSpan={3}>
                    Итого по команде
                  </td>
                  <td className="py-3.5 px-3 text-right tabular-nums">
                    {formatNumber(totalTeamPlanned)}{' '}
                    <span className="text-xs font-normal text-[#7A736A]">
                      {currency}
                    </span>
                  </td>
                  <td className="py-3.5 px-3 text-right tabular-nums text-xs font-semibold text-[#6B655D]">
                    {Math.round(
                      (totalTeamPlanned * 1000) / safeArea
                    ).toLocaleString('ru-RU')}{' '}
                    ₽/м²
                  </td>
                  <td
                    className={`py-3.5 px-3 text-right tabular-nums ${
                      totalTeamDueNow > 0
                        ? hasCashGap
                          ? 'text-[#C46D5E]'
                          : 'text-[#8C6D46]'
                        : 'text-[#6B655D]'
                    }`}
                  >
                    {formatNumber(totalTeamDueNow)}{' '}
                    <span className="text-xs font-normal text-[#7A736A]">
                      {currency}
                    </span>
                  </td>
                  <td className="py-3.5 px-3 text-right tabular-nums text-[#4E735D]">
                    {formatNumber(paidTeamAmount)}{' '}
                    <span className="text-xs font-normal text-[#7A736A]">
                      {currency}
                    </span>
                  </td>
                  <td className="py-3.5 px-3 text-right tabular-nums text-[#6B655D]">
                    {formatNumber(remainingPlannedTotal)}{' '}
                    <span className="text-xs font-normal text-[#7A736A]">
                      {currency}
                    </span>
                  </td>
                  <td className="py-3.5 px-5 text-right tabular-nums">
                    {totalTeamPlanned > 0 ? '100%' : '0%'}
                  </td>
                  {isEditor && <td className="no-print" />}
                </tr>
              </tfoot>
            )}
          </table>

          <div className="px-6 py-3 bg-[#FAF8F5]/70 border-t border-[#E6DFD5]/70 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#7A736A]">
            <span>
              <strong className="text-[#1F1D1A] font-medium">План по проекту</strong> — бюджет на весь срок (участвует в плановой прибыли).
            </span>
            <span>
              <strong className="text-[#1F1D1A] font-medium">К оплате сейчас + Выплачено</strong> — обязательства на сегодня (проверка кассового разрыва).
            </span>
          </div>
        </div>
      )}
    </section>
  );
};
