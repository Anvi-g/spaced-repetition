const test = require('node:test');
const assert = require('node:assert/strict');
const {
    cleanAndParseJSON,
    getDirectArticleUrl,
    getStructuredFallback,
    extractGeminiText,
    getModelLabel,
    isGeminiConfigured
} = require('../services/localTutorService');

test('cleanAndParseJSON parses fenced JSON with <think> blocks and trailing commas', () => {
    const raw = `<think>reasoning here</think>
\`\`\`json
{
  "concept": "ACID guarantees reliable transactions.",
  "traps": ["Dirty reads", "Lost updates",],
}
\`\`\``;
    const parsed = cleanAndParseJSON(raw);
    assert.equal(parsed.concept, 'ACID guarantees reliable transactions.');
    assert.deepEqual(parsed.traps, ['Dirty reads', 'Lost updates']);
});

test('cleanAndParseJSON recovers outermost JSON object from surrounding prose', () => {
    const raw = 'Here is your JSON:\n{"grade": 4, "feedback": "Solid recall."}\nHope that helps!';
    const parsed = cleanAndParseJSON(raw);
    assert.equal(parsed.grade, 4);
    assert.equal(parsed.feedback, 'Solid recall.');
});

test('cleanAndParseJSON returns null on empty or unrecoverable text', () => {
    assert.equal(cleanAndParseJSON(''), null);
    assert.equal(cleanAndParseJSON('completely invalid text without braces'), null);
});

test('getDirectArticleUrl resolves known topics and builds search URL for unknown topics', () => {
    assert.equal(
        getDirectArticleUrl('Database Normalization'),
        'https://www.geeksforgeeks.org/what-is-normalization-in-dbms/'
    );
    assert.equal(
        getDirectArticleUrl('Quantum Entanglement'),
        'https://www.geeksforgeeks.org/search-results/?q=Quantum%20Entanglement'
    );
});

test('getStructuredFallback returns ai_offline status and domain-specific content', () => {
    const norm = getStructuredFallback('Database Normalization', 4, 2);
    assert.equal(norm.status, 'ai_offline');
    assert.ok(norm.concept.includes('1NF'));
    assert.ok(norm.codeExample.includes('CREATE TABLE'));
    assert.ok(Array.isArray(norm.traps) && norm.traps.length === 2);
});

test('extractGeminiText and getModelLabel reflect Gemini configuration cleanly', () => {
    assert.equal(
        extractGeminiText({
            candidates: [{ content: { parts: [{ text: '{"concept":"ACID"}' }] } }]
        }),
        '{"concept":"ACID"}'
    );
    const prevKey = process.env.GEMINI_API_KEY;
    const prevModel = process.env.GEMINI_MODEL;
    process.env.GEMINI_API_KEY = 'test-gemini-key';
    process.env.GEMINI_MODEL = 'gemini-3.5-flash-lite';
    try {
        assert.equal(isGeminiConfigured(), true);
        assert.equal(getModelLabel(), 'Gemini AI (gemini-3.5-flash-lite)');
    } finally {
        if (prevKey === undefined) delete process.env.GEMINI_API_KEY;
        else process.env.GEMINI_API_KEY = prevKey;
        if (prevModel === undefined) delete process.env.GEMINI_MODEL;
        else process.env.GEMINI_MODEL = prevModel;
    }
});
