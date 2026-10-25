// ! local AI tutor service connecting to local Ollama instance (qwen3:8b)
// ! with direct GeeksforGeeks / MDN reference links as fallback
const OLLAMA_HOST = process.env.OLLAMA_HOST || 'http://127.0.0.1:11434';
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || 'qwen3:8b';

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
    'mongodb': 'https://www.geeksforgeeks.org/mongodb-an-introduction/',
    'mongoose': 'https://www.geeksforgeeks.org/mongoose-module-in-node-js/',
    'multer': 'https://www.geeksforgeeks.org/multer-in-node-js/'
};

/**
 * Resolves a direct article URL for any topic name
 */
function getDirectArticleUrl(topicName) {
    const clean = topicName.toLowerCase().trim();
    for (const [key, url] of Object.entries(VERIFIED_ARTICLES)) {
        if (clean.includes(key) || key.includes(clean)) {
            return url;
        }
    }
    // Dynamic fallback to direct GeeksforGeeks search results
    return `https://www.geeksforgeeks.org/search-results/?q=${encodeURIComponent(topicName)}`;
}

/**
 * Sends prompt to local Ollama instance with 120s timeout and sufficient token headroom
 */
async function queryOllama(prompt, systemPrompt) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 120000); // 120s timeout for local CPU inference

    try {
        const response = await fetch(`${OLLAMA_HOST}/api/generate`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: JSON.stringify({
                model: OLLAMA_MODEL,
                prompt,
                system: systemPrompt,
                stream: false,
                options: {
                    num_predict: 1024, // Generous budget so thinking tokens don't exhaust response
                    temperature: 0.6
                }
            })
        });

        clearTimeout(timeout);

        if (!response.ok) {
            throw new Error(`Ollama HTTP Error: ${response.status}`);
        }

        const data = await response.json();
        
        // Return response text
        let output = data.response ? data.response.trim() : '';
        output = output.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
        return output;
    } catch (err) {
        clearTimeout(timeout);
        throw err;
    }
}

/**
 * Fallback response when local AI is offline or unreachable
 * Returns direct GeeksforGeeks / DevDocs reference links instead of fake text
 */
function getArticleFallback(topicName, reason = 'Local AI service is currently unavailable.') {
    const gfgUrl = getDirectArticleUrl(topicName);
    const mdnUrl = `https://developer.mozilla.org/en-US/search?q=${encodeURIComponent(topicName)}`;

    return {
        status: 'ai_offline',
        source: 'GeeksforGeeks / Developer Direct Reference',
        topic: topicName,
        message: `${reason} Open the verified article directly below:`,
        links: {
            geeksforgeeks: gfgUrl,
            mdn: mdnUrl
        },
        content: `### 📖 Study Resource for: ${topicName}

The local AI model is currently offline or busy. You can access the complete verified study guide directly on **GeeksforGeeks**:

👉 **[Read Full Article on GeeksforGeeks](${gfgUrl})**  
👉 **[Search on MDN Web Docs](${mdnUrl})**`
    };
}

/**
 * Generates structured study lesson using local Qwen3, or returns direct article link
 */
async function generateTopicLesson(topicName, difficulty = 3, reviewLevel = 0) {
    const systemPrompt = `You are an elite Computer Science professor. Teach this topic clearly in concise Markdown.
Structure your response into:
1. 💡 Core Concept (Intuitive explanation in 2-3 sentences)
2. ⚙️ Technical Blueprint (Architecture, code or execution flow)
3. ⚠️ Common Exam Traps (What professors frequently test or trick students on)
4. 🧠 Active-Recall Quiz (One high-yield question with answer)`;

    const prompt = `Topic: "${topicName}"
Difficulty: ${difficulty}/5. Review Level: ${reviewLevel}/6.
Please teach this topic directly.`;

    try {
        const aiResponse = await queryOllama(prompt, systemPrompt);
        if (!aiResponse) {
            return getArticleFallback(topicName, 'Model produced empty output.');
        }

        return {
            status: 'online',
            source: `Local AI Model (${OLLAMA_MODEL})`,
            topic: topicName,
            difficulty,
            reviewLevel,
            articleFallbackUrl: getDirectArticleUrl(topicName),
            content: aiResponse
        };
    } catch (error) {
        console.warn(`⚠️ Ollama connection error: ${error.message}`);
        return getArticleFallback(topicName, 'Local Ollama model timed out or is not responding.');
    }
}

/**
 * Interactive Q&A for student follow-up questions
 */
async function answerTopicQuestion(topicName, question) {
    const systemPrompt = `You are a CS professor tutoring a student on "${topicName}". Answer concisely and directly in under 150 words.`;

    try {
        const response = await queryOllama(question, systemPrompt);
        return {
            status: 'online',
            source: `Local AI Model (${OLLAMA_MODEL})`,
            topic: topicName,
            answer: response || 'Unable to generate answer at this time.'
        };
    } catch (error) {
        return {
            status: 'ai_offline',
            topic: topicName,
            answer: `Local AI is currently offline. Refer directly to: ${getDirectArticleUrl(topicName)}`
        };
    }
}

module.exports = {
    generateTopicLesson,
    answerTopicQuestion,
    getDirectArticleUrl
};
