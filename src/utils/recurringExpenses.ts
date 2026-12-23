import { Expense, RecurringRule } from '../types';

/**
 * Calculates the next date based on the interval and current target date.
 */
export function calculateNextRecurrenceDate(startDate: string, interval: RecurringRule['interval']): string {
  const d = new Date(startDate);
  if (isNaN(d.getTime())) return startDate;

  switch (interval) {
    case 'daily':
      d.setDate(d.getDate() + 1);
      break;
    case 'weekly':
      d.setDate(d.getDate() + 7);
      break;
    case 'biweekly':
      d.setDate(d.getDate() + 14);
      break;
    case 'monthly':
      d.setMonth(d.getMonth() + 1);
      break;
    case 'yearly':
      d.setFullYear(d.getFullYear() + 1);
      break;
    default:
      break;
  }

  return d.toISOString().split('T')[0];
}

export interface RecurrenceCheckResult {
  newExpenses: Expense[];
  updatedParentExpenses: Expense[];
  updatedExpenses: Expense[];
  generatedCount: number;
  summaryMessage?: string;
}

/**
 * Checks all recurring expenses against today's date, and auto-generates instances that are due.
 */
export function checkAndGenerateRecurringExpenses(
  expenses: Expense[],
  todayIsoDate: string = new Date().toISOString().split('T')[0]
): RecurrenceCheckResult {
  const newExpenses: Expense[] = [];
  const updatedParentExpenses: Expense[] = [];

  const recurringParents = expenses.filter(
    (e) => e.recurrence && e.recurrence.interval !== 'none' && !e.recurringParentId
  );

  for (const parent of recurringParents) {
    const rule = parent.recurrence!;
    const nextDate = rule.nextDate || rule.startDate;

    // If nextDate is on or before today
    if (nextDate <= todayIsoDate) {
      // Check if we reached the endDate
      if (rule.endDate && nextDate > rule.endDate) {
        continue;
      }

      // Check if we already generated an instance for this parent on this nextDate
      const alreadyGenerated = expenses.some(
        (e) => e.recurringParentId === parent.id && e.date === nextDate
      );

      if (!alreadyGenerated) {
        const nextPeriod = calculateNextRecurrenceDate(nextDate, rule.interval);

        // Format friendly date label e.g. "Sept 2026" or "Week of Sep 10"
        const nextDateObj = new Date(nextDate);
        const formattedDateLabel = nextDateObj.toLocaleDateString(undefined, {
          month: 'short',
          year: 'numeric',
          day: rule.interval === 'weekly' || rule.interval === 'biweekly' ? 'numeric' : undefined,
        });

        const newInstance: Expense = {
          ...parent,
          id: `exp_rec_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
          recurringParentId: parent.id,
          recurrence: undefined, // Child instances do not spawn their own recurrences
          date: nextDate,
          title: `${parent.title} (${formattedDateLabel})`,
          notes: parent.notes
            ? `${parent.notes}\n[Automated recurring bill for ${formattedDateLabel}]`
            : `Automated recurring bill for ${formattedDateLabel}`,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };

        newExpenses.push(newInstance);

        // Update the parent's next recurrence date
        const updatedParent: Expense = {
          ...parent,
          recurrence: {
            ...rule,
            nextDate: nextPeriod,
            lastGeneratedDate: nextDate,
          },
          updatedAt: new Date().toISOString(),
        };

        updatedParentExpenses.push(updatedParent);
      }
    }
  }

  let summaryMessage: string | undefined;
  if (newExpenses.length > 0) {
    summaryMessage =
      newExpenses.length === 1
        ? `Generated 1 scheduled recurring expense: "${newExpenses[0].title}"`
        : `Generated ${newExpenses.length} scheduled recurring expenses.`;
  }

  const updatedExpenses = [
    ...newExpenses,
    ...expenses.map((e) => updatedParentExpenses.find((p) => p.id === e.id) || e),
  ];
  const generatedCount = newExpenses.length;

  return { newExpenses, updatedParentExpenses, updatedExpenses, generatedCount, summaryMessage };
}
