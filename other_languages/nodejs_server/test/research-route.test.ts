import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { test } from 'node:test';
import { handleResearchPost } from '../src/routes/research.js';

test('research route validates requests and returns the agent result', async () => {
  const result = {
    answer: 'One book',
    sources: ['SELECT COUNT(*) FROM books'],
    confidence: 'high' as const,
    toolCalls: [{ tool: 'runQuery', input: '{"sql":"SELECT COUNT(*) FROM books"}' }],
  };
  const server = createServer((req, res) => {
    void handleResearchPost(req, res, async (question) => {
      assert.equal(question, 'How many books?');
      return result;
    });
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const url = `http://127.0.0.1:${address.port}/api/research`;
  try {
    const invalid = await fetch(url, { method: 'POST', body: '{"question":""}' });
    assert.equal(invalid.status, 400);
    const response = await fetch(url, {
      method: 'POST',
      body: JSON.stringify({ question: 'How many books?' }),
    });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), result);
  } finally {
    server.close();
    await once(server, 'close');
  }
});
