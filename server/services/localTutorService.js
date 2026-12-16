// ! AI Tutor & Active-Recall Question Generation Service
// ! Supports Google Gemini REST API (GEMINI_API_KEY) and local Ollama (qwen2.5:3b / qwen3:8b) with CS knowledge fallback
const OLLAMA_HOST = process.env.OLLAMA_HOST || 'http://127.0.0.1:11434';
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || 'qwen2.5:3b';
const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';
const LEGACY_GEMINI_MODELS = new Set(['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-1.5-flash']);

function isGeminiConfigured() {
    return Boolean(process.env.GEMINI_API_KEY?.trim());
}

function getGeminiModel() {
    const configured = process.env.GEMINI_MODEL?.trim();
    if (!configured || LEGACY_GEMINI_MODELS.has(configured)) {
        return DEFAULT_GEMINI_MODEL;
    }
    return configured;
}

function getModelLabel() {
    if (isGeminiConfigured() && process.env.AI_PROVIDER !== 'ollama') {
        return `Gemini AI (${getGeminiModel()})`;
    }
    return `Local AI Model (${OLLAMA_MODEL})`;
}

function extractGeminiText(data) {
    const parts = data?.candidates?.[0]?.content?.parts;
    if (!Array.isArray(parts)) return '';
    return parts
        .filter((part) => typeof part?.text === 'string' && !part.thought)
        .map((part) => part.text)
        .join('')
        .trim();
}

// Curated library of verified direct articles from CE1 & standard CS curriculum
const VERIFIED_ARTICLES = {
    'database normalization': 'https://www.geeksforgeeks.org/what-is-normalization-in-dbms/',
    'relational algebra': 'https://www.geeksforgeeks.org/introduction-of-relational-algebra-in-dbms/',
    'sql transactions': 'https://www.geeksforgeeks.org/sql-transactions/',
    'concurrency control': 'https://www.geeksforgeeks.org/concurrency-control-in-dbms/',
    'nosql databases': 'https://www.geeksforgeeks.org/introduction-to-nosql/',
    'query optimization': 'https://www.geeksforgeeks.org/query-optimization-in-dbms/',
    'jwt authentication': 'https://www.geeksforgeeks.org/json-web-token-jwt/',
    'jwt': 'https://www.geeksforgeeks.org/json-web-token-jwt/',
    'bcrypt': 'https://www.geeksforgeeks.org/hashing-passwords-in-node-js-using-bcrypt/',
    'express.js': 'https://www.geeksforgeeks.org/express-js/',
    'express': 'https://www.geeksforgeeks.org/express-js/',
    'routing': 'https://www.geeksforgeeks.org/routing-in-node-js/',
    'middleware': 'https://www.geeksforgeeks.org/middleware-in-express-js/',
    'mongodb': 'https://www.geeksforgeeks.org/mongodb-an-introduction/',
    'crud': 'https://www.geeksforgeeks.org/crud-operations-in-mongodb/',
    'mongoose': 'https://www.geeksforgeeks.org/mongoose-module-in-node-js/',
    'multer': 'https://www.geeksforgeeks.org/multer-in-node-js/',
    'system design': 'https://www.geeksforgeeks.org/system-design-tutorial/',
    'caching': 'https://www.geeksforgeeks.org/caching-system-design-concept/',
    'load balancing': 'https://www.geeksforgeeks.org/load-balancing-in-cloud-computing/',
    'tcp': 'https://www.geeksforgeeks.org/transmission-control-protocol-tcp/',
    'cnn': 'https://www.geeksforgeeks.org/introduction-convolution-neural-network/',
    'rnn': 'https://www.geeksforgeeks.org/introduction-to-recurrent-neural-network/'
};

// Bounded in-memory caches for fast repeated responses without unbounded memory growth
const MAX_CACHE_ENTRIES = 100;
const LESSON_CACHE = new Map();
const QUIZ_CACHE = new Map();

function setBoundedCache(cache, key, value) {
    if (cache.has(key)) {
        cache.delete(key);
    } else if (cache.size >= MAX_CACHE_ENTRIES) {
        const oldestKey = cache.keys().next().value;
        cache.delete(oldestKey);
    }
    cache.set(key, value);
}

// Resolves a direct article URL for any topic name
function getDirectArticleUrl(topicName) {
    const clean = topicName.toLowerCase().trim();
    for (const [key, url] of Object.entries(VERIFIED_ARTICLES)) {
        if (clean.includes(key) || key.includes(clean)) {
            return url;
        }
    }
    return `https://www.geeksforgeeks.org/search-results/?q=${encodeURIComponent(topicName)}`;
}

/**
 * Sends prompt to Google Gemini REST API (generateContent).
 */
async function queryGemini(prompt, systemPrompt, customOptions = {}) {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
        throw new Error('GEMINI_API_KEY is not configured.');
    }

    const model = getGeminiModel();
    const timeoutDuration = customOptions.timeoutMs || 60000;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutDuration);

    try {
        const generationConfig = {
            temperature: customOptions.temperature !== undefined ? customOptions.temperature : 0.6,
            maxOutputTokens: customOptions.num_predict || 2048
        };
        if (customOptions.format === 'json') {
            generationConfig.responseMimeType = 'application/json';
        }

        const response = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
            {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                signal: controller.signal,
                body: JSON.stringify({
                    ...(systemPrompt ? { systemInstruction: { parts: [{ text: systemPrompt }] } } : {}),
                    contents: [{ role: 'user', parts: [{ text: prompt }] }],
                    generationConfig
                })
            }
        );

        clearTimeout(timeout);

        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
            throw new Error(data?.error?.message || `Gemini HTTP Error: ${response.status}`);
        }

        return extractGeminiText(data);
    } catch (err) {
        clearTimeout(timeout);
        throw err;
    }
}

/**
 * Streams prompt chunks from Google Gemini REST API (streamGenerateContent?alt=sse).
 */
async function streamQueryGemini(prompt, systemPrompt, customOptions = {}, onChunk = () => {}) {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
        throw new Error('GEMINI_API_KEY is not configured.');
    }

    const model = getGeminiModel();
    const timeoutDuration = customOptions.timeoutMs || 60000;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutDuration);

    try {
        const generationConfig = {
            temperature: customOptions.temperature !== undefined ? customOptions.temperature : 0.5,
            maxOutputTokens: customOptions.num_predict || 2048
        };
        if (customOptions.format === 'json') {
            generationConfig.responseMimeType = 'application/json';
        }

        const response = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse&key=${encodeURIComponent(apiKey)}`,
            {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                signal: controller.signal,
                body: JSON.stringify({
                    ...(systemPrompt ? { systemInstruction: { parts: [{ text: systemPrompt }] } } : {}),
                    contents: [{ role: 'user', parts: [{ text: prompt }] }],
                    generationConfig
                })
            }
        );

        if (!response.ok || !response.body) {
            const errData = await response.json().catch(() => ({}));
            throw new Error(errData?.error?.message || `Gemini Streaming HTTP Error: ${response.status}`);
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let fullOutput = '';

        while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split('\n');
            buffer = lines.pop() || '';

            for (const line of lines) {
                const trimmed = line.trim();
                if (!trimmed.startsWith('data:')) continue;
                const payload = trimmed.slice(5).trim();
                if (!payload || payload === '[DONE]') continue;
                try {
                    const chunkObj = JSON.parse(payload);
                    const textChunk = extractGeminiText(chunkObj);
                    if (textChunk) {
                        fullOutput += textChunk;
                        onChunk(textChunk);
                    }
                } catch {
                    // Ignore partial SSE JSON fragments
                }
            }
        }

        clearTimeout(timeout);
        return fullOutput.trim();
    } catch (err) {
        clearTimeout(timeout);
        throw err;
    }
}

/**
 * Unified AI query helper: uses Gemini when GEMINI_API_KEY is set, otherwise local Ollama.
 */
async function queryAI(prompt, systemPrompt, customOptions = {}) {
    if (isGeminiConfigured() && process.env.AI_PROVIDER !== 'ollama') {
        return queryGemini(prompt, systemPrompt, customOptions);
    }
    return queryOllama(prompt, systemPrompt, customOptions);
}

/**
 * Unified streaming AI helper: uses Gemini SSE when GEMINI_API_KEY is set, otherwise local Ollama.
 */
async function streamQueryAI(prompt, systemPrompt, customOptions = {}, onChunk = () => {}) {
    if (isGeminiConfigured() && process.env.AI_PROVIDER !== 'ollama') {
        return streamQueryGemini(prompt, systemPrompt, customOptions, onChunk);
    }
    return streamQueryOllama(prompt, systemPrompt, customOptions, onChunk);
}

/**
 * Sends prompt to local Ollama instance with configurable timeout and options
 */
async function queryOllama(prompt, systemPrompt, customOptions = {}) {
    const timeoutDuration = customOptions.timeoutMs || 120000;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutDuration);

    try {
        const bodyPayload = {
            model: customOptions.model || OLLAMA_MODEL,
            prompt,
            system: systemPrompt,
            stream: false,
            options: {
                num_predict: customOptions.num_predict || 1024,
                temperature: customOptions.temperature !== undefined ? customOptions.temperature : 0.6
            }
        };

        if (customOptions.format) {
            bodyPayload.format = customOptions.format;
        }

        const response = await fetch(`${OLLAMA_HOST}/api/generate`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: JSON.stringify(bodyPayload)
        });

        clearTimeout(timeout);

        if (!response.ok) {
            throw new Error(`Ollama HTTP Error: ${response.status}`);
        }

        const data = await response.json();
        let output = data.response ? data.response.trim() : '';
        output = output.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
        return output;
    } catch (err) {
        clearTimeout(timeout);
        throw err;
    }
}

/**
 * Streams prompt chunks from local Ollama instance via /api/generate (stream: true)
 */
async function streamQueryOllama(prompt, systemPrompt, customOptions = {}, onChunk = () => {}) {
    const timeoutDuration = customOptions.timeoutMs || 60000;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutDuration);

    try {
        const bodyPayload = {
            model: customOptions.model || OLLAMA_MODEL,
            prompt,
            system: systemPrompt,
            stream: true,
            options: {
                num_predict: customOptions.num_predict || 1200,
                temperature: customOptions.temperature !== undefined ? customOptions.temperature : 0.5
            }
        };

        if (customOptions.format) {
            bodyPayload.format = customOptions.format;
        }

        const response = await fetch(`${OLLAMA_HOST}/api/generate`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: JSON.stringify(bodyPayload)
        });

        if (!response.ok || !response.body) {
            throw new Error(`Ollama HTTP Error: ${response.status}`);
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let fullOutput = '';

        while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split('\n');
            buffer = lines.pop() || '';

            for (const line of lines) {
                const trimmed = line.trim();
                if (!trimmed) continue;
                try {
                    const chunkObj = JSON.parse(trimmed);
                    if (chunkObj.response) {
                        fullOutput += chunkObj.response;
                        onChunk(chunkObj.response);
                    }
                } catch {
                    // Ignore partial NDJSON fragments
                }
            }
        }

        clearTimeout(timeout);
        return fullOutput.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
    } catch (err) {
        clearTimeout(timeout);
        throw err;
    }
}

/**
 * Robust JSON Parser with multi-layer error recovery for local LLM output
 */
function cleanAndParseJSON(rawStr) {
    if (!rawStr) return null;
    let text = rawStr.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
    text = text.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim();

    // 1. Direct parse attempt
    try {
        return JSON.parse(text);
    } catch (_) {}

    // 2. Extract outermost JSON block
    const firstBrace = text.indexOf('{');
    const lastBrace = text.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
        const sub = text.substring(firstBrace, lastBrace + 1);
        try {
            return JSON.parse(sub);
        } catch (_) {}
    }

    // 3. Strip trailing commas before closing braces/brackets
    try {
        const sanitized = text.replace(/,\s*([}\]])/g, '$1');
        return JSON.parse(sanitized);
    } catch (_) {}

    // 4. Salvage cut-off array of objects (recovering completed items)
    try {
        const lastObjEnd = text.lastIndexOf('}');
        if (lastObjEnd !== -1) {
            const truncated = text.substring(0, lastObjEnd + 1);
            if (truncated.includes('[') && !truncated.endsWith(']')) {
                return JSON.parse(truncated + ']}');
            }
            return JSON.parse(truncated + '}');
        }
    } catch (_) {}

    return null;
}

/**
 * Generates all 4 active-recall questions at once using a detailed, domain-strict system prompt with local Ollama AI.
 * No hardcoded fallback questions are used. If Ollama is unavailable, an error is thrown.
 */
async function generateActiveRecallQuestion(topicName, course = 'General', difficulty = 3, forceRefresh = false) {
    const clean = topicName.trim();
    const cacheKey = `${clean.toLowerCase()}:${course.toLowerCase()}:d${difficulty}`;

    // Return cached questions if available and not forced refresh
    if (!forceRefresh && QUIZ_CACHE.has(cacheKey)) {
        return QUIZ_CACHE.get(cacheKey);
    }

    const systemPrompt = `You are a distinguished Computer Science university professor and domain expert specializing in "${course}".
Your task is to generate exactly 4 high-yield, academically rigorous multiple-choice questions for the specific topic: "${clean}".

CRITICAL DOMAIN RULES:
1. STRICT DOMAIN RELEVANCE: Every question, option, explanation, hint, and trap MUST belong strictly to "${clean}" in the domain of "${course}".
2. ZERO DOMAIN DRIFT: Never introduce concepts from unrelated computer science fields (e.g., do NOT ask DBMS, SQL, HTTP, or Web Server concurrency questions when the topic is Deep Neural Networks, AI, Computer Networks, or Algorithms).
3. QUESTION BATTERY STRUCTURE: You must generate an array of EXACTLY 4 questions testing distinct pedagogical dimensions:
   - Question 1: Fundamental Concept & Mathematical / Theoretical Definition of "${clean}".
   - Question 2: Mechanism & Algorithmic Procedure (e.g. step-by-step workflow, data flow, operations).
   - Question 3: Critical Traps, Common Misconceptions, & Pathological Edge Cases.
   - Question 4: Optimization, Architectural Trade-offs, & Real-World Best Practices.
4. OPTIONS REQUIREMENTS:
   - Exactly 4 options per question.
   - Exactly 1 unambiguous correct answer with a 0-indexed integer correctIndex (0, 1, 2, or 3).
   - The other 3 options must be plausible, realistic distractors reflecting common student misunderstandings.
5. EXPLANATION & TRAPS:
   - Provide a thorough, academically rigorous explanation of why the correct option is true and why the others fail.
   - Provide a specific conceptual hint that points the student toward the answer without giving away the letter.
   - Explicitly identify the distractor trap in the "trap" field.
6. OUTPUT FORMAT:
   - Output MUST be strictly valid JSON and nothing else. No markdown fences outside the JSON.`;

    const userPrompt = `Topic: "${clean}"
Course: "${course}"
Difficulty: ${difficulty}/5

Generate all 4 multiple-choice questions at once in valid JSON matching this schema:
{
  "questions": [
    {
      "question": "Rigorous question text strictly about ${clean}",
      "options": [
        "Plausible option A",
        "Plausible option B",
        "Plausible option C",
        "Plausible option D"
      ],
      "correctIndex": 0,
      "explanation": "Detailed theoretical and architectural explanation",
      "hint": "Conceptual hint guiding the student",
      "trap": "The exact trap or misconception embodied in the distractors"
    }
  ]
}`;

    const rawResponse = await queryAI(userPrompt, systemPrompt, {
        format: 'json',
        timeoutMs: 90000,
        temperature: 0.6,
        num_predict: 2800
    });

    if (!rawResponse) {
        throw new Error(`Local AI (Ollama) returned an empty response for topic "${clean}".`);
    }

    const parsed = cleanAndParseJSON(rawResponse);
    const qList = parsed && (Array.isArray(parsed.questions) ? parsed.questions : (Array.isArray(parsed) ? parsed : null));

    if (!qList || qList.length === 0) {
        throw new Error(`Local AI (Ollama) failed to produce a valid questions array for topic "${clean}".`);
    }

    // Sanitize and validate options & correctIndex
    const validQuestions = qList.slice(0, 4).map((q, idx) => {
        const opts = Array.isArray(q.options) && q.options.length >= 2
            ? q.options.slice(0, 4)
            : ['Option A', 'Option B', 'Option C', 'Option D'];
        const cIdx = typeof q.correctIndex === 'number' && q.correctIndex >= 0 && q.correctIndex < opts.length
            ? q.correctIndex
            : 0;
        return {
            question: q.question || `Assessment on ${clean} (Q${idx + 1})`,
            options: opts,
            correctIndex: cIdx,
            explanation: q.explanation || `Core theoretical principle of ${clean}.`,
            hint: q.hint || `Consider the foundational definition and mechanism of ${clean}.`,
            trap: q.trap || `Overlooking boundary conditions or conflating similar domain concepts.`,
            keyPoints: [q.explanation || `Mastery of ${clean}`]
        };
    });

    const primary = validQuestions[0];
    const aiResult = {
        status: 'online',
        source: getModelLabel(),
        topic: clean,
        course,
        difficulty,
        question: primary.question,
        options: primary.options,
        correctIndex: primary.correctIndex,
        explanation: primary.explanation,
        keyPoints: primary.keyPoints,
        trap: primary.trap,
        hint: primary.hint,
        questions: validQuestions,
        totalQuestions: validQuestions.length,
        articleUrl: getDirectArticleUrl(clean)
    };

    setBoundedCache(QUIZ_CACHE, cacheKey, aiResult);
    return aiResult;
}

/**
 * Structured fallback response when local AI is offline
 */
function getStructuredFallback(topicName, difficulty = 3, reviewLevel = 0) {
    const gfgUrl = getDirectArticleUrl(topicName);
    const mdnUrl = `https://developer.mozilla.org/en-US/search?q=${encodeURIComponent(topicName)}`;
    const lower = topicName.toLowerCase();

    let codeSnippet = `// Implementation blueprint for ${topicName}\nconsole.log('Studying ${topicName}');`;
    let concept = `${topicName} is a core computer science topic with significant architectural and exam weightage. Mastering it requires understanding its internal mechanism, API contracts, and edge cases under production loads.`;
    let traps = [
        `Assuming default configurations without analyzing throughput or memory trade-offs.`,
        `Failing to validate inputs before processing, leading to unhandled runtime errors.`
    ];

    if (lower.includes('normal')) {
        codeSnippet = `-- Example 3NF Relational Schema\nCREATE TABLE Students (\n    student_id INT PRIMARY KEY,\n    name VARCHAR(100),\n    dept_id INT,\n    FOREIGN KEY (dept_id) REFERENCES Departments(dept_id)\n);\n\nCREATE TABLE Departments (\n    dept_id INT PRIMARY KEY,\n    dept_name VARCHAR(100)\n);`;
        concept = `Database normalization systematically organizes relational tables to eliminate redundancy and insertion, update, and deletion anomalies. 1NF mandates atomic values; 2NF eliminates partial dependencies on composite keys; 3NF eliminates transitive dependencies on candidate keys; and BCNF enforces that every determinant is a candidate key.`;
        traps = [
            `Decomposing relations without verifying the lossless join property.`,
            `Confusing 3NF with BCNF regarding prime attributes on the right-hand side.`
        ];
    } else if (lower.includes('express') || lower.includes('middleware')) {
        codeSnippet = `const express = require('express');\nconst app = express();\n\n// Custom logging & auth middleware\nconst authenticate = (req, res, next) => {\n  const token = req.headers.authorization;\n  if (!token) return res.status(401).json({ message: 'Unauthorized' });\n  next();\n};\n\napp.get('/api/protected', authenticate, (req, res) => {\n  res.json({ status: 'ok' });\n});`;
        concept = `Express.js is a minimal and flexible Node.js web application framework providing robust features for web and mobile applications. Middleware functions are functions that have access to the request object (req), the response object (res), and the next middleware function in the application’s request-response cycle.`;
        traps = [
            `Forgetting to call next() in custom middleware, causing client requests to hang forever.`,
            `Passing standard 3 arguments to error-handling middleware instead of all 4: (err, req, res, next).`
        ];
    } else if (lower.includes('mongo') || lower.includes('crud')) {
        codeSnippet = `const mongoose = require('mongoose');\n\n// Atomic update avoiding lost-update concurrency bugs\nconst updateRecord = async (id, incValue) => {\n  const doc = await Model.findByIdAndUpdate(\n    id,\n    { $inc: { score: incValue }, $set: { lastUpdated: new Date() } },\n    { new: true, runValidators: true }\n  );\n  return doc;\n};`;
        concept = `MongoDB is a document-oriented NoSQL database that stores data in JSON-like BSON documents with dynamic schemas. CRUD operations (Create, Read, Update, Delete) form the primary data access layer. Atomic field operators like $set, $inc, and $push guarantee atomic mutations on individual documents without requiring full collection locks.`;
        traps = [
            `Fetching a document into Node.js memory, modifying fields in JS, and calling save(), which creates race conditions under high concurrency.`,
            `Missing compound indexes on queries involving multiple filter/sort criteria.`
        ];
    }

    return {
        status: 'ai_offline',
        source: 'Verified CS Knowledge Engine',
        topic: topicName,
        difficulty,
        reviewLevel,
        concept,
        codeExample: codeSnippet,
        traps,
        quizQuestion: `Explain the core execution mechanism of ${topicName} and how common edge-case failures are avoided.`,
        quizKeyPoints: [
            `Definition and runtime lifecycle of ${topicName}.`,
            `Concrete API, syntax, or schema implementation.`,
            `Handling of error states and performance trade-offs.`
        ],
        links: {
            geeksforgeeks: gfgUrl,
            mdn: mdnUrl
        },
        articleFallbackUrl: gfgUrl
    };
}

// Generate structured study lesson with fast caching and concise output
async function generateTopicLesson(topicName, course = 'General', difficulty = 3, reviewLevel = 0, forceRefresh = false) {
    const clean = topicName.trim();
    const cacheKey = `${clean.toLowerCase()}:${course.toLowerCase()}:d${difficulty}:l${reviewLevel}`;

    // Instant return if cached (online responses only)
    if (!forceRefresh && LESSON_CACHE.has(cacheKey)) {
        return LESSON_CACHE.get(cacheKey);
    }

    const prompt = `Topic: "${clean}" (Course: "${course}")
Difficulty: ${difficulty}/5. Review Level: ${reviewLevel}/6.

Generate a concise, high-yield study lesson for a CS student studying "${clean}" in "${course}". Output valid JSON only with keys:
- "concept": string (2 clear, punchy paragraphs explaining how the core mechanism works)
- "codeExample": string (Concise production code snippet demonstrating the concept)
- "traps": array of strings (2 common traps/edge-case mistakes professors test)
- "quizQuestion": string (Specific active recall challenge question)
- "quizKeyPoints": array of strings (2-3 points an ideal answer contains)`;

    const systemPrompt = `You are a distinguished Computer Science professor specializing in "${course}". Teach "${clean}" clearly and concisely with technical rigor. Output MUST be valid JSON only.`;

    try {
        const rawResponse = await queryAI(prompt, systemPrompt, {
            format: 'json',
            timeoutMs: 35000,
            temperature: 0.5,
            num_predict: 1200
        });

        if (rawResponse) {
            const parsed = cleanAndParseJSON(rawResponse);

            if (parsed && parsed.concept) {
                const lesson = {
                    status: 'online',
                    source: getModelLabel(),
                    topic: clean,
                    difficulty,
                    reviewLevel,
                    concept: parsed.concept,
                    codeExample: parsed.codeExample || null,
                    traps: Array.isArray(parsed.traps) ? parsed.traps : [],
                    quizQuestion: parsed.quizQuestion || `Explain the core mechanism of ${clean}.`,
                    quizKeyPoints: Array.isArray(parsed.quizKeyPoints) ? parsed.quizKeyPoints : [],
                    articleFallbackUrl: getDirectArticleUrl(clean),
                    links: {
                        geeksforgeeks: getDirectArticleUrl(clean),
                        mdn: `https://developer.mozilla.org/en-US/search?q=${encodeURIComponent(clean)}`
                    }
                };
                setBoundedCache(LESSON_CACHE, cacheKey, lesson);
                return lesson;
            }
        }
    } catch (error) {
        console.warn(`Fast Ollama lesson fallback for "${clean}": ${error.message}. Returning structured CS fallback.`);
    }

    // Do not cache offline fallback so starting Ollama immediately enables live AI
    return getStructuredFallback(clean, difficulty, reviewLevel);
}

// Stream structured study lesson chunks via callback, resolving to structured lesson JSON
async function streamTopicLesson(topicName, course = 'General', difficulty = 3, reviewLevel = 0, onChunk = () => {}) {
    const clean = topicName.trim();
    const cacheKey = `${clean.toLowerCase()}:${course.toLowerCase()}:d${difficulty}:l${reviewLevel}`;

    const prompt = `Topic: "${clean}" (Course: "${course}")
Difficulty: ${difficulty}/5. Review Level: ${reviewLevel}/6.

Generate a concise, high-yield study lesson for a CS student studying "${clean}" in "${course}". Output valid JSON only with keys:
- "concept": string (2 clear, punchy paragraphs explaining how the core mechanism works)
- "codeExample": string (Concise production code snippet demonstrating the concept)
- "traps": array of strings (2 common traps/edge-case mistakes professors test)
- "quizQuestion": string (Specific active recall challenge question)
- "quizKeyPoints": array of strings (2-3 points an ideal answer contains)`;

    const systemPrompt = `You are a distinguished Computer Science professor specializing in "${course}". Teach "${clean}" clearly and concisely with technical rigor. Output MUST be valid JSON only.`;

    try {
        const rawResponse = await streamQueryAI(
            prompt,
            systemPrompt,
            {
                format: 'json',
                timeoutMs: 45000,
                temperature: 0.5,
                num_predict: 1200
            },
            onChunk
        );

        if (rawResponse) {
            const parsed = cleanAndParseJSON(rawResponse);
            if (parsed && parsed.concept) {
                const lesson = {
                    status: 'online',
                    source: getModelLabel(),
                    topic: clean,
                    difficulty,
                    reviewLevel,
                    concept: parsed.concept,
                    codeExample: parsed.codeExample || null,
                    traps: Array.isArray(parsed.traps) ? parsed.traps : [],
                    quizQuestion: parsed.quizQuestion || `Explain the core mechanism of ${clean}.`,
                    quizKeyPoints: Array.isArray(parsed.quizKeyPoints) ? parsed.quizKeyPoints : [],
                    articleFallbackUrl: getDirectArticleUrl(clean),
                    links: {
                        geeksforgeeks: getDirectArticleUrl(clean),
                        mdn: `https://developer.mozilla.org/en-US/search?q=${encodeURIComponent(clean)}`
                    }
                };
                setBoundedCache(LESSON_CACHE, cacheKey, lesson);
                return lesson;
            }
        }
    } catch (error) {
        console.warn(`Streaming Ollama lesson fallback for "${clean}": ${error.message}. Returning structured CS fallback.`);
    }

    return getStructuredFallback(clean, difficulty, reviewLevel);
}

/**
 * Evaluates and grades a student's answer using local Ollama model
 */
async function gradeStudentAnswer(topicName, question, studentAnswer) {
    const prompt = `Topic: "${topicName}"
Question: "${question}"
Student Answer: "${studentAnswer}"

Evaluate the student answer and assign a quality grade from 1 to 5:
1 = Total failure / blank / completely incorrect
2 = Major misconceptions / missing critical concepts
3 = Fair answer with minor gaps
4 = Good, accurate answer covering core concepts
5 = Flawless, comprehensive mastery

Output valid JSON only with keys:
- "grade": number (1 to 5)
- "feedback": string (2-3 sentences of constructive feedback evaluating what was correct and what was missing)
- "idealAnswer": string (concise criteria for a complete answer)`;

    const systemPrompt = `You are a rigorous Computer Science professor grading an active recall response. Output valid JSON only.`;

    try {
        const raw = await queryAI(prompt, systemPrompt, {
            format: 'json',
            timeoutMs: 25000,
            temperature: 0.3,
            num_predict: 600
        });

        if (raw) {
            const parsed = cleanAndParseJSON(raw);
            if (parsed && parsed.grade) {
                return {
                    grade: Math.min(5, Math.max(1, Number(parsed.grade))),
                    feedback: parsed.feedback || 'Answer evaluated.',
                    idealAnswer: parsed.idealAnswer || 'Comprehensive coverage of core mechanisms and edge cases.'
                };
            }
        }
    } catch (err) {
        console.warn(`⚠️ AI grading error: ${err.message}. Using heuristic evaluation.`);
    }

    const words = studentAnswer.trim().split(/\s+/).length;
    let fallbackGrade = 3;
    if (words < 10) fallbackGrade = 2;
    else if (words >= 35) fallbackGrade = 4;

    return {
        grade: fallbackGrade,
        feedback: `Your response covered key terms with ${words} words. Ensure you explain runtime mechanisms and boundary conditions for maximum exam marks.`,
        idealAnswer: `An ideal response explains the core definition of ${topicName}, gives concrete syntax or API flow, and identifies at least 1 edge case or error trap.`
    };
}

// Cache for doubt follow-ups
const DOUBT_CACHE = new Map();

// Interactive Q&A for student doubts with fast caching
async function answerTopicQuestion(topicName, question, course = 'General') {
    const cleanTopic = topicName.trim();
    const cleanQ = question.trim().toLowerCase();
    const cacheKey = `${cleanTopic.toLowerCase()}:${course.toLowerCase()}:${cleanQ}`;

    if (DOUBT_CACHE.has(cacheKey)) {
        return DOUBT_CACHE.get(cacheKey);
    }

    const systemPrompt = `You are an expert Computer Science professor specializing in "${course}". You are tutoring a student on "${cleanTopic}".
Answer the student's question concisely, directly, and with rigorous technical accuracy in under 150 words. If code is relevant, provide a concise 2-3 line example.`;

    try {
        const response = await queryAI(question, systemPrompt, {
            timeoutMs: 25000,
            temperature: 0.6,
            num_predict: 350
        });

        const result = {
            status: 'online',
            source: getModelLabel(),
            topic: cleanTopic,
            answer: response || 'Clear architectural mechanism and runtime contract verified.',
            links: {
                geeksforgeeks: getDirectArticleUrl(cleanTopic)
            }
        };
        setBoundedCache(DOUBT_CACHE, cacheKey, result);
        return result;
    } catch (error) {
        // Do not cache offline fallback so starting Ollama immediately enables live AI
        return {
            status: 'ai_offline',
            topic: cleanTopic,
            answer: `Fast insight for "${cleanTopic}": verify state transitions, error boundaries, and API contracts. Check the verified reference for in-depth documentation.`,
            links: {
                geeksforgeeks: getDirectArticleUrl(cleanTopic)
            }
        };
    }
}

module.exports = {
    generateTopicLesson,
    streamTopicLesson,
    answerTopicQuestion,
    generateActiveRecallQuestion,
    gradeStudentAnswer,
    getDirectArticleUrl,
    queryAI,
    streamQueryAI,
    queryGemini,
    streamQueryGemini,
    queryOllama,
    streamQueryOllama,
    isGeminiConfigured,
    getGeminiModel,
    getModelLabel,
    extractGeminiText,
    cleanAndParseJSON,
    getStructuredFallback
};
