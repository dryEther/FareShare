import { Expense, Settlement, Member, SimplifiedDebt, SplitItem, SplitDetail } from '../types';

/**
 * Calculates net balance for every member in the group.
 * Positive = person is owed money (+ credits).
 * Negative = person owes money (- debts).
 */
export function calculateNetBalances(
  members: Member[],
  expenses: Expense[],
  settlements: Settlement[]
): Record<string, number> {
  const balances: Record<string, number> = {};

  for (const member of members) {
    balances[member.id] = 0;
  }

  // Process expenses
  for (const exp of expenses) {
    // Credit payers
    if (exp.multiplePayers && exp.multiplePayers.length > 0) {
      for (const p of exp.multiplePayers) {
        balances[p.memberId] = (balances[p.memberId] || 0) + p.amount;
      }
    } else if (exp.payerId) {
      balances[exp.payerId] = (balances[exp.payerId] || 0) + exp.amount;
    }

    // Debit split members
    for (const split of exp.splits) {
      balances[split.memberId] = (balances[split.memberId] || 0) - split.amount;
    }
  }

  // Process settlements
  for (const s of settlements) {
    // s.fromMemberId paid s.amount to s.toMemberId
    balances[s.fromMemberId] = (balances[s.fromMemberId] || 0) + s.amount;
    balances[s.toMemberId] = (balances[s.toMemberId] || 0) - s.amount;
  }

  // Round to 2 decimal places to avoid floating point inaccuracies
  for (const id of Object.keys(balances)) {
    balances[id] = Math.round(balances[id] * 100) / 100;
  }

  return balances;
}

/**
 * Computes Raw pairwise debts without simplification.
 * Direct net balance between every pair (A, B).
 */
export function calculateRawPairwiseDebts(
  members: Member[],
  expenses: Expense[],
  settlements: Settlement[]
): SimplifiedDebt[] {
  const memberMap = new Map(members.map((m) => [m.id, m]));
  // matrix of direct net owe: matrix[from][to]
  const matrix: Record<string, Record<string, number>> = {};

  for (const m1 of members) {
    matrix[m1.id] = {};
    for (const m2 of members) {
      matrix[m1.id][m2.id] = 0;
    }
  }

  for (const exp of expenses) {
    const totalPayerAmt = exp.amount;
    for (const split of exp.splits) {
      if (split.memberId === exp.payerId) continue;
      // split.memberId owes exp.payerId
      if (matrix[split.memberId] && matrix[split.memberId][exp.payerId] !== undefined) {
        matrix[split.memberId][exp.payerId] += split.amount;
      }
    }
  }

  for (const s of settlements) {
    // fromMemberId paid toMemberId
    if (matrix[s.fromMemberId] && matrix[s.fromMemberId][s.toMemberId] !== undefined) {
      matrix[s.fromMemberId][s.toMemberId] -= s.amount;
    }
  }

  // Cancel reciprocal debts
  const rawDebts: SimplifiedDebt[] = [];
  const visited = new Set<string>();

  for (const m1 of members) {
    for (const m2 of members) {
      if (m1.id >= m2.id) continue;
      const key = `${m1.id}-${m2.id}`;
      if (visited.has(key)) continue;
      visited.add(key);

      const m1OwesM2 = (matrix[m1.id]?.[m2.id] || 0) - (matrix[m2.id]?.[m1.id] || 0);

      if (m1OwesM2 > 0.01) {
        rawDebts.push({
          from: memberMap.get(m1.id) || m1,
          to: memberMap.get(m2.id) || m2,
          amount: Math.round(m1OwesM2 * 100) / 100,
        });
      } else if (m1OwesM2 < -0.01) {
        rawDebts.push({
          from: memberMap.get(m2.id) || m2,
          to: memberMap.get(m1.id) || m1,
          amount: Math.round(Math.abs(m1OwesM2) * 100) / 100,
        });
      }
    }
  }

  return rawDebts;
}

/**
 * Greedy debt simplification algorithm (Splitwise algorithm).
 * Collapses multi-party debts into minimal number of transactions.
 */
export function simplifyDebts(
  members: Member[],
  expenses: Expense[],
  settlements: Settlement[]
): {
  simplifiedDebts: SimplifiedDebt[];
  rawDebts: SimplifiedDebt[];
  transactionsSaved: number;
} {
  const memberMap = new Map(members.map((m) => [m.id, m]));
  const balances = calculateNetBalances(members, expenses, settlements);
  const rawDebts = calculateRawPairwiseDebts(members, expenses, settlements);

  // Separate debtors (< 0) and creditors (> 0)
  interface BalanceNode {
    memberId: string;
    amount: number;
  }

  const debtors: BalanceNode[] = [];
  const creditors: BalanceNode[] = [];

  for (const [memberId, amount] of Object.entries(balances)) {
    if (amount < -0.01) {
      debtors.push({ memberId, amount: Math.abs(amount) });
    } else if (amount > 0.01) {
      creditors.push({ memberId, amount });
    }
  }

  // Sort descending by amount for greedy matching
  debtors.sort((a, b) => b.amount - a.amount);
  creditors.sort((a, b) => b.amount - a.amount);

  const simplifiedDebts: SimplifiedDebt[] = [];

  let i = 0; // debtor index
  let j = 0; // creditor index

  while (i < debtors.length && j < creditors.length) {
    const debtor = debtors[i];
    const creditor = creditors[j];

    const settledAmount = Math.min(debtor.amount, creditor.amount);

    if (settledAmount > 0.01) {
      const fromMember = memberMap.get(debtor.memberId);
      const toMember = memberMap.get(creditor.memberId);

      if (fromMember && toMember) {
        simplifiedDebts.push({
          from: fromMember,
          to: toMember,
          amount: Math.round(settledAmount * 100) / 100,
        });
      }
    }

    debtor.amount -= settledAmount;
    creditor.amount -= settledAmount;

    if (debtor.amount <= 0.01) i++;
    if (creditor.amount <= 0.01) j++;
  }

  const transactionsSaved = Math.max(0, rawDebts.length - simplifiedDebts.length);

  return {
    simplifiedDebts,
    rawDebts,
    transactionsSaved,
  };
}

/**
 * Checks if a user is a participant of an expense
 * (either primary payer, multiple-payer contributor, has a split share > 0, or assigned to a line item).
 */
export function isParticipantOfExpense(expense: Expense, userId: string): boolean {
  if (!expense || !userId) return false;
  if (expense.payerId === userId) return true;
  if (expense.multiplePayers?.some((p) => p.memberId === userId)) return true;
  if (expense.splits && expense.splits.some((s) => s.memberId === userId && s.amount > 0)) return true;
  if (expense.items && expense.items.some((it) => it.assignedMemberIds?.includes(userId))) return true;
  return false;
}

/**
 * Checks if a user is a participant of a specific line item in an expense
 * (either explicitly assigned to the item or the primary expense payer).
 */
export function isParticipantOfItem(item: SplitItem, userId: string, payerId?: string): boolean {
  if (!item || !userId) return false;
  if (item.assignedMemberIds?.includes(userId)) return true;
  if (payerId && payerId === userId) return true;
  return false;
}

/**
 * Recalculates splits for an itemized expense based on updated items.
 */
export function recalculateItemizedSplits(
  members: Member[],
  items: SplitItem[],
  totalAmountOverride?: number
): { amount: number; splits: SplitDetail[] } {
  const memberSubtotals: Record<string, number> = {};
  members.forEach((m) => (memberSubtotals[m.id] = 0));

  let itemsTotal = 0;
  for (const it of items) {
    itemsTotal += it.price;
    const assignees = it.assignedMemberIds.length || 1;
    const itemShare = it.price / assignees;
    for (const mId of it.assignedMemberIds) {
      memberSubtotals[mId] = (memberSubtotals[mId] || 0) + itemShare;
    }
  }

  const finalAmount = totalAmountOverride !== undefined ? totalAmountOverride : itemsTotal;
  const ratio = itemsTotal > 0 ? finalAmount / itemsTotal : 1;

  const splits: SplitDetail[] = members.map((m) => ({
    memberId: m.id,
    amount: Math.round(memberSubtotals[m.id] * ratio * 100) / 100,
  }));

  return {
    amount: Math.round(finalAmount * 100) / 100,
    splits,
  };
}
