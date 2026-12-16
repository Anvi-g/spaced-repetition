// ! pdf-parse extracts raw textual content from PDF binary buffers
const pdfParse = require('pdf-parse');

/**
 * Removes university PDF layout noise, page numbers, and repeated headers
 */
function cleanPdfText(text) {
    return text
        .replace(/Course Plan\s+/gi, '')
        .replace(/Page\s+\d+\s+of\s+\d+/gi, '')
        .replace(/<<[^>]+>>/g, '')
        .replace(/Chitkara University[^\n]*/gi, '')
        .replace(/Department of Computer Science[^\n]*/gi, '')
        .replace(/Programme Name[^\n]*/gi, '')
        .replace(/Course Name[^\n]*/gi, '');
}

const HIGH_COMPLEXITY_KEYWORDS = /\b(normalization|bcnf|concurrency|deadlock|backpropagation|optimization|dynamic programming|neural|distributed|sharding|cryptography|protocol|routing|indexing|transaction|scheduling)\b/i;

function estimateTopicMetrics(topicText, lecSpan = '') {
    let weightage = 10;
    const spanMatch = /^(\d{1,2})-(\d{1,2})$/.exec(String(lecSpan || '').trim());
    if (spanMatch) {
        const count = Math.max(1, Number(spanMatch[2]) - Number(spanMatch[1]) + 1);
        weightage = Math.min(25, 8 + count * 3);
    }

    const suggestedDifficulty = HIGH_COMPLEXITY_KEYWORDS.test(topicText) ? 4 : 3;
    return { weightage, suggestedDifficulty };
}

/**
 * Specialized parser for University Course Handouts (CHOs)
 * Extracts both high-level Course Modules (with official weightage %)
 * and granular lecture topics (e.g. Lec 49-59).
 */
function parseUniversityCHO(cleanedText) {
    const topics = [];
    const seen = new Set();

    // --- Strategy A: Extract Modules with official weightage % from Section 12 ---
    const sylIndex = cleanedText.search(/12\.\s+Syllabus of the Course/i);
    if (sylIndex !== -1) {
        const sylText = cleanedText.substring(sylIndex);
        const moduleRegex = /(\d+)\s+([A-Za-z\s&–\-\/]+:[\s\S]+?)\s+(\d+)\s+(\d+)%/g;
        let m;
        while ((m = moduleRegex.exec(sylText)) !== null) {
            const modNum = m[1];
            const fullDesc = m[2].replace(/\s+/g, ' ').trim();
            const weightage = parseInt(m[4], 10);
            const colon = fullDesc.indexOf(':');
            const modTitle = colon !== -1 ? fullDesc.substring(0, colon).trim() : fullDesc;

            const key = modTitle.toLowerCase();
            if (!seen.has(key)) {
                seen.add(key);
                topics.push({
                    name: `[Module ${modNum}] ${modTitle}`,
                    unit: `Core Syllabus (${weightage}%)`,
                    weightage: weightage,
                    suggestedDifficulty: 4
                });
            }
        }
    }

    // --- Strategy B: Extract granular Lecture Plan items from Section 6 / Section 7 ---
    const cpIndex = cleanedText.search(/6\.\s+Course Plan|7\.\s+Delivery/i);
    const evalIndex = cleanedText.search(/11\.\s+Evaluation Scheme|13\.\s+Academic/i);

    if (cpIndex !== -1) {
        const planText = cleanedText.substring(cpIndex, evalIndex !== -1 ? evalIndex : cpIndex + 14000);
        
        // Match table rows starting with a lecture number (e.g. "1-2", "49-50", "21")
        const lectureRowRegex = /(\b\d{1,2}(?:-\d{1,2})?)\s+([A-Za-z][\s\S]+?)(?=\s+Book\d|\s+\b\d{1,2}(?:-\d{1,2})?\s+[A-Z]|$)/g;
        let rowMatch;

        while ((rowMatch = lectureRowRegex.exec(planText)) !== null) {
            const lecNum = rowMatch[1];
            let rawTopic = rowMatch[2].replace(/\s+/g, ' ').trim();

            // Strip trailing pedagogical metadata / URL fragments / CLO tags
            rawTopic = rawTopic.split(/\s+Book\d|\s+PPT|\s+Whiteboard|\s+Coding Demo|\s+Live Demo|\s+Think-Pair|\s+Hands-on|\s+https?:/i)[0].trim();
            rawTopic = rawTopic.replace(/\s+CLO\d+.*$/i, '').trim();

            // Ignore pure header keywords and book references
            if (rawTopic.length > 8 && 
                !rawTopic.startsWith('Book') &&
                !rawTopic.startsWith('Ch') &&
                !rawTopic.includes('Course Plan') && 
                !rawTopic.includes('Topics') && 
                !rawTopic.includes('Continuous Assessment') &&
                !rawTopic.includes('Sessional Test') &&
                !rawTopic.includes('Remedial Classes')
            ) {
                const key = rawTopic.toLowerCase();
                if (!seen.has(key)) {
                    seen.add(key);
                    const { weightage, suggestedDifficulty } = estimateTopicMetrics(rawTopic, lecNum);
                    topics.push({
                        name: `Lec ${lecNum}: ${rawTopic}`,
                        unit: 'Lecture Plan',
                        weightage,
                        suggestedDifficulty
                    });
                }
            }
        }
    }

    return topics;
}

/**
 * Generic heuristic parser for general tech roadmaps / external syllabi
 */
function parseGenericDocument(cleanedText) {
    const lines = cleanedText.split('\n').map(l => l.trim()).filter(l => l.length > 3);
    const topics = [];
    const seen = new Set();

    const bulletRegex = /^(?:[0-9]+\.[0-9]+|[•\-\*]|[\da-z]\))\s*(.+)/i;

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const match = line.match(bulletRegex);
        let topicName = null;

        if (match) {
            topicName = match[1].trim();
        } else if (line.length > 5 && line.length < 90 && /^[A-Z]/.test(line) && !line.endsWith('.')) {
            topicName = line;
        }

        if (topicName) {
            topicName = topicName.replace(/[:;,\-]+$/, '').trim();
            const key = topicName.toLowerCase();
            if (!seen.has(key) && topicName.length >= 4) {
                seen.add(key);
                const { weightage, suggestedDifficulty } = estimateTopicMetrics(topicName);
                topics.push({
                    name: topicName,
                    unit: 'General',
                    weightage,
                    suggestedDifficulty
                });
            }
        }
    }

    return topics;
}

/**
 * Main parser entry point
 * @param {Buffer} buffer - File buffer from req.file.buffer
 */
async function parsePdfSyllabus(buffer) {
    const data = await pdfParse(buffer);
    const totalPages = data.numpages;
    const cleanedText = cleanPdfText(data.text);

    // Check if it's an official University Course Handout (CHO)
    const isCHO = cleanedText.includes('Syllabus of the Course') || 
                  cleanedText.includes('Course Plan') || 
                  cleanedText.includes('Course Handout') ||
                  cleanedText.includes('Lecture Plan');

    let topics = [];
    if (isCHO) {
        topics = parseUniversityCHO(cleanedText);
    }

    // Fallback if CHO parsing yielded few items or document is a general roadmap
    if (topics.length < 3) {
        const genericTopics = parseGenericDocument(cleanedText);
        topics = topics.concat(genericTopics);
    }

    return {
        totalPages,
        topicCount: topics.length,
        topics
    };
}

module.exports = {
    parsePdfSyllabus,
    cleanPdfText,
    parseUniversityCHO,
    parseGenericDocument
};
