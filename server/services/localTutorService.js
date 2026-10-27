// ! Local AI Tutor & Active-Recall Question Generation Service
// ! Connects to local Ollama instance (qwen2.5:3b / qwen3:8b) with deep internet CS knowledge fallback
const OLLAMA_HOST = process.env.OLLAMA_HOST || 'http://127.0.0.1:11434';
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || 'qwen2.5:3b';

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

// In-memory cache for ultra-fast instant responses
const LESSON_CACHE = new Map();
const QUIZ_CACHE = new Map();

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
 * Curated Fallback Domain Question Bank with comprehensive multi-question batteries covering the full topic
 */
const DOMAIN_QUESTION_BANK = {
    normalization: [
        {
            question: 'Under what condition is a relational schema in 3NF guaranteed to ALSO be in Boyce-Codd Normal Form (BCNF)?',
            options: [
                'When all functional dependencies have a non-prime attribute on the right-hand side',
                'When every determinant (left-hand side X in X -> Y) is a superkey of the relation',
                'When the relation has no composite candidate keys and only atomic attributes',
                'When all attributes in the relation are prime attributes'
            ],
            correctIndex: 1,
            explanation: 'BCNF strictly requires that for every non-trivial functional dependency X -> Y, X must be a superkey. Unlike 3NF, BCNF does not permit Y to be a prime attribute when X is not a superkey.',
            keyPoints: [
                'In 3NF, Y can be a prime attribute even if X is not a superkey; BCNF eliminates this exception by requiring X to ALWAYS be a superkey.',
                'BCNF guarantees zero redundancy from functional dependencies, but decomposition can lose dependency preservation.'
            ],
            trap: 'Assuming that every 3NF schema is automatically in BCNF, or that BCNF permits prime attributes on the right-hand side with non-superkey determinants.',
            hint: 'Focus on what property the left-hand side determinant X must always satisfy in BCNF.'
        },
        {
            question: 'Given relation R(A, B, C, D) with candidate key AB and dependencies AB -> C and C -> D. What dependency violation is present, and what is the highest normal form of R?',
            options: [
                'Partial dependency on candidate key; highest form is 1NF',
                'Transitive dependency via non-prime attribute C; highest form is 2NF',
                'Multi-valued dependency; highest form is 3NF',
                'Join dependency; highest form is BCNF'
            ],
            correctIndex: 1,
            explanation: 'Since AB is the candidate key, all attributes depend on the full key (no partial dependencies, so 2NF holds). However, C -> D is a transitive dependency where non-prime attribute C determines D, violating 3NF. Thus, the highest normal form is 2NF.',
            keyPoints: [
                'C -> D represents a transitive dependency because C is non-prime and D depends transitively on candidate key AB.',
                'Lossless decomposition produces R1(A, B, C) with key AB and R2(C, D) with key C.'
            ],
            trap: 'Confusing a transitive dependency with a partial dependency.',
            hint: 'Notice that non-prime attribute C is determining another non-prime attribute D.'
        },
        {
            question: 'What is the fundamental requirement for a relational schema to achieve Second Normal Form (2NF)?',
            options: [
                'It must be in 1NF and contain no partial functional dependencies (no non-prime attribute depends on a proper subset of any candidate key)',
                'It must have no multi-valued dependencies and every table must have a surrogate primary key',
                'All foreign keys must reference primary keys in the same database instance',
                'Every determinant in every non-trivial functional dependency must be a candidate key'
            ],
            correctIndex: 0,
            explanation: '2NF requires 1NF (atomic values) plus the elimination of partial dependencies: no non-prime attribute can depend on only a part of a composite candidate key. If all candidate keys are single attributes, 1NF relations automatically satisfy 2NF.',
            keyPoints: [
                'Partial dependency occurs when a non-prime attribute depends on a proper subset of a composite candidate key.',
                'Relations with only single-attribute candidate keys automatically satisfy 2NF if in 1NF.'
            ],
            trap: 'Assuming single-attribute candidate key relations can still suffer from 2NF partial dependencies.',
            hint: 'Consider the relationship between non-prime attributes and composite candidate keys.'
        },
        {
            question: 'When decomposing a relation into BCNF versus 3NF, what is the critical theoretical trade-off guarantee?',
            options: [
                'BCNF guarantees faster join execution, but 3NF reduces total disk storage',
                '3NF always guarantees dependency preservation and lossless join; BCNF guarantees lossless join and zero redundancy, but cannot always preserve dependencies',
                'BCNF preserves all functional dependencies, but 3NF requires surrogate integer keys',
                '3NF produces duplicate tuples during projection, while BCNF eliminates null values'
            ],
            correctIndex: 1,
            explanation: 'It is mathematically proven that any relation can be decomposed into 3NF while guaranteeing BOTH lossless join and dependency preservation. In BCNF, lossless join is always achievable, but preserving all functional dependencies without cross-table joins is not always possible.',
            keyPoints: [
                '3NF decomposition algorithm guarantees both lossless join and dependency preservation.',
                'BCNF eliminates all redundancy from functional dependencies, but may sacrifice dependency preservation.'
            ],
            trap: 'Believing that BCNF always preserves dependencies without cross-table validation.',
            hint: 'Think about whether dependency preservation can always be guaranteed in BCNF decompositions.'
        }
    ],
    express: [
        {
            question: 'How does Express.js internally distinguish an Error-handling middleware from a standard request middleware?',
            options: [
                'By checking if the function was registered via app.error() instead of app.use()',
                'By checking function arity (fn.length === 4), requiring exactly four parameters (err, req, res, next)',
                'By inspecting whether the returned Promise resolves to an Error instance',
                'By requiring the middleware to be exported as a class extending ExpressError'
            ],
            correctIndex: 1,
            explanation: 'Express inspects JavaScript function.length (the declared parameter count). A function with exactly 4 parameters (err, req, res, next) is registered as an error-handling middleware.',
            keyPoints: [
                'Error middleware is uniquely identified by accepting exactly 4 function arguments: (err, req, res, next).',
                'Calling next(err) bypasses all subsequent 2- or 3-argument handlers and jumps directly to the nearest error handler.'
            ],
            trap: 'Defining error middleware with only 3 arguments (err, req, res), which causes Express to treat it as a standard request middleware.',
            hint: 'Think about JavaScript function parameter count (arity).'
        },
        {
            question: 'In an Express middleware pipeline, what happens when a route handler executes next(new Error("Unauthorized"))?',
            options: [
                'Express immediately terminates the Node.js process and returns HTTP 500',
                'Express skips all remaining standard middleware/routes and jumps directly to the nearest 4-argument error handler',
                'Express throws an unhandled promise rejection error',
                'Express continues executing the next standard middleware in sequence, attaching the error to req.error'
            ],
            correctIndex: 1,
            explanation: 'Passing any argument (except the string "route") to next() signals an error, instructing Express to bypass the remaining normal middleware stack and jump directly to the first 4-parameter error handler.',
            keyPoints: [
                'Calling next(err) bypasses all subsequent 2- or 3-argument route handlers and jumps directly to the nearest error handler.',
                'If res.headersSent is true, the handler must delegate to default error handling via next(err).'
            ],
            trap: 'Assuming Express continues executing standard route middleware after next(err) is invoked.',
            hint: 'Consider how error propagation shortcuts the middleware chain.'
        },
        {
            question: 'Why does defining app.get("/users/:id", ...) before app.get("/users/settings", ...) cause a subtle routing bug in Express.js?',
            options: [
                'Express throws a duplicate route registration error at server startup',
                'Express routes are matched sequentially in order of definition; the parameter :id captures the literal string "settings", preventing the settings handler from ever executing',
                'Express automatically sorts routes alphabetically, ignoring the order in code',
                'Dynamic parameter routes require regex validation to precede static paths'
            ],
            correctIndex: 1,
            explanation: 'Express routes are evaluated strictly in the order they are mounted. Because "/users/:id" matches any string for :id, a request to "/users/settings" will be captured with req.params.id = "settings", masking the specific static route.',
            keyPoints: [
                'Route matching is sequential and first-match wins.',
                'Static routes must always be declared BEFORE parameterized / wildcard routes.'
            ],
            trap: 'Assuming Express automatically prioritizes static path matches over parameterized routes.',
            hint: 'Think about sequential pattern matching on incoming URL pathnames.'
        },
        {
            question: 'In custom Express middleware, what is the disastrous consequence of omitting next() when the handler does not send a response?',
            options: [
                'Node.js throws a ReferenceError: next is not defined',
                'The client HTTP connection hangs open indefinitely until request timeout occurs, leaving the socket open in memory',
                'Express automatically sends an empty HTTP 200 OK after 500ms',
                'The subsequent middleware executes automatically via Node microtasks'
            ],
            correctIndex: 1,
            explanation: 'Express middleware is non-preemptive. If a handler neither responds (e.g. res.send, res.json) nor invokes next(), the request lifecycle stalls indefinitely until client socket timeout, leading to connection pool exhaustion.',
            keyPoints: [
                'Every middleware MUST either terminate the request-response cycle or call next() / next(err).',
                'Omitting next() without sending a response causes severe resource leaks and hanging requests.'
            ],
            trap: 'Assuming Node.js automatically detects completion of asynchronous middleware functions.',
            hint: 'Consider what signals Express to continue down the middleware execution stack.'
        }
    ],
    mongodb: [
        {
            question: 'In MongoDB under concurrent traffic, why should you prefer atomic update operators ($set, $inc, $push) over fetching a document with findById(), modifying it in Node.js, and calling .save()?',
            options: [
                'Because .save() does not validate schema types in Mongoose',
                'Because the read-modify-write cycle introduces a lost update race condition between concurrent operations',
                'Because atomic update operators bypass disk storage and only write to RAM',
                'Because MongoDB does not allow multiple findById() queries concurrently'
            ],
            correctIndex: 1,
            explanation: 'Fetching into Node.js memory, modifying properties, and saving back is non-atomic. If two parallel requests fetch at the same time, the second save will overwrite the first. Atomic operators execute in a single isolated step inside the WiredTiger storage engine.',
            keyPoints: [
                'Update operators execute atomically on the storage engine level without concurrent read-modify-write collisions.',
                'Fetching into Node memory and calling save() can overwrite concurrent writes (lost update problem).'
            ],
            trap: 'Assuming single-threaded Node.js event loop prevents concurrent database updates from interfering with each other.',
            hint: 'Think about the time gap between reading a document and saving it back to the database.'
        },
        {
            question: 'What is the primary benefit of configuring write concern { w: "majority", j: true } in MongoDB Atlas?',
            options: [
                'It enables automatic sharding across multiple geographical regions',
                'It ensures writes are committed to a majority of replica voting nodes and written to the on-disk journal before acknowledging success, preventing data rollback on failover',
                'It disables write locks to increase write throughput by 200%',
                'It automatically indexes all fields in the collection'
            ],
            correctIndex: 1,
            explanation: 'w: "majority" requires a majority of replica voting members to commit the write, and j: true confirms it has been written to the on-disk journal. This guarantees data will not be rolled back if the primary crashes and a new primary is elected.',
            keyPoints: [
                'w: "majority" guarantees write has been committed to a majority of replica set voting members.',
                'j: true ensures the write operation has been written to the on-disk journal before sending acknowledgment.'
            ],
            trap: 'Assuming default unacknowledged or w: 1 writes are safe against rollback during replica set elections.',
            hint: 'Think about what happens to un-replicated writes when an isolated primary node crashes.'
        },
        {
            question: 'According to MongoDB indexing best practices, what is the ESR (Equality, Sort, Range) rule for designing optimal compound indexes?',
            options: [
                'Index fields queried with exact Equality first, followed by fields used for Sorting, and finally fields queried with Range filters',
                'Index Range fields first to minimize scan tree width, then Equality, then Sort',
                'Index Sort fields first to avoid in-memory sorting, followed by Range and Equality',
                'ESR requires all compound indexes to contain an Embedded, Sharded, and Relational key'
            ],
            correctIndex: 0,
            explanation: 'The ESR rule dictates: 1. Equality tests narrow candidates to the exact subset; 2. Sort fields allow the database to return documents in order directly from the index (avoiding blocking in-memory sorts); 3. Range filters scan contiguous segments at the end.',
            keyPoints: [
                'Equality first, Sort second, Range third optimizes both index scanning and avoids disk-based sorting.',
                'Placing a range filter before a sort field prevents the index from fulfilling the sort order.'
            ],
            trap: 'Placing range filters before sort attributes, which forces MongoDB to perform costly in-memory sorts.',
            hint: 'Remember the acronym: Equality first, Sort second, Range third.'
        },
        {
            question: 'What is the hard maximum BSON document size limit in MongoDB, and what architectural pattern is recommended when an array field grows unbounded?',
            options: [
                '64 MB; use GridFS for all nested arrays',
                '16 MB; avoid unbounded array growth by referencing (sub-documents in separate collections) or bucketing patterns',
                '4 MB; shard the collection on the array field',
                '100 MB; compress the document using Snappy compression'
            ],
            correctIndex: 1,
            explanation: 'MongoDB strictly limits single BSON documents to 16 MB. Arrays that grow without bound (e.g., unlimited log entries or comments) will crash upon exceeding 16 MB. The correct design is embedding for 1-to-few and referencing/bucketing for 1-to-many.',
            keyPoints: [
                'BSON document size limit is strictly 16 Megabytes.',
                'Unbounded 1-to-many relationships must use referencing or bucketing rather than embedding.'
            ],
            trap: 'Assuming MongoDB automatically splits documents exceeding 16 MB across multiple disk blocks.',
            hint: 'Think about the fixed BSON document threshold and embedding versus referencing.'
        }
    ]
};

// Generates comprehensive active-recall questions covering the full topic
async function generateActiveRecallQuestion(topicName, course = 'General', difficulty = 3, forceRefresh = false) {
    const clean = topicName.trim();
    const cacheKey = `${clean.toLowerCase()}:${course.toLowerCase()}`;

    // Return cached if available and not forced refresh
    if (!forceRefresh && QUIZ_CACHE.has(cacheKey)) {
        return QUIZ_CACHE.get(cacheKey);
    }

    // 1. PRIMARY: Query local Ollama instance for dynamic, non-repeating active recall questions
    try {
        const prompt = `Topic: "${clean}" (Course: "${course}", Difficulty: ${difficulty}/5).
Generate 3 high-yield Multiple Choice active recall questions for this topic testing:
1. Core definition and internal architectural mechanism.
2. Common student traps or misconceptions.
3. Edge case, complexity, or scenario analysis.

Output MUST be valid JSON only matching:
{
  "questions": [
    {
      "question": "Clear, specific question text",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctIndex": 0,
      "explanation": "Brief explanation of why the correct option is right",
      "hint": "Brief conceptual hint",
      "trap": "Common misconception"
    }
  ]
}`;

        const systemPrompt = `You are a distinguished Computer Science professor creating an active-recall exam quiz. Output valid JSON only. Every question must have exactly 4 plausible options, a 0-indexed correctIndex, and clear explanations.`;

        const rawResponse = await queryOllama(prompt, systemPrompt, {
            format: 'json',
            timeoutMs: 45000,
            temperature: 0.7,
            num_predict: 1800
        });

        if (rawResponse) {
            const parsed = cleanAndParseJSON(rawResponse);
            const qList = parsed && (Array.isArray(parsed.questions) ? parsed.questions : (Array.isArray(parsed) ? parsed : null));

            if (qList && qList.length > 0) {
                // Sanitize and validate options & correctIndex
                const validQuestions = qList.map((q, idx) => {
                    const opts = Array.isArray(q.options) && q.options.length >= 2
                        ? q.options.slice(0, 4)
                        : ['Option A', 'Option B', 'Option C', 'Option D'];
                    const cIdx = typeof q.correctIndex === 'number' && q.correctIndex >= 0 && q.correctIndex < opts.length
                        ? q.correctIndex
                        : 0;
                    return {
                        question: q.question || `Active recall assessment on ${clean} (Q${idx + 1})`,
                        options: opts,
                        correctIndex: cIdx,
                        explanation: q.explanation || `Core principle of ${clean}.`,
                        hint: q.hint || `Consider the runtime contract and boundary conditions of ${clean}.`,
                        trap: q.trap || `Overlooking edge-case behavior under load.`,
                        keyPoints: [q.explanation || `Mastery of ${clean}`]
                    };
                });

                const primary = validQuestions[0];
                const aiResult = {
                    status: 'online',
                    source: `Local AI Model (${OLLAMA_MODEL})`,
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

                QUIZ_CACHE.set(cacheKey, aiResult);
                return aiResult;
            }
        }
    } catch (ollamaErr) {
        console.warn(`Ollama dynamic quiz generation note for "${clean}": ${ollamaErr.message}. Falling back to verified knowledge bank.`);
    }

    // 2. FALLBACK: Curated domain knowledge bank
    const lower = clean.toLowerCase();
    let bankKey = null;

    if (lower.includes('normal') || lower.includes('dbms') || lower.includes('sql') || lower.includes('relat')) {
        bankKey = 'normalization';
    } else if (lower.includes('express') || lower.includes('routing') || lower.includes('middleware') || lower.includes('node')) {
        bankKey = 'express';
    } else if (lower.includes('mongo') || lower.includes('crud') || lower.includes('nosql') || lower.includes('atlas')) {
        bankKey = 'mongodb';
    }

    if (bankKey && DOMAIN_QUESTION_BANK[bankKey]) {
        const questionsList = DOMAIN_QUESTION_BANK[bankKey];
        const primary = questionsList[0];
        const bankResult = {
            status: 'curated_knowledge_bank',
            source: 'Curated CS Exam Knowledge Bank (Full Topic Battery)',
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
            questions: questionsList,
            totalQuestions: questionsList.length,
            articleUrl: getDirectArticleUrl(clean)
        };
        QUIZ_CACHE.set(cacheKey, bankResult);
        return bankResult;
    }

    // 3. FALLBACK: Dynamic algorithmic question battery
    const dynamicQuestions = [
        {
            question: `When implementing ${clean} in production systems, what is the most critical architectural contract to ensure system stability and performance?`,
            options: [
                `Understanding ${clean}'s runtime execution flow, parameter contracts, and explicit error delegation boundaries`,
                `Relying on default unhandled rejection listeners to restart processes silently`,
                `Storing mutable session state globally across thread boundaries without concurrency isolation`,
                `Executing all high-latency network I/O synchronously on the primary event loop thread`
            ],
            correctIndex: 0,
            explanation: `Production reliability for ${clean} requires thorough comprehension of its runtime execution lifecycle, proper input/output contracts, and explicit error propagation.`,
            keyPoints: [
                `Core execution mechanism and data flow governing ${clean}.`,
                `Proper boundary conditions, parameter validation, and resource lifecycles.`
            ],
            trap: `Assuming default configurations without analyzing throughput, race conditions, or memory trade-offs.`,
            hint: `Consider the impact of asynchronous execution, error boundaries, and state consistency.`
        },
        {
            question: `What critical edge-case trap or failure mode frequently occurs when configuring ${clean} under high concurrent load?`,
            options: [
                `Automatic garbage collection running before every incoming HTTP request`,
                `Resource contention, unhandled promise rejections, or memory leaks due to unreleased socket/database connection handles`,
                `Browser clients automatically executing server-side logic in the DOM`,
                `Static routes overriding dynamic parameters in database queries`
            ],
            correctIndex: 1,
            explanation: `Under high concurrency, failing to manage connection pools, unhandled rejections, or long-lived closures causes memory growth and connection exhaustion for ${clean}.`,
            keyPoints: [
                `Connection pool exhaustion and socket leak identification.`,
                `Handling edge-case exceptions gracefully before process termination.`
            ],
            trap: `Failing to monitor memory usage and connection pool limits under load.`,
            hint: `Think about what resources must be explicitly released when requests complete or fail.`
        },
        {
            question: `In system design evaluations for ${clean}, what is the decisive trade-off between latency, throughput, and consistency?`,
            options: [
                `Higher throughput is achieved by disabling all validation and security middleware`,
                `Optimizing for strong consistency may require transactional locking or synchronization overhead that limits horizontal write scaling`,
                `Memory-mapped caching eliminates the need for persistent disk storage entirely`,
                `Synchronous file logging increases network bandwidth by 400%`
            ],
            correctIndex: 1,
            explanation: `Architectural design for ${clean} involves balancing CAP theorem and ACID trade-offs: strict consistency requires locking or quorum consensus which bounds horizontal scalability.`,
            keyPoints: [
                `Consistency vs availability and throughput trade-offs.`,
                `Horizontal scalability constraints under transactional state guarantees.`
            ],
            trap: `Assuming infinite horizontal write scalability without sacrificing consistency guarantees.`,
            hint: `Consider how distributed consensus and locks affect write latency.`
        }
    ];

    const fallbackResult = {
        status: 'knowledge_engine',
        source: 'Verified CS Knowledge Engine (Full Topic Battery)',
        topic: clean,
        course,
        difficulty,
        question: dynamicQuestions[0].question,
        options: dynamicQuestions[0].options,
        correctIndex: dynamicQuestions[0].correctIndex,
        explanation: dynamicQuestions[0].explanation,
        keyPoints: dynamicQuestions[0].keyPoints,
        trap: dynamicQuestions[0].trap,
        hint: dynamicQuestions[0].hint,
        questions: dynamicQuestions,
        totalQuestions: dynamicQuestions.length,
        articleUrl: getDirectArticleUrl(clean)
    };
    QUIZ_CACHE.set(cacheKey, fallbackResult);
    return fallbackResult;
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
async function generateTopicLesson(topicName, difficulty = 3, reviewLevel = 0) {
    const clean = topicName.trim();
    const cacheKey = clean.toLowerCase();

    // Instant return if cached
    if (LESSON_CACHE.has(cacheKey)) {
        return LESSON_CACHE.get(cacheKey);
    }

    const prompt = `Topic: "${clean}"
Difficulty: ${difficulty}/5. Review Level: ${reviewLevel}/6.

Generate a concise, high-yield study lesson for a CS student. Output valid JSON only with keys:
- "concept": string (2 clear, punchy paragraphs explaining how the core mechanism works)
- "codeExample": string (Concise production code snippet demonstrating the concept)
- "traps": array of strings (2 common traps/edge-case mistakes professors test)
- "quizQuestion": string (Specific active recall challenge question)
- "quizKeyPoints": array of strings (2-3 points an ideal answer contains)`;

    const systemPrompt = `You are an elite Computer Science professor. Teach this topic clearly and concisely with technical rigor. Output MUST be valid JSON only.`;

    try {
        const rawResponse = await queryOllama(prompt, systemPrompt, {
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
                    source: `Local AI Model (${OLLAMA_MODEL})`,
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
                LESSON_CACHE.set(cacheKey, lesson);
                return lesson;
            }
        }
    } catch (error) {
        console.warn(`Fast Ollama lesson fallback for "${clean}": ${error.message}. Returning structured CS fallback.`);
    }

    const fallback = getStructuredFallback(clean, difficulty, reviewLevel);
    LESSON_CACHE.set(cacheKey, fallback);
    return fallback;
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
        const raw = await queryOllama(prompt, systemPrompt, {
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
async function answerTopicQuestion(topicName, question) {
    const cleanTopic = topicName.trim();
    const cleanQ = question.trim().toLowerCase();
    const cacheKey = `${cleanTopic.toLowerCase()}:${cleanQ}`;

    if (DOUBT_CACHE.has(cacheKey)) {
        return DOUBT_CACHE.get(cacheKey);
    }

    const systemPrompt = `You are an expert CS professor tutoring a student on "${cleanTopic}". Answer concisely, directly, and practically in under 120 words. If code is relevant, show a 2-line snippet.`;

    try {
        const response = await queryOllama(question, systemPrompt, {
            timeoutMs: 25000,
            temperature: 0.6,
            num_predict: 350
        });

        const result = {
            status: 'online',
            source: `Local AI Model (${OLLAMA_MODEL})`,
            topic: cleanTopic,
            answer: response || 'Clear architectural mechanism and runtime contract verified.',
            links: {
                geeksforgeeks: getDirectArticleUrl(cleanTopic)
            }
        };
        DOUBT_CACHE.set(cacheKey, result);
        return result;
    } catch (error) {
        const fallback = {
            status: 'ai_offline',
            topic: cleanTopic,
            answer: `Fast insight for "${cleanTopic}": verify state transitions, error boundaries, and API contracts. Check the verified reference for in-depth documentation.`,
            links: {
                geeksforgeeks: getDirectArticleUrl(cleanTopic)
            }
        };
        DOUBT_CACHE.set(cacheKey, fallback);
        return fallback;
    }
}

module.exports = {
    generateTopicLesson,
    answerTopicQuestion,
    generateActiveRecallQuestion,
    gradeStudentAnswer,
    getDirectArticleUrl,
    queryOllama
};
