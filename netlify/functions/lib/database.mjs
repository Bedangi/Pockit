import { MongoClient } from 'mongodb';
import { HttpError } from './errors.mjs';

let databasePromise;

export async function getDatabase() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new HttpError(503, 'MongoDB is not configured for this deployment.');
  }

  if (!databasePromise) {
    const client = new MongoClient(uri, { maxPoolSize: 10 });
    databasePromise = client.connect()
      .then(async connectedClient => {
        const database = connectedClient.db(process.env.MONGODB_DB_NAME || 'pockit');
        await Promise.all([
          database.collection('users').createIndex({ email: 1 }, { unique: true }),
          database.collection('accounts').createIndex({ userId: 1, accountId: 1 }, { unique: true }),
          database.collection('budgets').createIndex({ userId: 1, budgetKey: 1 }, { unique: true }),
          database.collection('goal_sections').createIndex({ userId: 1, accountId: 1 }, { unique: true }),
        ]);
        return database;
      })
      .catch(error => {
        databasePromise = undefined;
        throw error;
      });
  }

  return databasePromise;
}
