import { getSystemCurrentMonth } from '../utils/date.js';

export let appState = {
  user: null,
  currentView: 'dashboard',
  selectedAccountId: 'acc_salary',
  selectedMonth: getSystemCurrentMonth(),
  accounts: [],
  budgets: {},
  goalSections: {},
};

export function setAppState(nextState) {
  appState = nextState;
}
