/**
 * Calculates next review parameters based on the SuperMemo SM-2 Spaced-Repetition Algorithm.
 * 
 * @param {Object} currentData
 * @param {number} currentData.repetition - Number of times successfully reviewed consecutively
 * @param {number} currentData.interval - Current interval in days
 * @param {number} currentData.easeFactor - Ease Factor (default 2.5, min 1.3)
 * @param {number} rating - Student's confidence score (1 = Blank, 2 = Hard/Fail, 3 = Pass with effort, 4 = Good, 5 = Perfect)
 * 
 * @returns {Object} { repetition, interval, easeFactor, nextReviewDate, reviewLevel }
 */
function calculateNextReview({ repetition = 0, interval = 0, easeFactor = 2.5 }, rating) {
    const q = Math.max(1, Math.min(5, Number(rating))); // Clamp rating between 1 and 5
    let nextRepetition = repetition;
    let nextInterval = interval;
    let nextEaseFactor = easeFactor;

    // 1. Calculate new Ease Factor (EF)
    // Formula: EF' = EF + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02))
    nextEaseFactor = nextEaseFactor + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));
    if (nextEaseFactor < 1.3) {
        nextEaseFactor = 1.3; // Hard floor to prevent intervals from collapsing to zero
    }

    // 2. Determine repetition count & interval (in days)
    if (q < 3) {
        // Failed review / low confidence: Reset repetition streak and schedule for tomorrow
        nextRepetition = 0;
        nextInterval = 1;
    } else {
        // Successful review: Expand interval exponentially
        if (nextRepetition === 0) {
            nextInterval = 1; // 1 day
        } else if (nextRepetition === 1) {
            nextInterval = 3; // 3 days
        } else {
            nextInterval = Math.round(interval * nextEaseFactor);
        }
        nextRepetition += 1;
    }

    // 3. Map to UI Review Level (0 to 6, where 6 = Mastered)
    const reviewLevel = Math.min(nextRepetition, 6);

    // 4. Calculate exact next review timestamp
    const now = new Date();
    const nextReviewDate = new Date(now.getTime() + nextInterval * 24 * 60 * 60 * 1000);

    return {
        repetition: nextRepetition,
        interval: nextInterval,
        easeFactor: parseFloat(nextEaseFactor.toFixed(3)),
        reviewLevel,
        nextReviewDate
    };
}

module.exports = { calculateNextReview };
