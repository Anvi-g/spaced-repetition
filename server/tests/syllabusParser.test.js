const test = require('node:test');
const assert = require('node:assert/strict');
const { cleanPdfText, parseUniversityCHO, parseGenericDocument } = require('../utils/syllabusParser');

test('cleanPdfText strips university header noise and page numbers', () => {
    const raw = 'Chitkara University\nCourse Plan Page 2 of 8\n<<meta>>\nDatabase Normalization';
    const cleaned = cleanPdfText(raw);
    assert.ok(!cleaned.includes('Chitkara University'));
    assert.ok(!cleaned.includes('Page 2 of 8'));
    assert.ok(!cleaned.includes('<<meta>>'));
    assert.ok(cleaned.includes('Database Normalization'));
});

test('parseUniversityCHO extracts modules with weightage and lecture rows', () => {
    const sample = `
6. Course Plan
1-2 Introduction to Relational Algebra and Keys Book1 PPT
3-4 Database Normalization and BCNF Decomposition Whiteboard

12. Syllabus of the Course
1 Relational Model & Algebra: Tuples, keys, joins 10 30%
2 Normalization & Transactions: 1NF to BCNF, ACID 12 40%
`;
    const topics = parseUniversityCHO(sample);
    assert.ok(topics.length >= 2);
    assert.ok(topics.some((t) => t.name.includes('[Module 1]') && t.weightage === 30));
    assert.ok(topics.some((t) => t.name.includes('Lec 1-2:')));
});

test('parseGenericDocument extracts bulleted and title-cased syllabus lines', () => {
    const sample = `
1.1 Binary Search Trees and Rotations
• Graph Traversal Algorithms
- Dynamic Programming Memoization
`;
    const topics = parseGenericDocument(sample);
    assert.equal(topics.length, 3);
    assert.equal(topics[0].name, 'Binary Search Trees and Rotations');
    assert.equal(topics[1].name, 'Graph Traversal Algorithms');
    assert.equal(topics[2].name, 'Dynamic Programming Memoization');
});
