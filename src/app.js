import Chart from 'chart.js/auto';
import ChartDataLabels from 'chartjs-plugin-datalabels';
import { customConfirm, openModal, closeModal, showToast } from './components/feedback.js';
import { createIcons } from './components/icons.js';
import { configureRouter, navigateTo, resolveCurrentRoute } from './components/router.js';
import { appState, setAppState } from './context/appState.js';
import {
    clearSession,
    clearLocalState,
    load as loadPersistedState,
    register as registerWithMongo,
    save as savePersistedState,
    signIn as signInWithMongo
} from './services/storageService.js';
import { initializeTheme } from './components/theme.js';
import { formatINR, formatMonthLabel, generateMonthRange, getPreviousMonthKey, getSystemCurrentMonth, offsetMonthKey } from './utils/date.js';

const lucide = { createIcons };
Chart.register(ChartDataLabels);
Chart.defaults.set('plugins.datalabels', { display: false });

function getChartTheme() {
    const dark = document.documentElement.dataset.theme === 'dark';
    return {
        text: dark ? '#cbd5e1' : '#475569',
        grid: dark ? '#334155' : '#f1f5f9'
    };
}

        let pieChartInstance = null;
        let momBarChartInstance = null;
        let trendChartInstance = null;
        let goalsChartInstance = null;
        let editingIncomeEntry = null;

        function getBudgetIncome(budget) {
            const regularIncome = Number(budget?.income) || 0;
            const additionalIncome = Array.isArray(budget?.incomeEntries)
                ? budget.incomeEntries.reduce((sum, entry) => sum + (Number(entry.amount) || 0), 0)
                : 0;
            return regularIncome + additionalIncome;
        }

        // Realistic Pre-populated Demo Data anchored dynamically to current real-world date
        function getDemoSeedData(userObj) {
            const currM = getSystemCurrentMonth();
            const prevM1 = offsetMonthKey(currM, -1);
            const prevM2 = offsetMonthKey(currM, -2);
            const createdM = offsetMonthKey(currM, -3); // Account created 3 months ago

            const userProfile = {
                name: userObj?.name || 'Aarav Sharma',
                email: userObj?.email || 'aarav.sharma@pockit.in',
                createdAt: `${createdM}-01`,
                createdAtMonth: createdM
            };

            return {
                isDemo: true,
                user: userProfile,
                currentView: 'dashboard',
                selectedAccountId: 'acc_salary',
                selectedMonth: currM,
                accounts: [
                    { id: 'acc_salary', name: 'Salary Account (HDFC)', defaultIncome: 100000 },
                    { id: 'acc_business', name: 'Business & Consulting (ICICI)', defaultIncome: 60000 }
                ],
                budgets: {
                    [`acc_salary_${createdM}`]: {
                        income: 95000,
                        sections: [
                            {
                                id: 's_c1', name: 'Groceries & Essentials', allocPercent: 12, bucket: 'Needs', color: '#10b981',
                                items: [
                                    { id: 'i_c1', name: 'BigBasket Monthly Staples', amount: 6100, date: `${createdM}-05`, recurring: true, taxDeductible: false },
                                    { id: 'i_c2', name: 'Fresh Produce & Dairy', amount: 3900, date: `${createdM}-18`, recurring: false, taxDeductible: false }
                                ]
                            },
                            {
                                id: 's_c2', name: 'Rent & Utilities', allocPercent: 25, bucket: 'Needs', color: '#6366f1',
                                items: [
                                    { id: 'i_c3', name: 'Apartment Rent & Maintenance', amount: 22000, date: `${createdM}-01`, recurring: true, taxDeductible: false }
                                ]
                            },
                            {
                                id: 's_c3', name: 'Entertainment & Dining', allocPercent: 8, bucket: 'Wants', color: '#ec4899',
                                items: [
                                    { id: 'i_c4', name: 'Streaming & Weekend Dining', amount: 6800, date: `${createdM}-14`, recurring: false, taxDeductible: false }
                                ]
                            }
                        ]
                    },
                    [`acc_salary_${prevM2}`]: {
                        income: 95000,
                        sections: [
                            {
                                id: 's_p21', name: 'Groceries & Essentials', allocPercent: 12, bucket: 'Needs', color: '#10b981',
                                items: [
                                    { id: 'i_p21', name: 'BigBasket Monthly Staples', amount: 6300, date: `${prevM2}-05`, recurring: true, taxDeductible: false },
                                    { id: 'i_p22', name: 'Organic Fruits & Dairy', amount: 4400, date: `${prevM2}-19`, recurring: false, taxDeductible: false }
                                ]
                            },
                            {
                                id: 's_p22', name: 'Rent & Utilities', allocPercent: 25, bucket: 'Needs', color: '#6366f1',
                                items: [
                                    { id: 'i_p23', name: 'Apartment Rent & Maintenance', amount: 22000, date: `${prevM2}-01`, recurring: true, taxDeductible: false }
                                ]
                            },
                            {
                                id: 's_p23', name: 'Entertainment & Dining', allocPercent: 8, bucket: 'Wants', color: '#ec4899',
                                items: [
                                    { id: 'i_p24', name: 'Concerts & Cafe Outings', amount: 7200, date: `${prevM2}-21`, recurring: false, taxDeductible: false }
                                ]
                            }
                        ]
                    },
                    [`acc_salary_${prevM1}`]: {
                        income: 100000,
                        sections: [
                            {
                                id: 's_p11', name: 'Groceries & Essentials', allocPercent: 12, bucket: 'Needs', color: '#10b981',
                                items: [
                                    { id: 'i_p11', name: 'BigBasket Monthly Staples', amount: 6400, date: `${prevM1}-05`, recurring: true, taxDeductible: false },
                                    { id: 'i_p12', name: 'Fresh Fruits & Meat', amount: 4850, date: `${prevM1}-18`, recurring: false, taxDeductible: false }
                                ]
                            },
                            {
                                id: 's_p12', name: 'Rent & Utilities', allocPercent: 25, bucket: 'Needs', color: '#6366f1',
                                items: [
                                    { id: 'i_p13', name: 'Apartment Rent & Maintenance', amount: 22000, date: `${prevM1}-01`, recurring: true, taxDeductible: false },
                                    { id: 'i_p14', name: 'Fiber Internet & Electricity', amount: 2800, date: `${prevM1}-10`, recurring: true, taxDeductible: false }
                                ]
                            },
                            {
                                id: 's_p13', name: 'Health & Fitness', allocPercent: 6, bucket: 'Needs', color: '#06b6d4',
                                items: [
                                    { id: 'i_p15', name: 'Cult.fit Gym Membership', amount: 2500, date: `${prevM1}-02`, recurring: true, taxDeductible: false },
                                    { id: 'i_p16', name: 'Parents Pharmacy', amount: 2100, date: `${prevM1}-14`, recurring: false, taxDeductible: true }
                                ]
                            },
                            {
                                id: 's_p14', name: 'Entertainment & Dining', allocPercent: 8, bucket: 'Wants', color: '#ec4899',
                                items: [
                                    { id: 'i_p17', name: 'Netflix + Spotify', amount: 1149, date: `${prevM1}-03`, recurring: true, taxDeductible: false },
                                    { id: 'i_p18', name: 'Weekend Dinner & Movies', amount: 5400, date: `${prevM1}-22`, recurring: false, taxDeductible: false }
                                ]
                            }
                        ]
                    },
                    [`acc_salary_${currM}`]: {
                        income: 100000,
                        sections: [
                            {
                                id: 's_cur1', name: 'Groceries & Essentials', allocPercent: 12, bucket: 'Needs', color: '#10b981',
                                items: [
                                    { id: 'i_cur1', name: 'BigBasket Monthly Staples', amount: 6800, date: `${currM}-04`, recurring: true, taxDeductible: false },
                                    { id: 'i_cur2', name: 'Organic Produce & Milk', amount: 3450, date: `${currM}-15`, recurring: false, taxDeductible: false }
                                ]
                            },
                            {
                                id: 's_cur2', name: 'Rent & Utilities', allocPercent: 25, bucket: 'Needs', color: '#6366f1',
                                items: [
                                    { id: 'i_cur3', name: 'Apartment Rent & Maintenance', amount: 22000, date: `${currM}-01`, recurring: true, taxDeductible: false },
                                    { id: 'i_cur4', name: 'Fiber Internet & Electricity', amount: 2950, date: `${currM}-09`, recurring: true, taxDeductible: false }
                                ]
                            },
                            {
                                id: 's_cur3', name: 'Health & Fitness', allocPercent: 6, bucket: 'Needs', color: '#06b6d4',
                                items: [
                                    { id: 'i_cur5', name: 'Cult.fit Gym Membership', amount: 2500, date: `${currM}-02`, recurring: true, taxDeductible: false },
                                    { id: 'i_cur6', name: 'Dental Checkup & Scaling', amount: 2800, date: `${currM}-12`, recurring: false, taxDeductible: true }
                                ]
                            },
                            {
                                id: 's_cur4', name: 'Entertainment & Dining', allocPercent: 8, bucket: 'Wants', color: '#ec4899',
                                items: [
                                    { id: 'i_cur7', name: 'Netflix + Spotify', amount: 1149, date: `${currM}-03`, recurring: true, taxDeductible: false },
                                    { id: 'i_cur8', name: 'Friends Reunion Dinner & Lounge', amount: 7650, date: `${currM}-19`, recurring: false, taxDeductible: false }
                                ]
                            },
                            {
                                id: 's_cur5', name: 'Index SIP & Emergency Fund', allocPercent: 15, bucket: 'Savings', color: '#f59e0b',
                                items: [
                                    { id: 'i_cur9', name: 'Nifty 50 Index Mutual Fund SIP', amount: 15000, date: `${currM}-07`, recurring: true, taxDeductible: false }
                                ]
                            }
                        ]
                    },
                    [`acc_business_${prevM1}`]: {
                        income: 55000,
                        sections: [
                            {
                                id: 'bs_p1', name: 'Software & Cloud SaaS', allocPercent: 18, bucket: 'Needs', color: '#6366f1',
                                items: [
                                    { id: 'bi_p1', name: 'AWS & Vercel Hosting', amount: 4200, date: `${prevM1}-05`, recurring: true, taxDeductible: true },
                                    { id: 'bi_p2', name: 'Figma Pro & AI Credits', amount: 3100, date: `${prevM1}-10`, recurring: true, taxDeductible: true }
                                ]
                            },
                            {
                                id: 'bs_p2', name: 'Office Gear & Appliances', allocPercent: 20, bucket: 'Wants', color: '#8b5cf6',
                                items: [
                                    { id: 'bi_p3', name: 'Logitech MX Master 3S', amount: 8995, date: `${prevM1}-15`, recurring: false, taxDeductible: true }
                                ]
                            }
                        ]
                    },
                    [`acc_business_${currM}`]: {
                        income: 60000,
                        sections: [
                            {
                                id: 'bs_c1', name: 'Software & Cloud SaaS', allocPercent: 18, bucket: 'Needs', color: '#6366f1',
                                items: [
                                    { id: 'bi_c1', name: 'AWS & Vercel Hosting', amount: 4350, date: `${currM}-05`, recurring: true, taxDeductible: true },
                                    { id: 'bi_c2', name: 'Figma Pro & AI Credits', amount: 3100, date: `${currM}-10`, recurring: true, taxDeductible: true }
                                ]
                            },
                            {
                                id: 'bs_c2', name: 'Office Gear & Appliances', allocPercent: 20, bucket: 'Wants', color: '#8b5cf6',
                                items: [
                                    { id: 'bi_c3', name: 'Thunderbolt 4 Docking Station', amount: 10800, date: `${currM}-14`, recurring: false, taxDeductible: true }
                                ]
                            }
                        ]
                    }
                },
                goalSections: {
                    'acc_salary': [
                        {
                            id: 'gsec_1',
                            name: 'Home & Kitchen Appliances',
                            items: [
                                {
                                    id: 'g_1',
                                    name: 'Philips Digital Air Fryer HD9252/90',
                                    link: 'https://www.amazon.in/s?k=Philips+Air+Fryer+HD9252',
                                    targetAmount: 8000,
                                    savedAmount: 5500,
                                    priority: 'High',
                                    targetDate: offsetMonthKey(currM, 2) + '-15',
                                    purchased: false,
                                    history: [
                                        { date: `${prevM1}-10`, amount: 2500, note: 'Initial allocation' },
                                        { date: `${currM}-05`, amount: 2500, note: 'Monthly salary saving' },
                                        { date: `${currM}-18`, amount: 500, note: 'Extra weekly save' }
                                    ]
                                },
                                {
                                    id: 'g_2',
                                    name: 'Dyson V8 Absolute Cord-Free Vacuum',
                                    link: 'https://www.dyson.in',
                                    targetAmount: 32900,
                                    savedAmount: 14000,
                                    priority: 'Medium',
                                    targetDate: offsetMonthKey(currM, 5) + '-01',
                                    purchased: false,
                                    history: [
                                        { date: `${prevM1}-28`, amount: 14000, note: 'Bonus transfer' }
                                    ]
                                }
                            ]
                        },
                        {
                            id: 'gsec_2',
                            name: 'Travel & Experiences',
                            items: [
                                {
                                    id: 'g_3',
                                    name: 'Manali & Spiti Winter Roadtrip',
                                    link: '',
                                    targetAmount: 25000,
                                    savedAmount: 25000,
                                    priority: 'High',
                                    targetDate: currM + '-28',
                                    purchased: false,
                                    history: [
                                        { date: `${prevM1}-01`, amount: 15000, note: 'Initial deposit' },
                                        { date: `${currM}-10`, amount: 10000, note: 'Final trip fund complete!' }
                                    ]
                                }
                            ]
                        }
                    ],
                    'acc_business': [
                        {
                            id: 'gsec_b1',
                            name: 'Studio & Tech Upgrades',
                            items: [
                                {
                                    id: 'g_b1',
                                    name: 'LG UltraFine 27" 4K IPS Monitor',
                                    link: 'https://www.amazon.in/s?k=LG+27+inch+4k+monitor',
                                    targetAmount: 28000,
                                    savedAmount: 16500,
                                    priority: 'High',
                                    targetDate: offsetMonthKey(currM, 3) + '-01',
                                    purchased: false,
                                    history: [
                                        { date: `${prevM1}-20`, amount: 10000, note: 'Client retainer surplus' },
                                        { date: `${currM}-18`, amount: 6500, note: 'Profit sweep' }
                                    ]
                                }
                            ]
                        }
                    ]
                }
            };
        }

        // -------------------- INITIALIZATION & STORAGE --------------------
        async function loadState() {
            try {
                const parsed = await loadPersistedState();
                if (parsed && parsed.user) {
                    setAppState(parsed);
                    const currM = getSystemCurrentMonth();
                    if (!appState.user.createdAtMonth) {
                        appState.user.createdAtMonth = appState.user.createdAt
                            ? appState.user.createdAt.slice(0, 7)
                            : currM;
                    }
                    if (!appState.user.createdAt) {
                        appState.user.createdAt = `${appState.user.createdAtMonth}-01`;
                    }
                    const validMonths = generateMonthRange(appState.user.createdAtMonth, currM);
                    if (!validMonths.includes(appState.selectedMonth)) {
                        appState.selectedMonth = currM;
                    }
                }
            } catch (error) {
                console.error('Could not load saved Pockit data:', error);
                showToast(error.message || 'Could not load saved Pockit data.', 'error');
            }
        }

        function saveState() {
            savePersistedState(appState).catch(error => {
                console.error('Could not persist Pockit data:', error);
                showToast('Changes could not be saved. Check your connection and try again.', 'error');
            });
        }

        // -------------------- AUTHENTICATION FLOW --------------------
        let authMode = 'login';

        document.getElementById('tab-login').addEventListener('click', () => {
            authMode = 'login';
            document.getElementById('tab-login').className = 'py-2 text-sm font-semibold rounded-lg bg-white text-slate-900 shadow-sm transition cursor-pointer';
            document.getElementById('tab-signup').className = 'py-2 text-sm font-semibold rounded-lg text-slate-600 hover:text-slate-900 transition cursor-pointer';
            document.getElementById('signup-name-field').classList.add('hidden');
            document.getElementById('auth-submit-btn').textContent = 'Log In to Pockit';
        });

        document.getElementById('tab-signup').addEventListener('click', () => {
            authMode = 'signup';
            document.getElementById('tab-signup').className = 'py-2 text-sm font-semibold rounded-lg bg-white text-slate-900 shadow-sm transition cursor-pointer';
            document.getElementById('tab-login').className = 'py-2 text-sm font-semibold rounded-lg text-slate-600 hover:text-slate-900 transition cursor-pointer';
            document.getElementById('signup-name-field').classList.remove('hidden');
            document.getElementById('auth-submit-btn').textContent = 'Create Pockit Account';
        });

        document.getElementById('demo-login-btn')?.addEventListener('click', () => {
            setAppState(getDemoSeedData({ name: 'Aarav Sharma', email: 'aarav.sharma@pockit.in' }));
            saveState();
            showAppShell();
            showToast('Welcome to Pockit! Demo workspace loaded.');
        });

        document.getElementById('auth-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const email = document.getElementById('auth-email').value.trim();
            const nameInput = document.getElementById('auth-name').value.trim();
            const displayName = nameInput || email.split('@')[0].replace(/[._]/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
            const currentYM = getSystemCurrentMonth();

            try {
                const state = authMode === 'signup'
                    ? await registerWithMongo({ name: nameInput || displayName, email, password: document.getElementById('auth-password').value })
                    : await signInWithMongo({ email, password: document.getElementById('auth-password').value });
                setAppState(state);
                appState.selectedMonth = currentYM;
                appState.currentView = 'dashboard';
                saveState();
                showAppShell();
                showToast(authMode === 'signup'
                    ? `Welcome to Pockit, ${displayName}! Account created for ${formatMonthLabel(currentYM)}.`
                    : `Welcome back to Pockit, ${appState.user.name}!`);
            } catch (error) {
                console.error('Pockit authentication failed:', error);
                showToast(error.message || 'Could not sign in. Please try again.', 'error');
            }
        });

        async function handleLogout() {
            if (!appState.isDemo) {
                try {
                    await clearSession();
                } catch (error) {
                    console.error('Could not close the server session:', error);
                    showToast('Could not contact the server to log out. Please try again.', 'error');
                    return;
                }
            }
            try {
                clearLocalState();
            } catch (error) {
                console.error('Could not clear locally saved Pockit data:', error);
                showToast(error.message, 'error');
            }
            setAppState({
                user: null,
                currentView: 'dashboard',
                selectedAccountId: 'acc_salary',
                selectedMonth: getSystemCurrentMonth(),
                accounts: [],
                budgets: {},
                goalSections: {}
            });
            navigateTo('/login');
            showToast('Logged out of Pockit.');
        }

        function showAuthScreen() {
            document.getElementById('auth-screen').classList.remove('hidden');
            document.getElementById('app-shell').classList.add('hidden');
            lucide.createIcons();
        }

        function showAppShell() {
            navigateTo('/dashboard');
        }

        // -------------------- NAVIGATION & GLOBAL SELECTORS --------------------
        function switchView(viewName) {
            navigateTo(viewName === 'goals' ? '/goals' : '/dashboard');
        }

        function handleRouteChange(path) {
            if (path === '/login') {
                showAuthScreen();
                return;
            }

            appState.currentView = path === '/goals' ? 'goals' : 'dashboard';
            document.getElementById('auth-screen').classList.add('hidden');
            document.getElementById('app-shell').classList.remove('hidden');
            document.getElementById('user-display-name').textContent = appState.user.name;
            document.getElementById('user-display-email').textContent = appState.user.email;

            const isGoals = appState.currentView === 'goals';
            document.getElementById('view-dashboard').classList.toggle('hidden', isGoals);
            document.getElementById('view-goals').classList.toggle('hidden', !isGoals);
            document.getElementById('nav-dashboard').className = isGoals
                ? 'flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold text-slate-300 hover:text-white transition cursor-pointer'
                : 'flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold bg-indigo-600 text-white shadow-sm transition cursor-pointer';
            document.getElementById('nav-goals').className = isGoals
                ? 'flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold bg-indigo-600 text-white shadow-sm transition cursor-pointer'
                : 'flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold text-slate-300 hover:text-white transition cursor-pointer';

            saveState();
            renderAll();
        }

        function getAvailableMonthsList() {
            const currM = getSystemCurrentMonth();
            const startM = appState.user?.createdAt
                ? appState.user.createdAt.slice(0, 7)
                : (appState.user && appState.user.createdAtMonth) || currM;
            return generateMonthRange(startM, currM);
        }

        function renderGlobalSelectors() {
            const accSelect = document.getElementById('global-account-select');
            accSelect.innerHTML = '';

            appState.accounts.forEach(acc => {
                const opt = document.createElement('option');
                opt.value = acc.id;
                opt.textContent = acc.name;
                opt.className = 'bg-slate-900 text-white';
                if (acc.id === appState.selectedAccountId) opt.selected = true;
                accSelect.appendChild(opt);
            });

            const allOpt = document.createElement('option');
            allOpt.value = 'ALL';
            allOpt.textContent = '🌐 All Accounts Combined';
            allOpt.className = 'bg-slate-900 text-emerald-300 font-bold';
            if (appState.selectedAccountId === 'ALL') allOpt.selected = true;
            accSelect.appendChild(allOpt);

            // Auto-detected Month Dropdown (from createdAtMonth up to real-world current month)
            const monthSelect = document.getElementById('month-selector');
            monthSelect.innerHTML = '';
            const availableMonths = getAvailableMonthsList();
            if (!availableMonths.includes(appState.selectedMonth)) {
                appState.selectedMonth = getSystemCurrentMonth();
            }

            // Show newest months first for fast access while keeping all past months available
            [...availableMonths].reverse().forEach(ym => {
                const opt = document.createElement('option');
                opt.value = ym;
                opt.textContent = formatMonthLabel(ym);
                if (ym === appState.selectedMonth) opt.selected = true;
                monthSelect.appendChild(opt);
            });

            // Update Goals count badge in nav
            let activeGoalsCount = 0;
            Object.values(appState.goalSections).forEach(secList => {
                secList.forEach(sec => {
                    activeGoalsCount += sec.items.filter(g => !g.purchased).length;
                });
            });
            document.getElementById('nav-goals-badge').textContent = activeGoalsCount;
        }

        function handleAccountChange(accId) {
            appState.selectedAccountId = accId;
            saveState();
            renderAll();
        }

        function handleMonthChange(ym) {
            appState.selectedMonth = ym;
            saveState();
            renderDashboard();
        }

        function handleCreateAccount(e) {
            e.preventDefault();
            const name = document.getElementById('new-account-name').value.trim();
            const defaultIncome = Number(document.getElementById('new-account-income').value) || 0;
            if (!name) return;

            const newId = 'acc_' + Date.now();
            appState.accounts.push({ id: newId, name, defaultIncome });

            getAvailableMonthsList().forEach(ym => {
                appState.budgets[`${newId}_${ym}`] = { income: defaultIncome, incomeEntries: [], sections: [] };
            });

            appState.goalSections[newId] = [
                { id: 'gsec_' + Date.now(), name: 'General Goals', items: [] }
            ];

            appState.selectedAccountId = newId;
            saveState();
            closeModal('modal-new-account');
            document.getElementById('new-account-name').value = '';
            document.getElementById('new-account-income').value = '';
            renderAll();
            showToast(`Created account "${name}"`);
        }

        function renderAll() {
            renderGlobalSelectors();
            if (appState.currentView === 'dashboard') {
                renderDashboard();
            } else {
                renderGoalsView();
            }
            lucide.createIcons();
        }

        function toggleAnalytics() {
            const toggle = document.getElementById('analytics-toggle');
            const content = document.getElementById('analytics-content');
            const expanded = toggle.getAttribute('aria-expanded') !== 'true';

            toggle.setAttribute('aria-expanded', String(expanded));
            content.classList.toggle('hidden', !expanded);
            document.getElementById('analytics-chevron').classList.toggle('rotate-180', expanded);

            if (expanded) {
                requestAnimationFrame(() => {
                    pieChartInstance?.resize();
                    momBarChartInstance?.resize();
                    trendChartInstance?.resize();
                });
            }
        }

        // -------------------- BUDGET DATA ACCESSORS (WITH AUTOMATIC % INHERITANCE) --------------------
        function findMostRecentPriorBudget(accountId, targetYm) {
            const months = getAvailableMonthsList();
            const idx = months.indexOf(targetYm);
            for (let i = idx - 1; i >= 0; i--) {
                const candidate = appState.budgets[`${accountId}_${months[i]}`];
                if (candidate && candidate.sections && candidate.sections.length > 0) {
                    return candidate;
                }
            }
            return null;
        }

        function getBudgetForAccountAndMonth(accountId, ym) {
            const key = `${accountId}_${ym}`;
            if (!appState.budgets[key]) {
                const acc = appState.accounts.find(a => a.id === accountId);
                const prior = findMostRecentPriorBudget(accountId, ym);

                // Inherit category structure & percentage allocations from most recent prior month by default
                const inheritedSections = prior
                    ? prior.sections.map(sec => ({
                        id: 'sec_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
                        name: sec.name,
                        allocPercent: Number(sec.allocPercent) || 0,
                        bucket: sec.bucket || 'Wants',
                        color: sec.color || '#6366f1',
                        items: sec.items
                            .filter(it => it.recurring)
                            .map(it => ({
                                ...it,
                                id: 'it_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
                                date: `${ym}-05`
                            }))
                    }))
                    : [];

                appState.budgets[key] = {
                    income: prior ? prior.income : (acc ? acc.defaultIncome : 0),
                    incomeEntries: [],
                    sections: inheritedSections
                };
                saveState();
            }
            return appState.budgets[key];
        }

        function getAggregatedBudgetForMonth(ym) {
            let totalIncome = 0;
            const mergedSections = [];
            const incomeEntries = [];

            appState.accounts.forEach(acc => {
                const b = getBudgetForAccountAndMonth(acc.id, ym);
                totalIncome += Number(b.income) || 0;
                (b.incomeEntries || []).forEach(entry => {
                    incomeEntries.push({ ...entry, accountName: acc.name, accountId: acc.id });
                });
                b.sections.forEach(sec => {
                    mergedSections.push({
                        ...sec,
                        accountIncome: getBudgetIncome(b),
                        accountName: acc.name,
                        accountId: acc.id
                    });
                });
            });

            return { income: totalIncome, incomeEntries, sections: mergedSections };
        }

        // -------------------- DASHBOARD RENDERING & ANALYTICS --------------------
        function renderDashboard() {
            const isAll = appState.selectedAccountId === 'ALL';
            const ym = appState.selectedMonth;
            const prevYm = getPreviousMonthKey(ym);

            const currentData = isAll
                ? getAggregatedBudgetForMonth(ym)
                : getBudgetForAccountAndMonth(appState.selectedAccountId, ym);

            const prevData = isAll
                ? getAggregatedBudgetForMonth(prevYm)
                : (appState.budgets[`${appState.selectedAccountId}_${prevYm}`] || { income: 0, sections: [] });

            // Mode badge & buttons state
            const modeBadge = document.getElementById('account-mode-badge');
            const btnEditIncome = document.getElementById('btn-edit-income');
            const btnAddSection = document.getElementById('btn-add-section');
            const allocTriggerWrap = document.getElementById('income-allocation-trigger-wrap');
            const inlineAllocBtn = document.getElementById('btn-inline-alloc-settings');
            const btnAddIncome = document.getElementById('btn-add-income');

            if (isAll) {
                modeBadge.textContent = '🌐 Combined Aggregate View';
                modeBadge.className = 'hidden px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200';
                btnEditIncome.classList.add('hidden');
                btnAddSection.classList.add('hidden');
                allocTriggerWrap.classList.add('hidden');
                inlineAllocBtn.classList.add('hidden');
                btnAddIncome.classList.add('hidden');
            } else {
                const acc = appState.accounts.find(a => a.id === appState.selectedAccountId);
                modeBadge.textContent = `Account: ${acc ? acc.name : ''}`;
                modeBadge.className = 'hidden px-2.5 py-1 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-100';
                btnEditIncome.classList.remove('hidden');
                btnAddSection.classList.remove('hidden');
                allocTriggerWrap.classList.remove('hidden');
                inlineAllocBtn.classList.remove('hidden');
                btnAddIncome.classList.remove('hidden');
            }

            // Compute Totals
            let totalSpent = 0;
            let totalTaxDeductible = 0;
            let totalRecurringSpent = 0;
            let totalAllocatedPct = 0;
            let largestExpense = { name: 'None', amount: 0 };

            currentData.sections.forEach(sec => {
                totalAllocatedPct += Number(sec.allocPercent) || 0;
                sec.items.forEach(item => {
                    const amt = Number(item.amount) || 0;
                    totalSpent += amt;
                    if (item.taxDeductible) totalTaxDeductible += amt;
                    if (item.recurring) totalRecurringSpent += amt;
                    if (amt > largestExpense.amount) {
                        largestExpense = { name: item.name, amount: amt };
                    }
                });
            });

            let prevTotalSpent = 0;
            prevData.sections.forEach(sec => {
                sec.items.forEach(item => {
                    prevTotalSpent += Number(item.amount) || 0;
                });
            });

            const income = getBudgetIncome(currentData);
            const remaining = income - totalSpent;
            const savingsRate = income > 0 ? Math.round(((income - totalSpent) / income) * 100) : 0;

            // Daily Burn Rate & Safe-to-Spend Calculation
            const [yr, mo] = ym.split('-').map(Number);
            const daysInMonth = new Date(yr, mo, 0).getDate();
            const now = new Date();
            const isCurrentRealMonth = ym === getSystemCurrentMonth();
            const elapsedDays = isCurrentRealMonth ? Math.max(1, now.getDate()) : daysInMonth;
            const remainingDays = isCurrentRealMonth ? Math.max(1, daysInMonth - now.getDate() + 1) : 0;

            const dailyBurnRate = Math.round(totalSpent / elapsedDays);
            const projectedMonthEnd = Math.round(dailyBurnRate * daysInMonth);
            const safeDailySpend = isCurrentRealMonth
                ? Math.max(0, Math.round(remaining / remainingDays))
                : 0;

            // Update KPI Cards
            document.getElementById('kpi-income').textContent = formatINR(income);
            const incomeSubtitle = document.getElementById('kpi-income-sub');
            incomeSubtitle.textContent = isAll ? `Combined across ${appState.accounts.length} accounts` : '';
            incomeSubtitle.classList.toggle('hidden', !isAll);
            const incomeEntries = Array.isArray(currentData.incomeEntries) ? currentData.incomeEntries : [];
            const incomeSummary = document.getElementById('income-entries-summary');
            incomeSummary.replaceChildren();
            incomeEntries.forEach(entry => {
                const row = document.createElement('div');
                row.className = 'flex items-start justify-between gap-2 rounded-lg bg-slate-50/80 px-2.5 py-2';

                const details = document.createElement('div');
                details.className = 'min-w-0 text-[11px] text-slate-600';
                const title = document.createElement('div');
                title.className = 'font-semibold text-slate-700';
                title.textContent = `${entry.accountName ? `${entry.accountName} • ` : ''}${entry.date} • ${entry.source}: ${formatINR(entry.amount)}`;
                details.append(title);
                if (entry.note) {
                    const note = document.createElement('div');
                    note.className = 'mt-0.5 truncate';
                    note.textContent = entry.note;
                    details.append(note);
                }
                row.append(details);

                const entryAccountId = entry.accountId || appState.selectedAccountId;
                if (entryAccountId !== 'ALL') {
                    const actions = document.createElement('div');
                    actions.className = 'flex shrink-0 items-center gap-1';
                    const editButton = document.createElement('button');
                    editButton.type = 'button';
                    editButton.className = 'rounded p-1 text-slate-400 hover:text-indigo-600 cursor-pointer';
                    editButton.setAttribute('aria-label', `Edit ${entry.source} income`);
                    editButton.title = 'Edit income';
                    editButton.innerHTML = '<i data-lucide="pencil" class="w-3.5 h-3.5"></i>';
                    editButton.addEventListener('click', () => openEditIncomeEntryModal(entryAccountId, ym, entry.id));
                    const deleteButton = document.createElement('button');
                    deleteButton.type = 'button';
                    deleteButton.className = 'rounded p-1 text-slate-400 hover:text-rose-600 cursor-pointer';
                    deleteButton.setAttribute('aria-label', `Delete ${entry.source} income`);
                    deleteButton.title = 'Delete income';
                    deleteButton.innerHTML = '<i data-lucide="trash-2" class="w-3.5 h-3.5"></i>';
                    deleteButton.addEventListener('click', () => deleteIncomeEntry(entryAccountId, ym, entry.id));
                    actions.append(editButton, deleteButton);
                    row.append(actions);
                }
                incomeSummary.append(row);
            });
            incomeSummary.classList.toggle('hidden', incomeEntries.length === 0);
            lucide.createIcons();
            document.getElementById('kpi-allocated-pill').textContent = `${totalAllocatedPct}% allocated`;

            document.getElementById('kpi-spent').textContent = formatINR(totalSpent);
            document.getElementById('kpi-spent-sub').textContent = `Burn pace: ${formatINR(dailyBurnRate)}/day across ${currentData.sections.length} categories`;

            // MoM Badge
            const momBadge = document.getElementById('kpi-mom-badge');
            if (prevTotalSpent > 0) {
                const diffPct = Math.round(((totalSpent - prevTotalSpent) / prevTotalSpent) * 100);
                if (diffPct > 0) {
                    momBadge.textContent = `+${diffPct}% vs last mo`;
                    momBadge.className = 'text-xs font-semibold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700';
                } else if (diffPct < 0) {
                    momBadge.textContent = `${diffPct}% vs last mo`;
                    momBadge.className = 'text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700';
                } else {
                    momBadge.textContent = `0% vs last mo`;
                    momBadge.className = 'text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600';
                }
            } else {
                momBadge.textContent = 'First active mo';
                momBadge.className = 'text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-500';
            }

            const remEl = document.getElementById('kpi-remaining');
            remEl.textContent = formatINR(remaining);
            remEl.className = `font-display font-extrabold text-2xl ${remaining >= 0 ? 'text-emerald-600' : 'text-rose-600'}`;
            document.getElementById('kpi-safe-daily-sub').textContent = isCurrentRealMonth
                ? `Safe daily allowance: ${formatINR(safeDailySpend)}/day (${remainingDays}d left)`
                : `Month closed with ${remaining >= 0 ? 'surplus' : 'deficit'}`;

            const savingsRateElement = document.getElementById('kpi-savings-rate');
            if (savingsRateElement) {
                savingsRateElement.textContent = `${savingsRate}%`;
                const savStatus = document.getElementById('kpi-savings-status');
                if (savingsRate >= 30) {
                    savStatus.textContent = 'Strong';
                    savStatus.className = 'text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700';
                } else if (savingsRate >= 10) {
                    savStatus.textContent = 'Moderate';
                    savStatus.className = 'text-xs font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700';
                } else {
                    savStatus.textContent = 'Tight';
                    savStatus.className = 'text-xs font-semibold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700';
                }
                document.getElementById('kpi-tax-sub').textContent = `Tax-deductible: ${formatINR(totalTaxDeductible)}`;
            }

            // Render Custom Category Boxes (with Orange/Red threshold coloring)
            renderSectionsGrid(currentData.sections, prevData.sections, income, isAll);

            // Render Expanded Analytics Suite
            renderSmartInsights({ ...currentData, income }, totalSpent, totalRecurringSpent, largestExpense, dailyBurnRate, projectedMonthEnd);
            renderDashboardCharts(currentData.sections, prevData.sections, totalSpent);
            render503020Benchmark(currentData.sections, income, remaining);
            renderPlannedVsActualVariance(currentData.sections, income, isAll);
            renderCashflowTrendChart();
        }

        function toggleCollapsible(panelId, trigger) {
            const panel = document.getElementById(panelId);
            if (!panel) return;
            const expanded = trigger.getAttribute('aria-expanded') === 'true';
            panel.classList.toggle('hidden', expanded);
            trigger.setAttribute('aria-expanded', String(!expanded));
            trigger.querySelector('svg')?.classList.toggle('rotate-180', !expanded);
        }

        function renderSectionsGrid(sections, prevSections, monthlyIncome, isAll) {
            const grid = document.getElementById('sections-grid');
            document.getElementById('sections-count-pill').textContent = sections.length;

            if (sections.length === 0) {
                grid.innerHTML = `
                    <div class="col-span-full glass-card rounded-3xl p-10 text-center border-dashed border-2 border-slate-300">
                        <div class="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto mb-3">
                            <i data-lucide="folder-plus" class="w-6 h-6"></i>
                        </div>
                        <h3 class="font-display font-bold text-base text-slate-900">No Custom Expense Categories Yet</h3>

                        ${!isAll ? `<button onclick="openModal('modal-new-section')" class="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 transition cursor-pointer">+ Create Your First Category</button>` : ''}
                    </div>
                `;
                lucide.createIcons();
                return;
            }

            grid.innerHTML = sections.map((sec, sectionIndex) => {
                const secSpent = sec.items.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
                const baseIncome = isAll ? (Number(sec.accountIncome) || 0) : monthlyIncome;
                const allocPct = Number(sec.allocPercent) || 0;
                const targetCap = Math.round((allocPct / 100) * baseIncome);

                const usageRatio = targetCap > 0 ? (secSpent / targetCap) : 0;
                const usagePct = targetCap > 0 ? Math.round(usageRatio * 100) : 0;
                const barWidthPct = Math.min(100, usagePct);

                // Visual Threshold Rules:
                // > 100% of allocated category budget -> RED box
                // >= 80% and <= 100% -> ORANGE box
                // < 80% -> Standard clean card
                const isExceeded = targetCap > 0 && secSpent > targetCap;
                const isNearlyReached = targetCap > 0 && !isExceeded && usageRatio >= 0.80;

                let cardContainerClass = 'bg-white border-slate-200 shadow-xs';
                let progressBarColor = 'bg-emerald-500';
                let thresholdBadge = '';

                if (isExceeded) {
                    cardContainerClass = 'bg-red-50/90 border-red-500 ring-2 ring-red-400/50 shadow-md';
                    progressBarColor = 'bg-red-600';
                    thresholdBadge = `<span class="text-[11px] font-extrabold text-red-700 bg-red-100 border border-red-300 px-2.5 py-0.5 rounded-full">${usagePct}% used</span>`;
                } else if (isNearlyReached) {
                    cardContainerClass = 'bg-orange-50/90 border-orange-400 ring-2 ring-orange-300/60 shadow-md';
                    progressBarColor = 'bg-orange-500';
                    thresholdBadge = `<span class="text-[11px] font-extrabold text-orange-800 bg-orange-100 border border-orange-300 px-2.5 py-0.5 rounded-full">${usagePct}% used</span>`;
                } else if (targetCap > 0) {
                    thresholdBadge = `<span class="text-[11px] font-semibold text-slate-600">${usagePct}% used</span>`;
                } else {
                    thresholdBadge = `<span class="text-[11px] font-medium text-slate-400">No target set</span>`;
                }

                // Month-over-Month variance pill
                const prevMatch = prevSections.find(p => p.name.toLowerCase() === sec.name.toLowerCase());
                const prevSecSpent = prevMatch ? prevMatch.items.reduce((s, i) => s + (Number(i.amount) || 0), 0) : 0;
                let momTag = '';
                if (prevSecSpent > 0) {
                    const delta = Math.round(((secSpent - prevSecSpent) / prevSecSpent) * 100);
                    const deltaColor = delta > 0 ? 'text-rose-700 bg-rose-100/80' : 'text-emerald-700 bg-emerald-100/80';
                    momTag = `<span class="text-[10px] font-bold px-2 py-0.5 rounded-full ${deltaColor}">${delta > 0 ? '+' : ''}${delta}% MoM</span>`;
                }

                const itemsHtml = sec.items.length === 0
                    ? `<div class="py-5 text-center text-xs text-slate-400">No expenses logged in this category yet.</div>`
                    : sec.items.map(item => `
                        <div class="flex items-center justify-between py-2.5 px-3 rounded-xl hover:bg-white/80 group transition border border-transparent hover:border-slate-200/70">
                            <div class="min-w-0 pr-2">
                                <div class="flex items-center gap-1.5 flex-wrap">
                                    <span class="text-sm font-medium text-slate-800 truncate">${item.name}</span>
                                    ${item.recurring ? `<span class="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-indigo-100/80 text-indigo-700">Recurring</span>` : ''}
                                    ${item.taxDeductible ? `<span class="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-amber-100/80 text-amber-800">Tax</span>` : ''}
                                </div>
                                <div class="text-[11px] text-slate-500 mt-0.5">${item.date || ''}</div>
                            </div>
                            <div class="flex items-center gap-2 shrink-0">
                                <span class="font-display font-bold text-sm text-slate-900">${formatINR(item.amount)}</span>
                                ${!isAll ? `
                                    <button onclick="openEditExpenseModal('${sec.id}', '${item.id}')" title="Edit" class="p-1 text-slate-400 hover:text-indigo-600 rounded transition cursor-pointer">
                                        <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
                                    </button>
                                    <button onclick="deleteExpenseItem('${sec.id}', '${item.id}')" title="Delete" class="p-1 text-slate-400 hover:text-rose-600 rounded transition cursor-pointer">
                                        <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                                    </button>
                                ` : ''}
                            </div>
                        </div>
                    `).join('');

                return `
                    <div class="rounded-2xl border p-5 flex flex-col justify-between transition-all duration-200 ${cardContainerClass}">
                        <div class="flex items-start justify-between gap-2">
                            <button type="button" onclick="toggleCollapsible('expense-category-content-${sectionIndex}', this)" aria-expanded="false" aria-controls="expense-category-content-${sectionIndex}" class="flex min-w-0 flex-1 items-start gap-2.5 text-left cursor-pointer">
                                    <span class="w-3.5 h-3.5 rounded-full shrink-0" style="background-color: ${sec.color || '#6366f1'}"></span>
                                    <div class="min-w-0 flex-1">
                                        <h3 class="font-display font-bold text-base text-slate-900 flex items-center gap-2 flex-wrap">
                                            <span>${sec.name}</span>
                                            <span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-900/5 text-slate-700">${allocPct}% cap</span>
                                        </h3>
                                        <div class="flex items-center gap-2 flex-wrap mt-1.5">
                                            <span class="font-display font-extrabold text-base text-slate-900">${formatINR(secSpent)}</span>
                                            ${thresholdBadge}
                                        </div>
                                    </div>
                                    <i data-lucide="chevron-down" class="w-4 h-4 mt-1 shrink-0 text-slate-500 transition-transform"></i>
                            </button>
                            <div class="flex items-center gap-1.5 shrink-0">
                                    ${momTag}
                                    ${!isAll ? `
                                        <button onclick="deleteSection('${sec.id}')" title="Delete Category" class="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-white/70 transition cursor-pointer">
                                            <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                                        </button>
                                    ` : ''}
                            </div>
                        </div>

                        <div id="expense-category-content-${sectionIndex}" class="hidden">
                            <div class="mb-4">
                                ${targetCap > 0 ? `
                                    <div class="w-full h-2.5 mt-4 bg-slate-200/80 rounded-full overflow-hidden">
                                        <div class="${progressBarColor} h-full rounded-full transition-all duration-300" style="width: ${barWidthPct}%"></div>
                                    </div>
                                ` : ''}
                            </div>

                            <!-- Expense Items List -->
                            <div class="divide-y divide-slate-200/60 border-t border-slate-200/60 pt-1">
                                ${itemsHtml}
                            </div>
                        ${!isAll ? `
                            <div class="pt-3 mt-3 border-t border-slate-200/60">
                                <button onclick="openAddExpenseModal('${sec.id}')" class="w-full py-2 px-3 rounded-xl bg-white/90 hover:bg-indigo-600 text-slate-800 hover:text-white text-xs font-semibold flex items-center justify-center gap-1.5 border border-slate-200 hover:border-indigo-600 shadow-2xs transition cursor-pointer">
                                    <i data-lucide="plus" class="w-3.5 h-3.5"></i> Add Expense to ${sec.name}
                                </button>
                            </div>
                        ` : ''}
                        </div>
                    </div>
                `;
            }).join('');

            lucide.createIcons();
        }

        // -------------------- EXPANDED ANALYTICS FUNCTIONS --------------------
        function renderSmartInsights(currentData, totalSpent, totalRecurringSpent, largestExpense, dailyBurnRate, projectedMonthEnd) {
            const container = document.getElementById('smart-insights-grid');
            const income = getBudgetIncome(currentData);

            let topSection = null;
            let topAmount = 0;
            currentData.sections.forEach(sec => {
                const s = sec.items.reduce((acc, i) => acc + (Number(i.amount) || 0), 0);
                if (s > topAmount) {
                    topAmount = s;
                    topSection = sec.name;
                }
            });

            const sharePct = totalSpent > 0 ? ((topAmount / totalSpent) * 100).toFixed(1) : 0;
            const fixedRatio = income > 0 ? Math.round((totalRecurringSpent / income) * 100) : 0;

            container.innerHTML = `
                <div class="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-100">
                    <div class="text-[11px] font-bold uppercase tracking-wider text-indigo-600 mb-1">Top Spending Category</div>
                    <div class="font-display font-bold text-sm text-slate-900 truncate">
                        ${topSection ? `${topSection} (${formatINR(topAmount)})` : 'No spending yet'}
                    </div>
                    <p class="text-xs text-slate-600 mt-1">
                        ${topSection ? `Represents ${sharePct}% of total expenses this month.` : 'Log items to see category concentration.'}
                    </p>
                </div>

                <div class="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-100">
                    <div class="text-[11px] font-bold uppercase tracking-wider text-emerald-700 mb-1">Month-End Projection</div>
                    <div class="font-display font-bold text-sm text-slate-900">
                        Est. ${formatINR(projectedMonthEnd)} total spend
                    </div>
                    <p class="text-xs text-slate-600 mt-1">
                        At your current burn velocity of ${formatINR(dailyBurnRate)}/day.
                    </p>
                </div>

                <div class="p-4 rounded-2xl bg-purple-50/70 border border-purple-100">
                    <div class="text-[11px] font-bold uppercase tracking-wider text-purple-700 mb-1">Fixed / Recurring Burden</div>
                    <div class="font-display font-bold text-sm text-slate-900">
                        ${fixedRatio}% of monthly income
                    </div>
                    <p class="text-xs text-slate-600 mt-1">
                        ${formatINR(totalRecurringSpent)} locked into recurring commitments.
                    </p>
                </div>

                <div class="p-4 rounded-2xl bg-amber-50/70 border border-amber-100">
                    <div class="text-[11px] font-bold uppercase tracking-wider text-amber-700 mb-1">Largest Single Outflow</div>
                    <div class="font-display font-bold text-sm text-slate-900 truncate">
                        ${largestExpense.amount > 0 ? `${largestExpense.name}` : 'None recorded'}
                    </div>
                    <p class="text-xs text-slate-600 mt-1">
                        ${largestExpense.amount > 0 ? `Single transaction of ${formatINR(largestExpense.amount)}.` : 'No transactions logged yet.'}
                    </p>
                </div>
            `;
        }

        function renderDashboardCharts(sections, prevSections, totalSpent) {
            const chartTheme = getChartTheme();
            // 1. PIE CHART WITH DIRECT PERCENTAGES ON SLICES
            const ctxPie = document.getElementById('chart-category-pie').getContext('2d');
            if (pieChartInstance) pieChartInstance.destroy();

            const groupedCurr = {};
            const colorMap = {};
            sections.forEach(sec => {
                const spent = sec.items.reduce((s, i) => s + (Number(i.amount) || 0), 0);
                groupedCurr[sec.name] = (groupedCurr[sec.name] || 0) + spent;
                if (!colorMap[sec.name]) colorMap[sec.name] = sec.color || '#6366f1';
            });

            const labels = Object.keys(groupedCurr).filter(k => groupedCurr[k] > 0);
            const values = labels.map(l => groupedCurr[l]);
            const colors = labels.map(l => colorMap[l]);
            const hasData = values.length > 0 && totalSpent > 0;

            pieChartInstance = new Chart(ctxPie, {
                type: 'pie',
                data: {
                    labels: hasData ? labels : ['No Expenses Logged'],
                    datasets: [{
                        data: hasData ? values : [1],
                        backgroundColor: hasData ? colors : ['#e2e8f0'],
                        borderWidth: 2,
                        borderColor: '#ffffff'
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: {
                            position: 'bottom',
                            labels: {
                                color: chartTheme.text,
                                boxWidth: 11,
                                font: { size: 11, family: 'Inter', weight: '600' },
                                generateLabels: (chart) => {
                                    const ds = chart.data.datasets[0];
                                    return chart.data.labels.map((lbl, i) => {
                                        const val = ds.data[i];
                                        const pct = hasData ? ((val / totalSpent) * 100).toFixed(1) + '%' : '0%';
                                        return {
                                            text: hasData ? `${lbl} (${pct})` : lbl,
                                            fillStyle: ds.backgroundColor[i],
                                            strokeStyle: '#fff',
                                            lineWidth: 1,
                                            hidden: false,
                                            index: i
                                        };
                                    });
                                }
                            }
                        },
                        tooltip: {
                            callbacks: {
                                label: (ctx) => {
                                    if (!hasData) return ' No spending logged';
                                    const pct = ((ctx.raw / totalSpent) * 100).toFixed(1);
                                    return ` ${ctx.label}: ${formatINR(ctx.raw)} (${pct}%)`;
                                }
                            }
                        },
                        datalabels: {
                            display: hasData,
                            color: '#ffffff',
                            font: {
                                weight: 'bold',
                                size: 11,
                                family: 'Plus Jakarta Sans'
                            },
                            textShadowColor: 'rgba(15, 23, 42, 0.55)',
                            textShadowBlur: 4,
                            formatter: (value) => {
                                const pct = (value / totalSpent) * 100;
                                return pct >= 4 ? pct.toFixed(1) + '%' : '';
                            }
                        }
                    }
                }
            });

            // 2. BAR CHART (Month-over-Month Comparison)
            const ctxBar = document.getElementById('chart-mom-bar').getContext('2d');
            if (momBarChartInstance) momBarChartInstance.destroy();

            const groupedPrev = {};
            prevSections.forEach(sec => {
                const spent = sec.items.reduce((s, i) => s + (Number(i.amount) || 0), 0);
                groupedPrev[sec.name] = (groupedPrev[sec.name] || 0) + spent;
            });

            const allCategories = Array.from(new Set([...Object.keys(groupedCurr), ...Object.keys(groupedPrev)]));
            const currSeries = allCategories.map(cat => groupedCurr[cat] || 0);
            const prevSeries = allCategories.map(cat => groupedPrev[cat] || 0);

            momBarChartInstance = new Chart(ctxBar, {
                type: 'bar',
                data: {
                    labels: allCategories.length ? allCategories : ['No Categories'],
                    datasets: [
                        {
                            label: formatMonthLabel(getPreviousMonthKey(appState.selectedMonth)).replace(' (Current)', ''),
                            data: allCategories.length ? prevSeries : [0],
                            backgroundColor: '#cbd5e1',
                            borderRadius: 6
                        },
                        {
                            label: formatMonthLabel(appState.selectedMonth).replace(' (Current)', ''),
                            data: allCategories.length ? currSeries : [0],
                            backgroundColor: '#4f46e5',
                            borderRadius: 6
                        }
                    ]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    scales: {
                        y: {
                            beginAtZero: true,
                            ticks: {
                                callback: (v) => '₹' + v.toLocaleString('en-IN'),
                                font: { size: 10 },
                                color: chartTheme.text
                            },
                            grid: { color: chartTheme.grid }
                        },
                        x: {
                            ticks: { font: { size: 11 }, color: chartTheme.text },
                            grid: { display: false }
                        }
                    },
                    plugins: {
                        datalabels: { display: false },
                        legend: {
                            position: 'bottom',
                            labels: { boxWidth: 10, font: { size: 11 }, color: chartTheme.text }
                        },
                        tooltip: {
                            callbacks: {
                                label: (ctx) => ` ${ctx.dataset.label}: ${formatINR(ctx.raw)}`
                            }
                        }
                    }
                }
            });
        }

        function render503020Benchmark(sections, income, unspentSurplus) {
            const container = document.getElementById('rule-503020-container');
            let needsTotal = 0;
            let wantsTotal = 0;
            let savingsBucketTotal = Math.max(0, unspentSurplus);

            sections.forEach(sec => {
                const spent = sec.items.reduce((s, i) => s + (Number(i.amount) || 0), 0);
                if (sec.bucket === 'Needs') needsTotal += spent;
                else if (sec.bucket === 'Savings') savingsBucketTotal += spent;
                else wantsTotal += spent;
            });

            const safeIncome = income > 0 ? income : 1;
            const needsPct = income > 0 ? Math.round((needsTotal / safeIncome) * 100) : 0;
            const wantsPct = income > 0 ? Math.round((wantsTotal / safeIncome) * 100) : 0;
            const savingsPct = income > 0 ? Math.round((savingsBucketTotal / safeIncome) * 100) : 0;

            const rows = [
                {
                    label: 'Needs (Essentials)',
                    targetPct: 50,
                    actualPct: needsPct,
                    amount: needsTotal,
                    color: needsPct > 55 ? 'bg-rose-500' : 'bg-indigo-600',
                    status: needsPct <= 50 ? 'On Target' : 'Above 50%'
                },
                {
                    label: 'Wants (Lifestyle)',
                    targetPct: 30,
                    actualPct: wantsPct,
                    amount: wantsTotal,
                    color: wantsPct > 35 ? 'bg-orange-500' : 'bg-pink-500',
                    status: wantsPct <= 30 ? 'On Target' : 'Above 30%'
                },
                {
                    label: 'Savings & Surplus',
                    targetPct: 20,
                    actualPct: savingsPct,
                    amount: savingsBucketTotal,
                    color: savingsPct >= 20 ? 'bg-emerald-500' : 'bg-amber-500',
                    status: savingsPct >= 20 ? 'Healthy' : 'Below 20%'
                }
            ];

            container.innerHTML = rows.map(r => `
                <div class="p-3 rounded-xl bg-white border border-slate-200/80">
                    <div class="flex items-center justify-between text-xs mb-1">
                        <span class="font-bold text-slate-800">${r.label} <span class="text-slate-400 font-normal">(Ideal ${r.targetPct}%)</span></span>
                        <span class="font-display font-extrabold text-slate-900">${r.actualPct}% <span class="text-slate-400 font-normal">(${formatINR(r.amount)})</span></span>
                    </div>
                    <div class="w-full h-2 bg-slate-100 rounded-full overflow-hidden relative">
                        <div class="${r.color} h-full rounded-full transition-all duration-300" style="width: ${Math.min(100, r.actualPct)}%"></div>
                    </div>
                    <div class="flex justify-between text-[10px] font-semibold mt-1 text-slate-500">
                        <span>Target: ${formatINR(Math.round((r.targetPct / 100) * income))}</span>
                        <span>${r.status}</span>
                    </div>
                </div>
            `).join('');
        }

        function renderPlannedVsActualVariance(sections, monthlyIncome, isAll) {
            const list = document.getElementById('planned-vs-actual-list');
            if (sections.length === 0) {
                list.innerHTML = `<div class="py-8 text-center text-xs text-slate-400">Add categories and set % allocations to compare planned vs. actual spending.</div>`;
                return;
            }

            list.innerHTML = sections.map(sec => {
                const actual = sec.items.reduce((s, i) => s + (Number(i.amount) || 0), 0);
                const baseInc = isAll ? (Number(sec.accountIncome) || 0) : monthlyIncome;
                const allocPct = Number(sec.allocPercent) || 0;
                const planned = Math.round((allocPct / 100) * baseInc);
                const actualPctOfInc = baseInc > 0 ? ((actual / baseInc) * 100).toFixed(1) : '0.0';
                const variance = planned - actual; // positive = under budget, negative = over budget

                const badgeHtml = planned === 0
                    ? `<span class="text-[11px] font-semibold text-slate-400">No % cap</span>`
                    : variance >= 0
                    ? `<span class="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">+${formatINR(variance)} under</span>`
                    : `<span class="text-[11px] font-bold text-red-700 bg-red-50 px-2 py-0.5 rounded-full">${formatINR(Math.abs(variance))} over</span>`;

                return `
                    <div class="p-3 rounded-xl bg-white border border-slate-200/80 flex items-center justify-between gap-3">
                        <div class="min-w-0">
                            <div class="flex items-center gap-2">
                                <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background-color: ${sec.color || '#6366f1'}"></span>
                                <span class="text-xs font-bold text-slate-900 truncate">${sec.name}</span>
                            </div>
                            <div class="text-[11px] text-slate-500 mt-0.5">
                                Planned: <strong>${allocPct}%</strong> (${formatINR(planned)}) • Actual: <strong>${actualPctOfInc}%</strong> (${formatINR(actual)})
                            </div>
                        </div>
                        <div class="shrink-0">${badgeHtml}</div>
                    </div>
                `;
            }).join('');
        }

        function renderCashflowTrendChart() {
            const chartTheme = getChartTheme();
            const ctx = document.getElementById('chart-cashflow-trend').getContext('2d');
            if (trendChartInstance) trendChartInstance.destroy();

            const months = getAvailableMonthsList();
            const isAll = appState.selectedAccountId === 'ALL';

            const labels = months.map(m => formatMonthLabel(m).replace(' (Current)', ''));
            const incomeSeries = [];
            const spentSeries = [];
            const savingsSeries = [];

            months.forEach(m => {
                const data = isAll
                    ? getAggregatedBudgetForMonth(m)
                    : getBudgetForAccountAndMonth(appState.selectedAccountId, m);
                const inc = getBudgetIncome(data);
                const sp = data.sections.reduce((s, sec) => s + sec.items.reduce((a, i) => a + (Number(i.amount) || 0), 0), 0);
                incomeSeries.push(inc);
                spentSeries.push(sp);
                savingsSeries.push(Math.max(0, inc - sp));
            });

            trendChartInstance = new Chart(ctx, {
                type: 'line',
                data: {
                    labels,
                    datasets: [
                        {
                            label: 'Monthly Income (₹)',
                            data: incomeSeries,
                            borderColor: '#4f46e5',
                            backgroundColor: 'rgba(79, 70, 229, 0.08)',
                            borderWidth: 2.5,
                            tension: 0.3,
                            fill: true
                        },
                        {
                            label: 'Total Spent (₹)',
                            data: spentSeries,
                            borderColor: '#f43f5e',
                            backgroundColor: 'rgba(244, 63, 94, 0.08)',
                            borderWidth: 2.5,
                            tension: 0.3,
                            fill: true
                        },
                        {
                            label: 'Net Surplus (₹)',
                            data: savingsSeries,
                            borderColor: '#10b981',
                            borderDash: [5, 5],
                            borderWidth: 2,
                            tension: 0.3,
                            fill: false
                        }
                    ]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    scales: {
                        y: {
                            beginAtZero: true,
                            ticks: {
                                callback: (v) => '₹' + v.toLocaleString('en-IN'),
                                font: { size: 10 },
                                color: chartTheme.text
                            },
                            grid: { color: chartTheme.grid }
                        },
                        x: {
                            ticks: { font: { size: 11 }, color: chartTheme.text },
                            grid: { display: false }
                        }
                    },
                    plugins: {
                        datalabels: { display: false },
                        legend: {
                            position: 'bottom',
                            labels: { boxWidth: 12, font: { size: 11 }, color: chartTheme.text }
                        },
                        tooltip: {
                            callbacks: {
                                label: (c) => ` ${c.dataset.label}: ${formatINR(c.raw)}`
                            }
                        }
                    }
                }
            });
        }

        // -------------------- PER-MONTH PERCENTAGE ALLOCATION SETTINGS HANDLERS --------------------
        function openAllocationSettingsModal() {
            if (appState.selectedAccountId === 'ALL') return;
            const ym = appState.selectedMonth;
            const b = getBudgetForAccountAndMonth(appState.selectedAccountId, ym);
            const acc = appState.accounts.find(a => a.id === appState.selectedAccountId);

            document.getElementById('alloc-modal-subtitle').textContent =
                `${acc.name} • ${formatMonthLabel(ym)} — Set target % of income per category (inherits previous month's settings by default).`;
            document.getElementById('alloc-modal-income').textContent = formatINR(getBudgetIncome(b));

            renderAllocationModalRows(b);
            openModal('modal-allocation-settings');
        }

        function renderAllocationModalRows(budgetObj) {
            const container = document.getElementById('alloc-rows-container');
            const income = getBudgetIncome(budgetObj);

            if (budgetObj.sections.length === 0) {
                container.innerHTML = `
                    <div class="p-6 text-center text-xs text-slate-500 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                        No categories created yet for this month. Add custom categories first, then allocate % of your income to each!
                    </div>
                `;
                updateAllocationLiveSummary(income);
                return;
            }

            container.innerHTML = budgetObj.sections.map(sec => {
                const pct = Number(sec.allocPercent) || 0;
                const rupeeVal = Math.round((pct / 100) * income);
                return `
                    <div class="p-3.5 rounded-2xl bg-white border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div class="flex items-center gap-2.5 min-w-0">
                            <span class="w-3.5 h-3.5 rounded-full shrink-0" style="background-color: ${sec.color || '#6366f1'}"></span>
                            <div class="min-w-0">
                                <div class="text-sm font-bold text-slate-900 truncate">${sec.name}</div>
                                <div class="text-[11px] text-slate-500">50/30/20 Bucket: ${sec.bucket || 'Wants'}</div>
                            </div>
                        </div>
                        <div class="flex items-center gap-3 shrink-0">
                            <div class="text-right">
                                <div id="alloc-rupee-preview-${sec.id}" class="font-display font-bold text-sm text-slate-900">${formatINR(rupeeVal)}</div>
                                <div class="text-[10px] text-slate-400">Target limit</div>
                            </div>
                            <div class="relative w-24">
                                <input
                                    type="number"
                                    min="0"
                                    max="100"
                                    step="0.5"
                                    data-sec-id="${sec.id}"
                                    value="${pct}"
                                    oninput="handleAllocationInputLive(this, ${income})"
                                    class="alloc-pct-input w-full pl-3 pr-7 py-2 rounded-xl border border-slate-300 text-sm font-bold text-right text-indigo-700 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                                >
                                <span class="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">%</span>
                            </div>
                        </div>
                    </div>
                `;
            }).join('');

            updateAllocationLiveSummary(income);
        }

        function handleAllocationInputLive(inputEl, income) {
            const secId = inputEl.getAttribute('data-sec-id');
            const pct = Math.max(0, Number(inputEl.value) || 0);
            const rupeePreview = document.getElementById(`alloc-rupee-preview-${secId}`);
            if (rupeePreview) {
                rupeePreview.textContent = formatINR(Math.round((pct / 100) * income));
            }
            updateAllocationLiveSummary(income);
        }

        function updateAllocationLiveSummary(income) {
            const inputs = document.querySelectorAll('.alloc-pct-input');
            let totalPct = 0;
            inputs.forEach(inp => {
                totalPct += Math.max(0, Number(inp.value) || 0);
            });

            const totalRupees = Math.round((totalPct / 100) * income);
            const unallocatedPct = Math.round((100 - totalPct) * 10) / 10;

            const pctBadge = document.getElementById('alloc-total-pct-badge');
            const unallocBadge = document.getElementById('alloc-unallocated-badge');
            const bar = document.getElementById('alloc-summary-bar');

            pctBadge.textContent = `Allocated: ${totalPct}% (${formatINR(totalRupees)})`;
            bar.style.width = `${Math.min(100, totalPct)}%`;

            if (totalPct > 100) {
                pctBadge.className = 'font-bold text-red-600';
                unallocBadge.textContent = `Over-allocated by ${Math.abs(unallocatedPct)}%`;
                unallocBadge.className = 'font-bold text-red-600';
                bar.className = 'h-full bg-red-600 rounded-full transition-all duration-200';
            } else {
                pctBadge.className = 'font-bold text-indigo-700';
                unallocBadge.textContent = `Unallocated Buffer: ${unallocatedPct}%`;
                unallocBadge.className = 'font-semibold text-emerald-700';
                bar.className = 'h-full bg-indigo-600 rounded-full transition-all duration-200';
            }
        }

        function resetAllocationsToPreviousMonth() {
            const prior = findMostRecentPriorBudget(appState.selectedAccountId, appState.selectedMonth);
            if (!prior) {
                showToast('No previous month % settings found to inherit.', 'warning');
                return;
            }
            const curr = getBudgetForAccountAndMonth(appState.selectedAccountId, appState.selectedMonth);
            curr.sections.forEach(sec => {
                const match = prior.sections.find(p => p.name.toLowerCase() === sec.name.toLowerCase());
                if (match) {
                    sec.allocPercent = Number(match.allocPercent) || 0;
                }
            });
            renderAllocationModalRows(curr);
            showToast('Applied previous month’s category % allocations.');
        }

        function handleSaveAllocationSettings(e) {
            e.preventDefault();
            const b = getBudgetForAccountAndMonth(appState.selectedAccountId, appState.selectedMonth);
            const inputs = document.querySelectorAll('.alloc-pct-input');
            inputs.forEach(inp => {
                const secId = inp.getAttribute('data-sec-id');
                const sec = b.sections.find(s => s.id === secId);
                if (sec) {
                    sec.allocPercent = Math.max(0, Number(inp.value) || 0);
                }
            });
            saveState();
            closeModal('modal-allocation-settings');
            renderDashboard();
            showToast(`Saved % budget settings for ${formatMonthLabel(appState.selectedMonth)}.`);
        }

        // -------------------- DASHBOARD CRUD & AUTOMATION HANDLERS --------------------
        function openEditIncomeModal() {
            if (appState.selectedAccountId === 'ALL') return;
            const b = getBudgetForAccountAndMonth(appState.selectedAccountId, appState.selectedMonth);
            const acc = appState.accounts.find(a => a.id === appState.selectedAccountId);
            document.getElementById('edit-income-label').textContent = `${acc.name} — ${formatMonthLabel(appState.selectedMonth)} Regular Monthly Income (₹)`;
            document.getElementById('edit-income-input').value = b.income;
            openModal('modal-edit-income');
        }

        function handleUpdateIncome(e) {
            e.preventDefault();
            const val = Number(document.getElementById('edit-income-input').value) || 0;
            const b = getBudgetForAccountAndMonth(appState.selectedAccountId, appState.selectedMonth);
            b.income = val;
            saveState();
            closeModal('modal-edit-income');
            renderDashboard();
            showToast(`Updated regular monthly income to ${formatINR(val)}`);
        }

        function openAddIncomeModal() {
            if (appState.selectedAccountId === 'ALL') return;
            editingIncomeEntry = null;
            document.getElementById('income-entry-modal-title').textContent = 'Add Additional Income';
            document.getElementById('income-entry-submit').textContent = 'Save Income';
            const today = new Date().toISOString().slice(0, 10);
            const defaultDate = appState.selectedMonth === getSystemCurrentMonth()
                ? today
                : `${appState.selectedMonth}-01`;
            document.getElementById('income-entry-source').value = '';
            document.getElementById('income-entry-amount').value = '';
            document.getElementById('income-entry-date').value = defaultDate;
            document.getElementById('income-entry-date').max = today;
            document.getElementById('income-entry-note').value = '';
            openModal('modal-add-income');
        }

        function openEditIncomeEntryModal(accountId, month, entryId) {
            const budget = getBudgetForAccountAndMonth(accountId, month);
            const entry = (budget.incomeEntries || []).find(item => item.id === entryId);
            if (!entry) {
                showToast('Could not find that additional income entry.', 'error');
                return;
            }

            editingIncomeEntry = { accountId, month, id: entryId };
            document.getElementById('income-entry-modal-title').textContent = 'Edit Additional Income';
            document.getElementById('income-entry-submit').textContent = 'Save Changes';
            document.getElementById('income-entry-source').value = entry.source;
            document.getElementById('income-entry-amount').value = entry.amount;
            document.getElementById('income-entry-date').value = entry.date;
            document.getElementById('income-entry-date').max = new Date().toISOString().slice(0, 10);
            document.getElementById('income-entry-note').value = entry.note || '';
            openModal('modal-add-income');
        }

        function handleAddIncome(e) {
            e.preventDefault();
            const targetAccountId = editingIncomeEntry?.accountId || appState.selectedAccountId;
            if (targetAccountId === 'ALL') return;

            const source = document.getElementById('income-entry-source').value.trim();
            const amount = Number(document.getElementById('income-entry-amount').value);
            const date = document.getElementById('income-entry-date').value;
            const note = document.getElementById('income-entry-note').value.trim();
            const today = new Date().toISOString().slice(0, 10);
            const month = date.slice(0, 7);
            if (!source || !Number.isFinite(amount) || amount <= 0 || !date
                || date > today || !getAvailableMonthsList().includes(month)) {
                showToast('Enter a valid source, positive amount, and date in a tracked month.', 'error');
                return;
            }

            const updatedEntry = {
                id: editingIncomeEntry?.id || `income_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                source,
                amount,
                date,
                note
            };
            if (editingIncomeEntry) {
                const oldBudget = getBudgetForAccountAndMonth(editingIncomeEntry.accountId, editingIncomeEntry.month);
                oldBudget.incomeEntries = Array.isArray(oldBudget.incomeEntries) ? oldBudget.incomeEntries : [];
                const oldIndex = oldBudget.incomeEntries.findIndex(entry => entry.id === editingIncomeEntry.id);
                if (oldIndex === -1) {
                    showToast('Could not find that additional income entry.', 'error');
                    return;
                }
                if (editingIncomeEntry.month === month) {
                    oldBudget.incomeEntries[oldIndex] = updatedEntry;
                } else {
                    oldBudget.incomeEntries.splice(oldIndex, 1);
                    const newBudget = getBudgetForAccountAndMonth(targetAccountId, month);
                    newBudget.incomeEntries = Array.isArray(newBudget.incomeEntries) ? newBudget.incomeEntries : [];
                    newBudget.incomeEntries.push(updatedEntry);
                }
            } else {
                const budget = getBudgetForAccountAndMonth(targetAccountId, month);
                budget.incomeEntries = Array.isArray(budget.incomeEntries) ? budget.incomeEntries : [];
                budget.incomeEntries.push(updatedEntry);
            }

            const wasEditing = Boolean(editingIncomeEntry);
            editingIncomeEntry = null;
            saveState();
            closeModal('modal-add-income');
            renderDashboard();
            showToast(wasEditing
                ? `Updated additional income from ${source}.`
                : `Added ${formatINR(amount)} income from ${source}.`);
        }

        function deleteIncomeEntry(accountId, month, entryId) {
            customConfirm('Delete Additional Income?', 'This income entry will be removed from the selected month.', () => {
                const budget = getBudgetForAccountAndMonth(accountId, month);
                const entries = Array.isArray(budget.incomeEntries) ? budget.incomeEntries : [];
                const remainingEntries = entries.filter(entry => entry.id !== entryId);
                if (remainingEntries.length === entries.length) {
                    showToast('Could not find that additional income entry.', 'error');
                    return;
                }
                budget.incomeEntries = remainingEntries;
                saveState();
                renderDashboard();
                showToast('Additional income removed.');
            });
        }

        function copyRecurringFromPreviousMonth() {
            if (appState.selectedAccountId === 'ALL') {
                showToast('Select a specific account first to copy recurring expenses.', 'warning');
                return;
            }
            const prevYm = getPreviousMonthKey(appState.selectedMonth);
            const prevBudget = appState.budgets[`${appState.selectedAccountId}_${prevYm}`];
            if (!prevBudget || prevBudget.sections.length === 0) {
                showToast(`No data found for ${formatMonthLabel(prevYm)} to copy from.`, 'warning');
                return;
            }

            const currBudget = getBudgetForAccountAndMonth(appState.selectedAccountId, appState.selectedMonth);
            let copiedCount = 0;

            prevBudget.sections.forEach(prevSec => {
                const recurringItems = prevSec.items.filter(i => i.recurring);
                if (recurringItems.length === 0) return;

                let targetSec = currBudget.sections.find(s => s.name.toLowerCase() === prevSec.name.toLowerCase());
                if (!targetSec) {
                    targetSec = {
                        id: 'sec_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
                        name: prevSec.name,
                        allocPercent: prevSec.allocPercent || 0,
                        bucket: prevSec.bucket || 'Wants',
                        color: prevSec.color,
                        items: []
                    };
                    currBudget.sections.push(targetSec);
                }

                recurringItems.forEach(rItem => {
                    const alreadyExists = targetSec.items.some(existing => existing.name.toLowerCase() === rItem.name.toLowerCase());
                    if (!alreadyExists) {
                        targetSec.items.push({
                            ...rItem,
                            id: 'it_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
                            date: `${appState.selectedMonth}-05`
                        });
                        copiedCount++;
                    }
                });
            });

            saveState();
            renderDashboard();
            if (copiedCount > 0) {
                showToast(`Copied ${copiedCount} recurring expense(s) from ${formatMonthLabel(prevYm)}.`);
            } else {
                showToast('All recurring expenses from last month are already present.');
            }
        }

        function handleCreateSection(e) {
            e.preventDefault();
            if (appState.selectedAccountId === 'ALL') return;
            const name = document.getElementById('new-section-name').value.trim();
            const allocPercent = Number(document.getElementById('new-section-percent').value) || 0;
            const bucket = document.getElementById('new-section-bucket').value;
            const color = document.getElementById('new-section-color').value;

            const b = getBudgetForAccountAndMonth(appState.selectedAccountId, appState.selectedMonth);
            b.sections.push({
                id: 'sec_' + Date.now(),
                name,
                allocPercent,
                bucket,
                color,
                items: []
            });

            saveState();
            closeModal('modal-new-section');
            document.getElementById('new-section-name').value = '';
            document.getElementById('new-section-percent').value = '10';
            renderDashboard();
            showToast(`Added "${name}" (${allocPercent}% of income cap)`);
        }

        function deleteSection(sectionId) {
            customConfirm('Delete Expense Category?', 'This will remove the category and all expenses inside it for this month.', () => {
                const b = getBudgetForAccountAndMonth(appState.selectedAccountId, appState.selectedMonth);
                const section = b.sections.find(s => s.id === sectionId);
                section?.items.forEach(item => syncGoalContribution(item, null));
                b.sections = b.sections.filter(s => s.id !== sectionId);
                saveState();
                renderDashboard();
                showToast('Category deleted.');
            });
        }

        function openAddExpenseModal(sectionId) {
            document.getElementById('modal-expense-title').textContent = 'Add Expense Item';
            document.getElementById('expense-section-id').value = sectionId;
            document.getElementById('expense-item-id').value = '';
            document.getElementById('expense-name').value = '';
            document.getElementById('expense-amount').value = '';
            document.getElementById('expense-date').value = `${appState.selectedMonth}-15`;
            document.getElementById('expense-recurring').checked = false;
            document.getElementById('expense-tax').checked = appState.selectedAccountId === 'acc_business';
            openModal('modal-expense-item');
        }

        function openEditExpenseModal(sectionId, itemId) {
            const b = getBudgetForAccountAndMonth(appState.selectedAccountId, appState.selectedMonth);
            const sec = b.sections.find(s => s.id === sectionId);
            const item = sec ? sec.items.find(i => i.id === itemId) : null;
            if (!item) return;

            document.getElementById('modal-expense-title').textContent = 'Edit Expense Item';
            document.getElementById('expense-section-id').value = sectionId;
            document.getElementById('expense-item-id').value = itemId;
            document.getElementById('expense-name').value = item.name;
            document.getElementById('expense-amount').value = item.amount;
            document.getElementById('expense-date').value = item.date || `${appState.selectedMonth}-15`;
            document.getElementById('expense-recurring').checked = !!item.recurring;
            document.getElementById('expense-tax').checked = !!item.taxDeductible;
            openModal('modal-expense-item');
        }

        function syncGoalContribution(expense, nextAmount) {
            if (!expense.goalContributionId || !expense.goalAccountId || !expense.goalId) return;

            const goalSections = appState.goalSections[expense.goalAccountId] || [];
            const goal = goalSections
                .flatMap(section => section.items)
                .find(item => item.id === expense.goalId);
            if (!goal || !Array.isArray(goal.history)) return;

            const historyIndex = goal.history.findIndex(entry => entry.transactionId === expense.goalContributionId);
            if (historyIndex === -1) return;

            const historyEntry = goal.history[historyIndex];
            if (nextAmount === null) {
                goal.savedAmount = Math.max(0, (Number(goal.savedAmount) || 0) - (Number(historyEntry.amount) || 0));
                goal.history.splice(historyIndex, 1);
                return;
            }

            const amountDelta = nextAmount - (Number(historyEntry.amount) || 0);
            goal.savedAmount = Math.max(0, (Number(goal.savedAmount) || 0) + amountDelta);
            historyEntry.amount = nextAmount;
        }

        function handleSaveExpenseItem(e) {
            e.preventDefault();
            const sectionId = document.getElementById('expense-section-id').value;
            const itemId = document.getElementById('expense-item-id').value;
            const name = document.getElementById('expense-name').value.trim();
            const amount = Number(document.getElementById('expense-amount').value) || 0;
            const date = document.getElementById('expense-date').value;
            const recurring = document.getElementById('expense-recurring').checked;
            const taxDeductible = document.getElementById('expense-tax').checked;

            const b = getBudgetForAccountAndMonth(appState.selectedAccountId, appState.selectedMonth);
            const sec = b.sections.find(s => s.id === sectionId);
            if (!sec) return;

            if (itemId) {
                const idx = sec.items.findIndex(i => i.id === itemId);
                if (idx !== -1) {
                    const existingItem = sec.items[idx];
                    syncGoalContribution(existingItem, amount);
                    sec.items[idx] = { ...existingItem, id: itemId, name, amount, date, recurring, taxDeductible };
                }
            } else {
                sec.items.push({
                    id: 'it_' + Date.now(),
                    name,
                    amount,
                    date,
                    recurring,
                    taxDeductible
                });
            }

            saveState();
            closeModal('modal-expense-item');
            renderDashboard();
            showToast(itemId ? 'Expense updated.' : `Logged ${formatINR(amount)} for ${name}`);
        }

        function deleteExpenseItem(sectionId, itemId) {
            const b = getBudgetForAccountAndMonth(appState.selectedAccountId, appState.selectedMonth);
            const sec = b.sections.find(s => s.id === sectionId);
            if (!sec) return;
            const item = sec.items.find(entry => entry.id === itemId);
            if (item) syncGoalContribution(item, null);
            sec.items = sec.items.filter(i => i.id !== itemId);
            saveState();
            renderDashboard();
            showToast('Expense removed.');
        }

        function openSweepSurplusModal() {
            const isAll = appState.selectedAccountId === 'ALL';
            const targetAccId = isAll ? appState.accounts[0].id : appState.selectedAccountId;
            const b = getBudgetForAccountAndMonth(targetAccId, appState.selectedMonth);
            const spent = b.sections.reduce((sum, s) => sum + s.items.reduce((a, i) => a + Number(i.amount), 0), 0);
            const surplus = Math.max(0, getBudgetIncome(b) - spent);

            const gSecs = appState.goalSections[targetAccId] || [];
            const activeGoals = [];
            gSecs.forEach(gs => {
                gs.items.forEach(g => {
                    if (!g.purchased && g.savedAmount < g.targetAmount) {
                        activeGoals.push({ ...g, sectionName: gs.name, accountId: targetAccId });
                    }
                });
            });

            if (activeGoals.length === 0) {
                showToast('No incomplete wishlist goals found for this account. Create a goal first!', 'warning');
                return;
            }

            document.getElementById('sweep-available-display').textContent = formatINR(surplus);
            const select = document.getElementById('sweep-goal-select');
            select.innerHTML = activeGoals.map(g => `
                <option value="${g.accountId}::${g.id}">${g.name} (Need ${formatINR(g.targetAmount - g.savedAmount)} more)</option>
            `).join('');

            document.getElementById('sweep-amount-input').value = Math.min(surplus, activeGoals[0].targetAmount - activeGoals[0].savedAmount) || 500;
            openModal('modal-sweep-surplus');
        }

        function handleSweepSurplus(e) {
            e.preventDefault();
            const val = document.getElementById('sweep-goal-select').value;
            const [accId, goalId] = val.split('::');
            const amount = Number(document.getElementById('sweep-amount-input').value) || 0;
            if (amount <= 0) return;

            const budget = getBudgetForAccountAndMonth(accId, appState.selectedMonth);
            const spent = budget.sections.reduce((sum, section) => (
                sum + section.items.reduce((total, item) => total + (Number(item.amount) || 0), 0)
            ), 0);
            const availableSurplus = Math.max(0, getBudgetIncome(budget) - spent);
            if (amount > availableSurplus) {
                showToast(`Amount exceeds the available surplus of ${formatINR(availableSurplus)}.`, 'error');
                return;
            }

            const gSecs = appState.goalSections[accId] || [];
            for (const gs of gSecs) {
                const goal = gs.items.find(g => g.id === goalId);
                if (goal) {
                    recordGoalContribution(accId, goal, amount, `Swept from ${formatMonthLabel(appState.selectedMonth)} surplus`);
                    saveState();
                    closeModal('modal-sweep-surplus');
                    renderAll();
                    showToast(`Transferred ${formatINR(amount)} toward "${goal.name}"!`);
                    return;
                }
            }
        }

        function exportMonthlyCSV() {
            const isAll = appState.selectedAccountId === 'ALL';
            const ym = appState.selectedMonth;
            const data = isAll ? getAggregatedBudgetForMonth(ym) : getBudgetForAccountAndMonth(appState.selectedAccountId, ym);
            const accName = isAll ? 'All_Accounts' : (appState.accounts.find(a => a.id === appState.selectedAccountId)?.name || 'Account');

            let csv = 'Month,Account,Record_Type,Category,Allocated_Pct,Bucket,Item,Amount_INR,Date,Recurring,Tax_Deductible,Details\n';
            (data.incomeEntries || []).forEach(entry => {
                csv += `"${ym}","${entry.accountName || accName}","Additional Income","Income",,"","${String(entry.source || '').replace(/"/g, '""')}",${Number(entry.amount) || 0},"${entry.date || ''}",,, "${String(entry.note || '').replace(/"/g, '""')}"\n`;
            });
            data.sections.forEach(sec => {
                sec.items.forEach(item => {
                    const rowAcc = sec.accountName || accName;
                    csv += `"${ym}","${rowAcc}","Expense","${sec.name}",${sec.allocPercent || 0},"${sec.bucket || 'Wants'}","${item.name.replace(/"/g, '""')}",${item.amount},"${item.date || ''}",${item.recurring ? 'Yes' : 'No'},${item.taxDeductible ? 'Yes' : 'No'},""\n`;
                });
            });

            const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `Pockit_${accName.replace(/\s+/g, '_')}_${ym}.csv`;
            a.click();
            URL.revokeObjectURL(url);
            showToast('Pockit monthly ledger exported to CSV.');
        }

        // -------------------- GOALS VIEW RENDERING & LOGIC --------------------
        function getGoalSectionsForCurrentSelection() {
            if (appState.selectedAccountId === 'ALL') {
                const combined = [];
                appState.accounts.forEach(acc => {
                    const list = appState.goalSections[acc.id] || [];
                    list.forEach(gs => {
                        combined.push({ ...gs, accountId: acc.id, accountName: acc.name });
                    });
                });
                return combined;
            } else {
                const acc = appState.accounts.find(a => a.id === appState.selectedAccountId);
                return (appState.goalSections[appState.selectedAccountId] || []).map(gs => ({
                    ...gs,
                    accountId: appState.selectedAccountId,
                    accountName: acc ? acc.name : ''
                }));
            }
        }

        function renderGoalsView() {
            const isAll = appState.selectedAccountId === 'ALL';
            const btnAddGSec = document.getElementById('btn-add-goal-section');
            const btnAddGItem = document.getElementById('btn-add-goal-item');
            if (isAll) {
                btnAddGSec.classList.add('hidden');
                btnAddGItem.classList.add('hidden');
            } else {
                btnAddGSec.classList.remove('hidden');
                btnAddGItem.classList.remove('hidden');
            }

            const goalSections = getGoalSectionsForCurrentSelection();

            let totalTarget = 0;
            let totalSaved = 0;
            let activeCount = 0;
            const completedGoals = [];

            goalSections.forEach(gs => {
                gs.items.forEach(item => {
                    if (item.purchased) {
                        completedGoals.push({ ...item, sectionName: gs.name, accountId: gs.accountId });
                    } else {
                        activeCount++;
                        totalTarget += Number(item.targetAmount) || 0;
                        totalSaved += Number(item.savedAmount) || 0;
                    }
                });
            });

            const overallPct = totalTarget > 0 ? Math.min(100, Math.round((totalSaved / totalTarget) * 100)) : 0;
            const remainingNeeded = Math.max(0, totalTarget - totalSaved);

            document.getElementById('goals-kpi-saved').textContent = formatINR(totalSaved);
            document.getElementById('goals-kpi-target-sub').textContent = `of ${formatINR(totalTarget)} total target`;
            document.getElementById('goals-kpi-percent').textContent = `${overallPct}%`;
            document.getElementById('goals-kpi-bar').style.width = `${overallPct}%`;
            document.getElementById('goals-kpi-remaining').textContent = formatINR(remainingNeeded);
            document.getElementById('goals-kpi-count-sub').textContent = `${activeCount} active wishlist goal(s)`;

            renderGoalsChart(goalSections);
            renderGoalSectionsList(goalSections, isAll);
            renderCompletedGoalsArchive(completedGoals);
        }

        function renderGoalsChart(goalSections) {
            const ctx = document.getElementById('chart-goals-allocation').getContext('2d');
            if (goalsChartInstance) goalsChartInstance.destroy();

            const palette = ['#4f46e5', '#10b981', '#f59e0b', '#ec4899', '#06b6d4', '#8b5cf6'];
            const labels = [];
            const data = [];

            goalSections.forEach(gs => {
                const secTotal = gs.items
                    .filter(i => !i.purchased)
                    .reduce((s, i) => s + (Number(i.targetAmount) || 0), 0);
                if (secTotal > 0) {
                    labels.push(gs.name);
                    data.push(secTotal);
                }
            });

            const grandTotal = data.reduce((a, b) => a + b, 0);
            const hasData = data.length > 0 && grandTotal > 0;

            goalsChartInstance = new Chart(ctx, {
                type: 'pie',
                data: {
                    labels: hasData ? labels : ['No Goals'],
                    datasets: [{
                        data: hasData ? data : [1],
                        backgroundColor: hasData ? palette.slice(0, data.length) : ['#e2e8f0'],
                        borderWidth: 2,
                        borderColor: '#ffffff'
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { display: false },
                        tooltip: {
                            callbacks: {
                                label: (c) => {
                                    if (!hasData) return ' No active goals';
                                    const pct = ((c.raw / grandTotal) * 100).toFixed(1);
                                    return ` ${c.label}: ${formatINR(c.raw)} (${pct}%)`;
                                }
                            }
                        },
                        datalabels: {
                            display: hasData,
                            color: '#ffffff',
                            font: { weight: 'bold', size: 10 },
                            formatter: (val) => {
                                const pct = (val / grandTotal) * 100;
                                return pct >= 10 ? Math.round(pct) + '%' : '';
                            }
                        }
                    }
                }
            });

            const legendList = document.getElementById('goals-legend-list');
            if (!hasData) {
                legendList.innerHTML = `<span class="text-slate-400">Add goals to view vault distribution.</span>`;
            } else {
                legendList.innerHTML = labels.map((lbl, idx) => {
                    const pct = ((data[idx] / grandTotal) * 100).toFixed(1);
                    return `
                        <div class="flex items-center justify-between gap-2">
                            <div class="flex items-center gap-1.5 truncate">
                                <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background-color: ${palette[idx % palette.length]}"></span>
                                <span class="text-slate-700 truncate">${lbl}</span>
                            </div>
                            <span class="font-semibold text-slate-900 shrink-0">${pct}%</span>
                        </div>
                    `;
                }).join('');
            }
        }

        function calculateRequiredMonthlySaving(remaining, targetDateStr) {
            if (!targetDateStr || remaining <= 0) return null;
            const now = new Date();
            const target = new Date(targetDateStr);
            const monthsDiff = (target.getFullYear() - now.getFullYear()) * 12 + (target.getMonth() - now.getMonth());
            const effectiveMonths = Math.max(1, monthsDiff);
            return Math.ceil(remaining / effectiveMonths);
        }

        function renderGoalSectionsList(goalSections, isAll) {
            const container = document.getElementById('goal-sections-container');

            if (goalSections.length === 0) {
                container.innerHTML = `
                    <div class="glass-card rounded-3xl p-10 text-center border-dashed border-2 border-slate-300">
                        <h3 class="font-display font-bold text-base text-slate-900">No Goal Sections Created</h3>
                        <p class="text-xs text-slate-500 mt-1 mb-4">Organize your wishlist items into sections like Home Appliances, Gadgets, or Travel.</p>
                        ${!isAll ? `<button onclick="openModal('modal-new-goal-section')" class="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold cursor-pointer">+ Create Goal Section</button>` : ''}
                    </div>
                `;
                return;
            }

            container.innerHTML = goalSections.map((gs, sectionIndex) => {
                const activeItems = gs.items.filter(i => !i.purchased);
                const cardsHtml = activeItems.length === 0
                    ? `<div class="col-span-full py-6 text-center text-xs text-slate-400 bg-slate-50/70 rounded-2xl border border-dashed border-slate-200">No active wishlist items in "${gs.name}".</div>`
                    : activeItems.map(item => {
                        const target = Number(item.targetAmount) || 1;
                        const saved = Number(item.savedAmount) || 0;
                        const pct = Math.min(100, Math.round((saved / target) * 100));
                        const remaining = Math.max(0, target - saved);
                        const isComplete = saved >= target;
                        const monthlyReq = calculateRequiredMonthlySaving(remaining, item.targetDate);

                        const priorityColors = {
                            High: 'bg-rose-50 text-rose-700 border-rose-200',
                            Medium: 'bg-amber-50 text-amber-700 border-amber-200',
                            Low: 'bg-slate-100 text-slate-600 border-slate-200'
                        };

                        return `
                            <div class="glass-card rounded-2xl p-5 flex flex-col justify-between transition hover:shadow-md ${isComplete ? 'ring-2 ring-emerald-500/60 bg-emerald-50/10' : ''}">
                                <div>
                                    <div class="flex items-center justify-between gap-2 mb-2.5">
                                        <span class="text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${priorityColors[item.priority] || priorityColors.Medium}">
                                            ${item.priority} Priority
                                        </span>
                                        <div class="flex items-center gap-1">
                                            <button onclick="openGoalHistoryModal('${gs.accountId}', '${gs.id}', '${item.id}')" title="Savings History" class="p-1.5 text-slate-400 hover:text-indigo-600 rounded-lg hover:bg-indigo-50 transition cursor-pointer">
                                                <i data-lucide="history" class="w-4 h-4"></i>
                                            </button>
                                            <button onclick="deleteGoalItem('${gs.accountId}', '${gs.id}', '${item.id}')" title="Delete Goal" class="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition cursor-pointer">
                                                <i data-lucide="trash-2" class="w-4 h-4"></i>
                                            </button>
                                        </div>
                                    </div>

                                    <h4 class="font-display font-bold text-base text-slate-900 leading-snug mb-1.5">${item.name}</h4>
                                    ${item.link ? `
                                        <a href="${item.link}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-800 bg-indigo-50/80 px-2.5 py-1 rounded-lg mb-3 transition">
                                            <i data-lucide="external-link" class="w-3.5 h-3.5"></i>
                                            View Product Link
                                        </a>
                                    ` : `<div class="mb-3 text-[11px] text-slate-400">No product link attached</div>`}

                                    <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200/70 mb-4">
                                        <div class="flex items-baseline justify-between mb-1">
                                            <div>
                                                <span class="font-display font-extrabold text-lg text-emerald-600">${formatINR(saved)}</span>
                                                <span class="text-xs text-slate-500"> / ${formatINR(target)}</span>
                                            </div>
                                            <span class="font-display font-bold text-sm ${isComplete ? 'text-emerald-600' : 'text-indigo-600'}">${pct}%</span>
                                        </div>
                                        <div class="w-full h-2.5 bg-slate-200 rounded-full overflow-hidden mb-2">
                                            <div class="h-full rounded-full transition-all duration-500 ${isComplete ? 'bg-emerald-500' : 'bg-indigo-600'}" style="width: ${pct}%"></div>
                                        </div>
                                        <div class="flex items-center justify-between text-[11px] text-slate-500">
                                            <span>${isComplete ? '🎉 Target Reached!' : `${formatINR(remaining)} remaining`}</span>
                                            ${item.targetDate ? `<span>Due: ${item.targetDate}</span>` : ''}
                                        </div>
                                        ${monthlyReq && !isComplete ? `
                                            <div class="mt-2 pt-2 border-t border-slate-200/80 text-[11px] font-semibold text-indigo-700 flex items-center gap-1">
                                                <i data-lucide="sparkles" class="w-3 h-3"></i>
                                                Save ~${formatINR(monthlyReq)}/mo to hit target date
                                            </div>
                                        ` : ''}
                                    </div>
                                </div>

                                <div>
                                    ${isComplete ? `
                                        <button onclick="markGoalPurchased('${gs.accountId}', '${gs.id}', '${item.id}')" class="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm flex items-center justify-center gap-1.5 transition cursor-pointer">
                                            <i data-lucide="shopping-bag" class="w-4 h-4"></i>
                                            Mark as Purchased & Archive
                                        </button>
                                    ` : `
                                        <form onsubmit="handleAddGoalContribution(event, '${gs.accountId}', '${gs.id}', '${item.id}')" class="flex items-center gap-2">
                                            <div class="relative flex-1">
                                                <span class="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">₹</span>
                                                <input type="number" min="1" step="1" required placeholder="500" class="w-full pl-7 pr-3 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-900 focus:ring-2 focus:ring-indigo-500 focus:outline-none">
                                            </div>
                                            <button type="submit" class="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-indigo-600 text-white text-xs font-semibold shrink-0 transition cursor-pointer">
                                                + Save
                                            </button>
                                        </form>
                                    `}
                                </div>
                            </div>
                        `;
                    }).join('');

                return `
                    <div class="space-y-3">
                        <div class="flex items-center justify-between gap-2">
                            <button type="button" onclick="toggleCollapsible('goal-section-content-${sectionIndex}', this)" aria-expanded="false" aria-controls="goal-section-content-${sectionIndex}" class="flex min-w-0 items-center gap-2 text-left cursor-pointer">
                                <h3 class="font-display font-bold text-lg text-slate-900">${gs.name}</h3>
                                <i data-lucide="chevron-down" class="w-4 h-4 shrink-0 text-slate-500 transition-transform"></i>
                            </button>
                            ${!isAll ? `
                                <button onclick="deleteGoalSection('${gs.id}')" class="text-xs text-slate-400 hover:text-rose-600 font-medium cursor-pointer">Remove Section</button>
                            ` : ''}
                        </div>
                        <div id="goal-section-content-${sectionIndex}" class="hidden grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                            ${cardsHtml}
                        </div>
                    </div>
                `;
            }).join('');

            lucide.createIcons();
        }

        function renderCompletedGoalsArchive(completedGoals) {
            const wrapper = document.getElementById('completed-goals-wrapper');
            const grid = document.getElementById('completed-goals-grid');

            if (completedGoals.length === 0) {
                wrapper.classList.add('hidden');
                return;
            }

            wrapper.classList.remove('hidden');
            grid.innerHTML = completedGoals.map(item => `
                <div class="p-4 rounded-2xl bg-emerald-50/50 border border-emerald-200/80 flex items-center justify-between gap-3">
                    <div class="min-w-0">
                        <div class="flex items-center gap-1.5">
                            <span class="text-xs font-bold text-emerald-700">PURCHASED</span>
                            <span class="text-[11px] text-slate-400">• ${item.sectionName}</span>
                        </div>
                        <h4 class="font-display font-bold text-sm text-slate-900 truncate mt-0.5">${item.name}</h4>
                        <div class="text-xs font-semibold text-emerald-800 mt-1">Fully Funded: ${formatINR(item.targetAmount)}</div>
                    </div>
                    <div class="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                        <i data-lucide="check" class="w-5 h-5"></i>
                    </div>
                </div>
            `).join('');
            lucide.createIcons();
        }

        // -------------------- GOALS CRUD HANDLERS --------------------
        function handleCreateGoalSection(e) {
            e.preventDefault();
            if (appState.selectedAccountId === 'ALL') return;
            const name = document.getElementById('new-goal-section-name').value.trim();
            if (!name) return;

            if (!appState.goalSections[appState.selectedAccountId]) {
                appState.goalSections[appState.selectedAccountId] = [];
            }
            appState.goalSections[appState.selectedAccountId].push({
                id: 'gsec_' + Date.now(),
                name,
                items: []
            });

            saveState();
            closeModal('modal-new-goal-section');
            document.getElementById('new-goal-section-name').value = '';
            renderGoalsView();
            showToast(`Created goal section "${name}"`);
        }

        function deleteGoalSection(gsecId) {
            customConfirm('Delete Goal Section?', 'All goals inside this section will be removed.', () => {
                appState.goalSections[appState.selectedAccountId] = (appState.goalSections[appState.selectedAccountId] || []).filter(s => s.id !== gsecId);
                saveState();
                renderAll();
                showToast('Goal section removed.');
            });
        }

        function openAddGoalModal() {
            if (appState.selectedAccountId === 'ALL') return;
            const secs = appState.goalSections[appState.selectedAccountId] || [];
            if (secs.length === 0) {
                showToast('Create a Goal Section first!', 'warning');
                openModal('modal-new-goal-section');
                return;
            }
            const select = document.getElementById('goal-item-section-select');
            select.innerHTML = secs.map(s => `<option value="${s.id}">${s.name}</option>`).join('');
            document.getElementById('goal-item-name').value = '';
            document.getElementById('goal-item-link').value = '';
            document.getElementById('goal-item-target').value = '';
            document.getElementById('goal-item-saved').value = '0';
            document.getElementById('goal-item-date').value = '';
            openModal('modal-new-goal-item');
        }

        function recordGoalContribution(accountId, goal, amount, note) {
            const budget = getBudgetForAccountAndMonth(accountId, appState.selectedMonth);
            let goalsCategory = budget.sections.find(section => section.name.trim().toLowerCase() === 'goals');
            if (!goalsCategory) {
                goalsCategory = {
                    id: `sec_goals_${accountId}`,
                    name: 'Goals',
                    allocPercent: 0,
                    bucket: 'Savings',
                    color: '#10b981',
                    items: []
                };
                budget.sections.push(goalsCategory);
            }

            const transactionId = `goal_contribution_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
            const date = new Date().toISOString().slice(0, 10);
            goal.savedAmount = (Number(goal.savedAmount) || 0) + amount;
            goal.history = Array.isArray(goal.history) ? goal.history : [];
            goal.history.push({ transactionId, date, amount, note });
            goalsCategory.items.push({
                id: transactionId,
                name: goal.name,
                amount,
                date,
                recurring: false,
                taxDeductible: false,
                goalContributionId: transactionId,
                goalAccountId: accountId,
                goalId: goal.id
            });
        }

        function handleCreateGoalItem(e) {
            e.preventDefault();
            const sectionId = document.getElementById('goal-item-section-select').value;
            const name = document.getElementById('goal-item-name').value.trim();
            const link = document.getElementById('goal-item-link').value.trim();
            const targetAmount = Number(document.getElementById('goal-item-target').value) || 0;
            const savedAmount = Number(document.getElementById('goal-item-saved').value) || 0;
            const priority = document.getElementById('goal-item-priority').value;
            const targetDate = document.getElementById('goal-item-date').value;

            const secs = appState.goalSections[appState.selectedAccountId] || [];
            const targetSec = secs.find(s => s.id === sectionId);
            if (!targetSec) return;

            const goal = {
                id: 'g_' + Date.now(),
                name,
                link,
                targetAmount,
                savedAmount: 0,
                priority,
                targetDate,
                purchased: false,
                history: []
            };
            targetSec.items.push(goal);
            if (savedAmount > 0) {
                recordGoalContribution(appState.selectedAccountId, goal, savedAmount, 'Initial contribution');
            }

            saveState();
            closeModal('modal-new-goal-item');
            renderAll();
            showToast(`Added "${name}" to your wishlist goals!`);
        }

        function handleAddGoalContribution(e, accountId, sectionId, goalId) {
            e.preventDefault();
            const input = e.target.querySelector('input[type="number"]');
            const amount = Number(input.value) || 0;
            if (amount <= 0) return;

            const secs = appState.goalSections[accountId] || [];
            const sec = secs.find(s => s.id === sectionId);
            const goal = sec ? sec.items.find(g => g.id === goalId) : null;
            if (!goal) return;

            recordGoalContribution(accountId, goal, amount, 'Progressive contribution');

            saveState();
            renderAll();
            showToast(`Added ${formatINR(amount)} toward "${goal.name}"!`);
        }

        function markGoalPurchased(accountId, sectionId, goalId) {
            const secs = appState.goalSections[accountId] || [];
            const sec = secs.find(s => s.id === sectionId);
            const goal = sec ? sec.items.find(g => g.id === goalId) : null;
            if (!goal) return;

            goal.purchased = true;
            saveState();
            renderAll();
            showToast(`Congrats! "${goal.name}" marked as purchased!`);
        }

        function deleteGoalItem(accountId, sectionId, goalId) {
            customConfirm('Delete Wishlist Goal?', 'Remove this item and its savings progress?', () => {
                const secs = appState.goalSections[accountId] || [];
                const sec = secs.find(s => s.id === sectionId);
                if (sec) {
                    sec.items = sec.items.filter(g => g.id !== goalId);
                    saveState();
                    renderAll();
                    showToast('Goal deleted.');
                }
            });
        }

        function openGoalHistoryModal(accountId, sectionId, goalId) {
            const secs = appState.goalSections[accountId] || [];
            const sec = secs.find(s => s.id === sectionId);
            const goal = sec ? sec.items.find(g => g.id === goalId) : null;
            if (!goal) return;

            document.getElementById('history-goal-title').textContent = `Savings Log: ${goal.name}`;
            const container = document.getElementById('history-list-container');
            const hist = goal.history || [];

            if (hist.length === 0) {
                container.innerHTML = `<div class="py-6 text-center text-xs text-slate-400">No savings contributions logged yet.</div>`;
            } else {
                container.innerHTML = [...hist].reverse().map(entry => `
                    <div class="py-3 flex items-center justify-between">
                        <div>
                            <div class="text-xs font-semibold text-slate-800">${entry.note || 'Deposit'}</div>
                            <div class="text-[11px] text-slate-400">${entry.date}</div>
                        </div>
                        <span class="font-display font-bold text-sm text-emerald-600">+${formatINR(entry.amount)}</span>
                    </div>
                `).join('');
            }
            openModal('modal-goal-history');
        }

        // -------------------- BOOTSTRAP --------------------
        export async function startApp() {
            initializeTheme();
            document.getElementById('analytics-toggle').addEventListener('click', toggleAnalytics);
            const updateChartTheme = () => {
                const theme = getChartTheme();
                Chart.defaults.color = theme.text;
                Chart.defaults.borderColor = theme.grid;
            };
            updateChartTheme();
            window.addEventListener('pockit-theme-change', () => {
                updateChartTheme();
                if (appState.user) renderAll();
            });
            await loadState();
            configureRouter({
                isAuthenticated: () => Boolean(appState.user),
                onRouteChange: handleRouteChange
            });
            resolveCurrentRoute();
            lucide.createIcons();
        }
    

Object.assign(window, {
    calculateRequiredMonthlySaving,
    clearSession,
    closeModal,
    copyRecurringFromPreviousMonth,
    createIcons,
    customConfirm,
    deleteExpenseItem,
    deleteIncomeEntry,
    deleteGoalItem,
    deleteGoalSection,
    deleteSection,
    exportMonthlyCSV,
    findMostRecentPriorBudget,
    generateMonthRange,
    getAggregatedBudgetForMonth,
    getAvailableMonthsList,
    getBudgetForAccountAndMonth,
    getDemoSeedData,
    getGoalSectionsForCurrentSelection,
    getPreviousMonthKey,
    getSystemCurrentMonth,
    handleAccountChange,
    handleAddIncome,
    handleAddGoalContribution,
    handleAllocationInputLive,
    handleCreateAccount,
    handleCreateGoalItem,
    handleCreateGoalSection,
    handleCreateSection,
    handleLogout,
    handleMonthChange,
    handleRouteChange,
    handleSaveAllocationSettings,
    handleSaveExpenseItem,
    handleSweepSurplus,
    handleUpdateIncome,
    markGoalPurchased,
    offsetMonthKey,
    openEditIncomeEntryModal,
    openAddExpenseModal,
    openAddIncomeModal,
    openAddGoalModal,
    openAllocationSettingsModal,
    openEditExpenseModal,
    openEditIncomeModal,
    openGoalHistoryModal,
    openModal,
    openSweepSurplusModal,
    render503020Benchmark,
    renderAll,
    renderAllocationModalRows,
    renderCashflowTrendChart,
    renderCompletedGoalsArchive,
    renderDashboard,
    renderDashboardCharts,
    renderGlobalSelectors,
    renderGoalSectionsList,
    renderGoalsChart,
    renderGoalsView,
    renderPlannedVsActualVariance,
    renderSectionsGrid,
    renderSmartInsights,
    resetAllocationsToPreviousMonth,
    saveState,
    showAppShell,
    showAuthScreen,
    showToast,
    switchView,
    toggleCollapsible,
    updateAllocationLiveSummary
});
