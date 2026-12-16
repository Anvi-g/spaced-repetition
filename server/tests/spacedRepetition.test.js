const test = require('node:test');
const assert = require('node:assert/strict');
const { calculateNextReview } = require('../utils/spacedRepetition');

test('SM-2 initial successful review schedules 1 day and increments repetition', () => {
    const res = calculateNextReview({ repetition: 0, interval: 0, easeFactor: 2.5 }, 5);
    assert.equal(res.repetition, 1);
    assert.equal(res.interval, 1);
    assert.equal(res.reviewLevel, 1);
    assert.equal(res.easeFactor, 2.6);
    assert.ok(res.nextReviewDate instanceof Date);
});

test('SM-2 second consecutive successful review schedules 3 days', () => {
    const res = calculateNextReview({ repetition: 1, interval: 1, easeFactor: 2.5 }, 4);
    assert.equal(res.repetition, 2);
    assert.equal(res.interval, 3);
    assert.equal(res.reviewLevel, 2);
    assert.equal(res.easeFactor, 2.5);
});

test('SM-2 third+ review multiplies interval by updated easeFactor', () => {
    const res = calculateNextReview({ repetition: 2, interval: 3, easeFactor: 2.5 }, 5);
    assert.equal(res.repetition, 3);
    assert.equal(res.easeFactor, 2.6);
    assert.equal(res.interval, Math.round(3 * 2.6));
    assert.equal(res.reviewLevel, 3);
});

test('SM-2 failed review (rating < 3) resets repetition streak to 0 and interval to 1', () => {
    const res = calculateNextReview({ repetition: 5, interval: 30, easeFactor: 2.5 }, 2);
    assert.equal(res.repetition, 0);
    assert.equal(res.interval, 1);
    assert.equal(res.reviewLevel, 0);
    assert.ok(res.easeFactor < 2.5);
});

test('SM-2 easeFactor never drops below 1.3 floor', () => {
    const res = calculateNextReview({ repetition: 2, interval: 5, easeFactor: 1.35 }, 1);
    assert.equal(res.easeFactor, 1.3);
});

test('SM-2 reviewLevel caps at 6 and clamps out-of-range ratings', () => {
    const resHigh = calculateNextReview({ repetition: 8, interval: 40, easeFactor: 2.5 }, 99);
    assert.equal(resHigh.reviewLevel, 6);
    assert.equal(resHigh.repetition, 9);

    const resLow = calculateNextReview({ repetition: 2, interval: 5, easeFactor: 2.5 }, -3);
    assert.equal(resLow.repetition, 0);
    assert.equal(resLow.interval, 1);
});
