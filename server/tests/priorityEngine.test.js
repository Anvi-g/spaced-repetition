const test = require('node:test');
const assert = require('node:assert/strict');
const { computePriorityScore } = require('../utils/priorityEngine');

test('computePriorityScore ranks higher weightage and harder weak areas above easy topics', () => {
    const easyTopic = computePriorityScore({ marks: 10, difficulty: 1, isWeakArea: false, repetition: 0 });
    const hardWeakTopic = computePriorityScore({ marks: 10, difficulty: 5, isWeakArea: true, repetition: 0 });
    const highWeightTopic = computePriorityScore({ marks: 25, difficulty: 3, isWeakArea: false, repetition: 0 });

    assert.ok(hardWeakTopic > easyTopic, `Expected hard weak (${hardWeakTopic}) > easy (${easyTopic})`);
    assert.ok(highWeightTopic > easyTopic, `Expected high weight (${highWeightTopic}) > easy (${easyTopic})`);
});

test('computePriorityScore boosts priority when recall confidence is low', () => {
    const confident = computePriorityScore({ marks: 20, difficulty: 3, isWeakArea: false, repetition: 2, easeFactor: 2.6, lastConfidenceScore: 5 });
    const struggling = computePriorityScore({ marks: 20, difficulty: 3, isWeakArea: false, repetition: 0, easeFactor: 1.9, lastConfidenceScore: 2 });

    assert.ok(struggling > confident);
});
