import bcrypt from 'bcryptjs';
import { ObjectId } from 'mongodb';
import { createSessionToken, requireUserId } from './lib/auth.mjs';
import { getDatabase } from './lib/database.mjs';
import { HttpError } from './lib/errors.mjs';

const JSON_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
};

function jsonResponse(payload, status = 200, additionalHeaders = {}) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...JSON_HEADERS, ...additionalHeaders },
  });
}

function sessionCookie(value, maxAge) {
  const secure = process.env.CONTEXT === 'dev' ? '' : '; Secure';
  return `pockit_session=${value}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

function getApiPath(request) {
  return new URL(request.url).pathname
    .replace(/^\/\.netlify\/functions\/api/, '')
    .replace(/^\/api/, '') || '/';
}

async function readJson(request) {
  const serialized = await request.text();
  if (serialized.length > 2_000_000) {
    throw new HttpError(413, 'The submitted data is too large.');
  }
  try {
    return JSON.parse(serialized);
  } catch {
    throw new HttpError(400, 'Request body must be valid JSON.');
  }
}

function normalizeEmail(value) {
  if (typeof value !== 'string') throw new HttpError(400, 'Enter a valid email address.');
  const email = value.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new HttpError(400, 'Enter a valid email address.');
  }
  return email;
}

function validatePassword(value) {
  if (typeof value !== 'string' || value.length < 8
    || new TextEncoder().encode(value).length > 72) {
    throw new HttpError(400, 'Password must be at least 8 characters and no more than 72 UTF-8 bytes.');
  }
  return value;
}

function getPublicUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    createdAt: user.createdAt.toISOString(),
    createdAtMonth: user.createdAt.toISOString().slice(0, 7),
  };
}

async function handleSignup(request, database) {
  const body = await readJson(request);
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const email = normalizeEmail(body.email);
  const password = validatePassword(body.password);
  if (!name || name.length > 100) {
    throw new HttpError(400, 'Name must be between 1 and 100 characters.');
  }

  const createdAt = new Date();
  const user = {
    _id: new ObjectId(),
    name,
    email,
    passwordHash: await bcrypt.hash(password, 12),
    createdAt,
    preferences: {
      currentView: 'dashboard',
      selectedAccountId: 'acc_salary',
      selectedMonth: createdAt.toISOString().slice(0, 7),
    },
  };
  const sessionToken = await createSessionToken(user._id);

  try {
    await database.collection('users').insertOne(user);
  } catch (error) {
    if (error.code === 11000) throw new HttpError(409, 'An account with this email already exists.');
    throw error;
  }

  const userId = user._id;
  try {
    await Promise.all([
      database.collection('accounts').insertMany([
        { userId, accountId: 'acc_salary', name: 'Salary Account', defaultIncome: 0, order: 0, createdAt },
        { userId, accountId: 'acc_business', name: 'Business Income', defaultIncome: 0, order: 1, createdAt },
      ]),
      database.collection('goal_sections').insertMany([
        { userId, accountId: 'acc_salary', sections: [{ id: 'gsec_default_1', name: 'Personal Wishlist', items: [] }] },
        { userId, accountId: 'acc_business', sections: [{ id: 'gsec_default_2', name: 'Business Equipment', items: [] }] },
      ]),
    ]);
  } catch (error) {
    const cleanupResults = await Promise.allSettled([
      database.collection('accounts').deleteMany({ userId }),
      database.collection('goal_sections').deleteMany({ userId }),
      database.collection('users').deleteOne({ _id: userId }),
    ]);
    cleanupResults
      .filter(result => result.status === 'rejected')
      .forEach(result => console.error('Could not fully roll back account signup:', result.reason));
    throw error;
  }

  return jsonResponse({
    user: getPublicUser(user),
  }, 201, { 'Set-Cookie': sessionCookie(sessionToken, 604800) });
}

async function handleLogin(request, database) {
  const body = await readJson(request);
  const email = normalizeEmail(body.email);
  const password = validatePassword(body.password);
  const user = await database.collection('users').findOne({ email });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new HttpError(401, 'Email or password is incorrect.');
  }

  return jsonResponse({
    user: getPublicUser(user),
  }, 200, { 'Set-Cookie': sessionCookie(await createSessionToken(user._id), 604800) });
}

async function loadUserState(database, userId) {
  const [user, accounts, budgets, goalDocuments] = await Promise.all([
    database.collection('users').findOne(
      { _id: userId },
      { projection: { name: 1, email: 1, createdAt: 1, preferences: 1 } },
    ),
    database.collection('accounts').find({ userId }).sort({ order: 1, createdAt: 1 }).toArray(),
    database.collection('budgets').find({ userId }).toArray(),
    database.collection('goal_sections').find({ userId }).toArray(),
  ]);

  if (!user) throw new HttpError(401, 'Account no longer exists. Please sign in again.');
  const createdAt = user.createdAt || new Date();
  const preferences = user.preferences || {};
  const budgetState = {};
  budgets.forEach(budget => {
    budgetState[budget.budgetKey] = {
      income: budget.income,
      incomeEntries: Array.isArray(budget.incomeEntries) ? budget.incomeEntries : [],
      sections: budget.sections,
    };
  });

  return {
    user: {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      createdAt: createdAt.toISOString(),
      createdAtMonth: createdAt.toISOString().slice(0, 7),
    },
    currentView: preferences.currentView === 'goals' ? 'goals' : 'dashboard',
    selectedAccountId: preferences.selectedAccountId || 'acc_salary',
    selectedMonth: preferences.selectedMonth || createdAt.toISOString().slice(0, 7),
    accounts: accounts.map(account => ({
      id: account.accountId,
      name: account.name,
      defaultIncome: account.defaultIncome,
      createdAt: account.createdAt?.toISOString(),
    })),
    budgets: budgetState,
    goalSections: Object.fromEntries(
      goalDocuments.map(goal => [goal.accountId, goal.sections]),
    ),
  };
}

function validateState(state) {
  if (!state || typeof state !== 'object' || !Array.isArray(state.accounts)
    || !state.budgets || typeof state.budgets !== 'object'
    || !state.goalSections || typeof state.goalSections !== 'object') {
    throw new HttpError(400, 'Submitted Pockit data has an invalid shape.');
  }

  const accountIds = new Set();
  for (const account of state.accounts) {
    if (!account || typeof account.id !== 'string' || !account.id || accountIds.has(account.id)) {
      throw new HttpError(400, 'Submitted accounts are invalid.');
    }
    accountIds.add(account.id);
  }
  if (accountIds.size > 100 || Object.keys(state.budgets).length > 1200) {
    throw new HttpError(400, 'Submitted Pockit data exceeds supported limits.');
  }
  return accountIds;
}

function validateIncomeEntries(entries, month) {
  if (entries === undefined) return [];
  if (!Array.isArray(entries) || entries.length > 500) {
    throw new HttpError(400, 'Monthly additional income entries are invalid.');
  }

  const ids = new Set();
  return entries.map(entry => {
    if (!entry || typeof entry !== 'object'
      || typeof entry.id !== 'string' || !entry.id.trim() || ids.has(entry.id)
      || typeof entry.source !== 'string' || !entry.source.trim()
      || entry.source.trim().length > 120
      || entry.id.length > 200
      || !Number.isFinite(Number(entry.amount)) || Number(entry.amount) <= 0
      || Number(entry.amount) > 1_000_000_000_000
      || typeof entry.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(entry.date)
      || entry.date.slice(0, 7) !== month
      || Number.isNaN(Date.parse(`${entry.date}T00:00:00.000Z`))
      || new Date(`${entry.date}T00:00:00.000Z`).toISOString().slice(0, 10) !== entry.date
      || (entry.note !== undefined && (typeof entry.note !== 'string' || entry.note.length > 1000))) {
      throw new HttpError(400, 'Monthly additional income entries are invalid.');
    }

    ids.add(entry.id);
    return {
      id: entry.id,
      source: entry.source.trim(),
      amount: Number(entry.amount),
      date: entry.date,
      ...(entry.note ? { note: entry.note.trim() } : {}),
    };
  });
}

async function saveUserState(database, userId, state) {
  const accountIds = validateState(state);
  const accounts = database.collection('accounts');
  const budgets = database.collection('budgets');
  const goals = database.collection('goal_sections');
  const users = database.collection('users');
  const now = new Date();

  const budgetRecords = [];
  for (const [budgetKey, budget] of Object.entries(state.budgets)) {
    const match = budgetKey.match(/^(.+)_(\d{4}-\d{2})$/);
    if (!match || !accountIds.has(match[1]) || !budget || !Array.isArray(budget.sections)) {
      throw new HttpError(400, 'Submitted monthly budget data is invalid.');
    }
    budgetRecords.push({
      userId,
      budgetKey,
      accountId: match[1],
      month: match[2],
      income: Number.isFinite(Number(budget.income)) ? Number(budget.income) : 0,
      incomeEntries: validateIncomeEntries(budget.incomeEntries, match[2]),
      sections: budget.sections,
      updatedAt: now,
    });
  }

  const accountOperations = state.accounts.map((account, order) => ({
    replaceOne: {
      filter: { userId, accountId: account.id },
      replacement: {
        userId,
        accountId: account.id,
        name: String(account.name || 'Income Account').slice(0, 100),
        defaultIncome: Number.isFinite(Number(account.defaultIncome)) ? Number(account.defaultIncome) : 0,
        order,
        createdAt: account.createdAt ? new Date(account.createdAt) : now,
      },
      upsert: true,
    },
  }));
  if (accountOperations.length) await accounts.bulkWrite(accountOperations);
  await accounts.deleteMany({ userId, accountId: { $nin: [...accountIds] } });

  if (budgetRecords.length) {
    await budgets.bulkWrite(budgetRecords.map(record => ({
      replaceOne: {
        filter: { userId, budgetKey: record.budgetKey },
        replacement: record,
        upsert: true,
      },
    })));
  }
  await budgets.deleteMany({
    userId,
    budgetKey: { $nin: budgetRecords.map(record => record.budgetKey) },
  });

  const goalEntries = state.accounts.map(account => [
    account.id,
    Array.isArray(state.goalSections[account.id]) ? state.goalSections[account.id] : [],
  ]);
  if (goalEntries.length) {
    await goals.bulkWrite(goalEntries.map(([accountId, sections]) => ({
      replaceOne: {
        filter: { userId, accountId },
        replacement: { userId, accountId, sections, updatedAt: now },
        upsert: true,
      },
    })));
  }
  await goals.deleteMany({ userId, accountId: { $nin: [...accountIds] } });

  await users.updateOne(
    { _id: userId },
    {
      $set: {
        preferences: {
          currentView: state.currentView === 'goals' ? 'goals' : 'dashboard',
          selectedAccountId: accountIds.has(state.selectedAccountId) ? state.selectedAccountId : [...accountIds][0],
          selectedMonth: /^\d{4}-\d{2}$/.test(state.selectedMonth) ? state.selectedMonth : null,
        },
        updatedAt: now,
      },
    },
  );
}

export default async function handler(request) {
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: JSON_HEADERS });
  }

  try {
    const path = getApiPath(request);
    if (request.method === 'POST' && path === '/auth/logout') {
      return jsonResponse({ loggedOut: true }, 200, { 'Set-Cookie': sessionCookie('', 0) });
    }
    if (request.method === 'POST' && path === '/auth/signup') {
      return await handleSignup(request, await getDatabase());
    }
    if (request.method === 'POST' && path === '/auth/login') {
      return await handleLogin(request, await getDatabase());
    }
    if (path === '/state' && ['GET', 'PUT'].includes(request.method)) {
      const userId = await requireUserId(request);
      const database = await getDatabase();
      if (request.method === 'GET') {
        return jsonResponse({ state: await loadUserState(database, userId) });
      }

      const state = await readJson(request);
      await saveUserState(database, userId, state);
      return jsonResponse({ saved: true });
    }
    throw new HttpError(404, 'API endpoint not found.');
  } catch (error) {
    if (error instanceof HttpError) return jsonResponse({ error: error.message }, error.status);
    console.error('Pockit API request failed:', error);
    return jsonResponse({ error: 'The server could not complete this request.' }, 500);
  }
}
