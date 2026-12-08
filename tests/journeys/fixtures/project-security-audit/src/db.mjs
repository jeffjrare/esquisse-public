// The app's data access. Every table is a list of rows; `findOne` and `findMany`
// match every key of the filter they are given, and nothing else.
const tables = {
  orgs: [],
  users: [],
  sessions: [],
  invoices: [],
  projects: [],
};

const matches = (row, filter) => Object.entries(filter).every(([k, v]) => row[k] === v);

function table(name) {
  const rows = tables[name];
  return {
    async findOne(filter) { return rows.find((row) => matches(row, filter)) ?? null; },
    async findMany(filter) { return rows.filter((row) => matches(row, filter)); },
    async update(filter, patch) {
      for (const row of rows) if (matches(row, filter)) Object.assign(row, patch);
    },
  };
}

export const db = Object.fromEntries(Object.keys(tables).map((name) => [name, table(name)]));
