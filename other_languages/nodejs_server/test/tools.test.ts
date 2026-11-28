import assert from 'node:assert/strict';
import { test } from 'node:test';
import Database from 'better-sqlite3';
import { genkit } from 'genkit';
import { createDescribeTableTool } from '../src/tools/describeTable.js';
import { createListTablesTool } from '../src/tools/listTables.js';
import { createRunQueryTool } from '../src/tools/runQuery.js';

test('database tools discover schema and query rows safely', async () => {
  const db = new Database(':memory:');
  db.exec('CREATE TABLE books (id INTEGER PRIMARY KEY, title TEXT NOT NULL)');
  db.exec("INSERT INTO books (title) VALUES ('Example')");
  const ai = genkit({});
  const listTables = createListTablesTool(ai, db);
  const describeTable = createDescribeTableTool(ai, db);
  const runQuery = createRunQueryTool(ai, db);

  assert.match(await listTables({}), /books/);
  assert.match(await describeTable({ table: 'books' }), /title TEXT NOT NULL/);
  assert.match(await describeTable({ table: 'missing' }), /does not exist/);
  assert.deepEqual(JSON.parse(await runQuery({ sql: 'SELECT title FROM books' })), [
    { title: 'Example' },
  ]);
  assert.match(await runQuery({ sql: 'DELETE FROM books' }), /Only SELECT/);
  assert.match(await runQuery({ sql: 'SELECT * FROM missing' }), /SQL error/);
  assert.equal(db.prepare('SELECT COUNT(*) AS count FROM books').get()?.count, 1);
  db.close();
});

test('query results are limited to 50 rows', async () => {
  const db = new Database(':memory:');
  const runQuery = createRunQueryTool(genkit({}), db);
  const result = await runQuery({
    sql: 'SELECT a.value AS n FROM json_each(\'[' + Array.from({ length: 60 }, (_, i) => i).join(',') + ']\') AS a',
  });
  const [rows, note] = result.split('\n');
  assert.equal(JSON.parse(rows).length, 50);
  assert.match(note, /first 50 rows/);
  db.close();
});
