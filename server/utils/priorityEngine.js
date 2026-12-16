/**
 * Computes auto-priority score from topic exam weightage, difficulty,
 * weak-area flag, and spaced-repetition recall performance.
 *
 * Higher weightage, higher difficulty, weak-area flags, and low recall
 * confidence all raise priority so high-stakes hard/weak topics surface first.
 */
function computePriorityScore({
    marks = 10,
    difficulty = 3,
    isWeakArea = false,
    repetition = 0,
    easeFactor = 2.5,
    lastConfidenceScore = null
} = {}) {
    const safeMarks = Math.max(1, Number(marks) || 10);
    const safeDiff = Math.min(5, Math.max(1, Number(difficulty) || 3));

    // Harder topics amplify priority (+15% per level above 1) instead of dividing weightage down
    const difficultyFactor = 1 + (safeDiff - 1) * 0.15;

    // Student-flagged weak areas receive a 1.5x priority boost
    const weakMultiplier = isWeakArea ? 1.5 : 1.0;

    // Recall urgency boost for struggling or unreviewed topics
    let recallUrgency = 1.0;
    if (lastConfidenceScore !== null && lastConfidenceScore !== undefined && Number(lastConfidenceScore) <= 2) {
        recallUrgency = 1.25;
    } else if (Number(easeFactor) < 2.2) {
        recallUrgency = 1.2;
    } else if (Number(repetition) === 0) {
        recallUrgency = 1.1;
    }

    return parseFloat((safeMarks * difficultyFactor * weakMultiplier * recallUrgency).toFixed(2));
}

module.exports = { computePriorityScore };
