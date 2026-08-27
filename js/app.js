const STORAGE_KEY = 'study_matrix_topics';

const getSavedTopics = () => {
    try {
        return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
    } catch (e) {
        return [];
    }
};

const getCurrentUser = () => {
    try {
        return JSON.parse(localStorage.getItem('currentUser'));
    } catch (e) {
        return null;
    }
};

const formatLocalDate = (date) => {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
};

const mockSyllabus = {
    ST1: [
        { name: "Database Normalization", weightage: 15 },
        { name: "Relational Algebra", weightage: 10 }
    ],
    ST2: [
        { name: "SQL Transactions", weightage: 20 },
        { name: "Concurrency Control", weightage: 15 }
    ],
    FA: [
        { name: "Entity-Relationship Diagrams", weightage: 10 },
        { name: "Relational Schema Design", weightage: 12 },
        { name: "SQL Basics & DDL", weightage: 8 }
    ],
    ETE: [
        { name: "NoSQL Databases", weightage: 10 },
        { name: "Query Optimization", weightage: 25 },
        { name: "Database Normalization", weightage: 15 }
    ]
};

// Get timer HTML helper for countdown/status display
const getTimerHTML = (t) => {
    if (t.reviewLevel === 6) {
        return `<span class="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 text-[10px]">Fully Mastered</span>`;
    }
    if (t.nextReviewTime) {
        const diff = t.nextReviewTime - Date.now();
        if (diff <= 0) {
            return `<span class="px-2 py-0.5 rounded bg-rose-500/20 text-rose-400 text-[10px] animate-pulse">Review Due</span>`;
        } else {
            const secs = Math.ceil(diff / 1000);
            const display = secs < 60 ? `${secs}s` : secs < 3600 ? `${Math.floor(secs / 60)}m ${secs % 60}s` : `${Math.ceil(secs / 3600)}h`;
            return `<span class="px-2 py-0.5 rounded bg-amber-500/20 text-amber-400 text-[10px]">Due in ${display}</span>`;
        }
    }
    return `<span class="px-2 py-0.5 rounded bg-slate-800 text-slate-500 text-[10px]">Ready</span>`;
};

// Fetch GeeksforGeeks article summary and direct link
async function fetchGFGArticle(topicName) {
    const db = {
        "Database Normalization": {
            desc: "Database Normalization is the process of organizing data in a database to reduce redundancy and improve data integrity. It involves dividing large tables into smaller ones and defining relationships, following Normal Forms (1NF, 2NF, 3NF, BCNF).",
            url: "https://www.geeksforgeeks.org/what-is-normalization-in-dbms/"
        },
        "Relational Algebra": {
            desc: "Relational Algebra is a procedural query language used as a theoretical foundation for relational databases. It consists of operations like Select (σ), Project (π), Union (∪), Set Difference (-), and Cartesian Product.",
            url: "https://www.geeksforgeeks.org/introduction-of-relational-algebra-in-dbms/"
        },
        "SQL Transactions": {
            desc: "A database transaction is a unit of database processing that must be treated as atomic, consistent, isolated, and durable (ACID properties). It represents a sequence of SQL statements executed as a single logical unit.",
            url: "https://www.geeksforgeeks.org/sql-transactions/"
        },
        "Concurrency Control": {
            desc: "Concurrency Control in DBMS ensures that transactions are executed concurrently without violating data integrity. Common techniques include locking, timestamping, and optimistic concurrency control.",
            url: "https://www.geeksforgeeks.org/concurrency-control-in-dbms/"
        },
        "NoSQL Databases": {
            desc: "NoSQL databases store data in formats other than tables (document, key-value, graph, column-family). They are highly scalable and designed for big data, real-time web, and modern cloud infrastructures.",
            url: "https://www.geeksforgeeks.org/introduction-to-nosql/"
        },
        "Query Optimization": {
            desc: "Query Optimization is a function of database engines that attempts to find the most efficient execution plan for executing a SQL query. It evaluates multiple plans based on disk I/O and CPU cost.",
            url: "https://www.geeksforgeeks.org/query-optimization-in-dbms/"
        }
    };
    
    // Exact match search
    let key = Object.keys(db).find(k => k.toLowerCase() === topicName.toLowerCase());
    let isPartial = false;
    
    // Partial substring match if exact not found
    if (!key) {
        key = Object.keys(db).find(k => 
            k.toLowerCase().includes(topicName.toLowerCase()) || 
            topicName.toLowerCase().includes(k.toLowerCase())
        );
        if (key) {
            isPartial = true;
        }
    }
    
    let url = "";
    if (key) {
        url = db[key].url;
    } else {
        const slug = topicName.toLowerCase()
            .trim()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/(^-|-$)/g, '');
        url = `https://www.geeksforgeeks.org/${slug}/`;
    }
    return {
        title: topicName,
        matchedTitle: key || topicName,
        extract: key ? db[key].desc : `Learn about "${topicName}" directly on GeeksforGeeks. Tutorials cover database design concepts, programming fundamentals, code implementations, and computer science syllabus topics.`,
        url: url,
        exists: !!key,
        isPartial: isPartial
    };
}

document.addEventListener('DOMContentLoaded', () => {
    // Auth guard check
    const currentUser = getCurrentUser();
    if (!currentUser) return window.location.href = 'login.html';

    // DOM Selectors
    const examSelector = document.getElementById('exam-type');
    const checkboxList = document.getElementById('syllabus-checkbox-list');
    const topicForm = document.getElementById('topic-selector-form');
    const customTopicForm = document.getElementById('custom-topic-form');
    const priorityList = document.getElementById('priority-list');
    
    // Stats Elements
    const totalTopicsEl = document.getElementById('total-topics-stat');
    const masteredCountEl = document.getElementById('mastered-count-stat');
    const totalWeightageEl = document.getElementById('total-weightage-stat');
    const coveragePercentageEl = document.getElementById('coverage-percentage');
    const coverageBarEl = document.getElementById('coverage-bar');

    // Drawer Elements
    const wikiDrawer = document.getElementById('wiki-drawer');
    const wikiBackdrop = document.getElementById('wiki-drawer-backdrop');
    const closeDrawerBtn = document.getElementById('close-drawer-btn');
    const wikiPanel = document.getElementById('wiki-panel');

    // Countdown Elements and logic
    const countdownDaysEl = document.getElementById('countdown-days');
    const countdownLabelEl = document.getElementById('countdown-label');
    const examDatePicker = document.getElementById('exam-date-picker');

    if (examDatePicker && countdownDaysEl && countdownLabelEl) {
        const defaultDate = new Date();
        defaultDate.setDate(defaultDate.getDate() + 14);
        const defaultDateStr = formatLocalDate(defaultDate);
        
        const savedDate = localStorage.getItem('study_matrix_exam_date') || defaultDateStr;
        examDatePicker.value = savedDate;

        const updateCountdown = () => {
            const val = examDatePicker.value;
            if (!val) return;
            const [y, m, d] = val.split('-').map(Number);
            const selectedDate = new Date(y, m - 1, d);
            const today = new Date();
            today.setHours(0,0,0,0);
            selectedDate.setHours(0,0,0,0);
            
            const diffTime = selectedDate - today;
            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
            
            if (diffDays < 0) {
                countdownDaysEl.innerText = "0";
                countdownLabelEl.innerText = "exam passed";
            } else if (diffDays === 0) {
                countdownDaysEl.innerText = "Today";
                countdownLabelEl.innerText = "is exam day!";
            } else {
                countdownDaysEl.innerText = diffDays;
                countdownLabelEl.innerText = diffDays === 1 ? "day remaining" : "days remaining";
            }
        };

        updateCountdown();
        examDatePicker.addEventListener('change', (e) => {
            localStorage.setItem('study_matrix_exam_date', e.target.value);
            updateCountdown();
        });
    }

    // FA Date Picker and Reminder Days logic
    const faDatePicker = document.getElementById('fa-date-picker');
    const faReminderDaysInput = document.getElementById('fa-reminder-days');

    if (faDatePicker && faReminderDaysInput) {
        // Default FA date is 7 days from now
        const defaultFaDate = new Date();
        defaultFaDate.setDate(defaultFaDate.getDate() + 7);
        const defaultFaDateStr = formatLocalDate(defaultFaDate);

        const savedFaDate = localStorage.getItem('study_matrix_fa_date') || defaultFaDateStr;
        const savedFaDays = localStorage.getItem('study_matrix_fa_reminder_days') || "3";

        faDatePicker.value = savedFaDate;
        faReminderDaysInput.value = savedFaDays;

        faDatePicker.addEventListener('change', (e) => {
            localStorage.setItem('study_matrix_fa_date', e.target.value);
        });

        faReminderDaysInput.addEventListener('change', (e) => {
            localStorage.setItem('study_matrix_fa_reminder_days', e.target.value);
        });
        faReminderDaysInput.addEventListener('input', (e) => {
            localStorage.setItem('study_matrix_fa_reminder_days', e.target.value);
        });
    }

    // PDF Upload Elements and logic
    const pdfInput = document.getElementById('syllabus-pdf-input');
    const pdfFileInfo = document.getElementById('pdf-file-info');
    const pdfFileName = document.getElementById('pdf-file-name');
    const removePdfBtn = document.getElementById('remove-pdf-btn');

    if (pdfInput && pdfFileInfo && pdfFileName) {
        pdfInput.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) {
                pdfFileName.innerText = file.name;
                pdfFileInfo.classList.remove('hidden');
            }
        });

        removePdfBtn?.addEventListener('click', () => {
            pdfInput.value = '';
            pdfFileInfo.classList.add('hidden');
        });
    }

    // Render checkbox list on exam dropdown change
    examSelector.addEventListener('change', (e) => {
        const topics = mockSyllabus[e.target.value] || [];
        checkboxList.innerHTML = topics.length 
            ? topics.map((t, i) => `
                <div class="flex items-center gap-3 py-1.5 px-2 rounded-lg hover:bg-slate-800/40">
                    <input type="checkbox" id="topic-${i}" value='${JSON.stringify(t)}' class="topic-checkbox w-5 h-5 rounded border border-white/20 bg-slate-950/60 checked:bg-indigo-500 checked:border-indigo-500 appearance-none flex items-center justify-center cursor-pointer transition-all after:content-['✓'] after:text-white after:text-[10px] after:font-bold after:hidden checked:after:block">
                    <label for="topic-${i}" class="text-slate-300 font-medium cursor-pointer flex-1 flex justify-between select-none">
                        <span>${t.name}</span>
                        <span class="text-indigo-400 font-bold">${t.weightage} marks</span>
                    </label>
                </div>`).join('')
            : `<p class="text-slate-500 italic text-center py-4">No topics found.</p>`;
        updateStats();
    });

    // Import selected syllabus topics to storage
    topicForm.addEventListener('submit', (e) => {
        e.preventDefault();
        
        const fileSelected = pdfInput && pdfInput.files && pdfInput.files.length > 0;
        const checkboxes = document.querySelectorAll('.topic-checkbox:checked');
        
        if (!checkboxes.length && !fileSelected) {
            return alert('Select at least one syllabus topic or upload a PDF.');
        }

        if (fileSelected) {
            alert(`Syllabus PDF "${pdfInput.files[0].name}" uploaded! Advanced AI parsing and syllabus topic extraction features are scheduled for the next update.`);
            pdfInput.value = '';
            pdfFileInfo.classList.add('hidden');
        }

        if (checkboxes.length) {
            const saved = getSavedTopics();
            for (const checkbox of checkboxes) {
                const { name, weightage } = JSON.parse(checkbox.value);
                if (saved.some(t => t.name.toLowerCase() === name.toLowerCase())) continue;

                saved.push({
                    id: Date.now().toString() + Math.random().toString(36).substring(2, 6),
                    name,
                    marks: weightage,
                    difficulty: 3,
                    priorityScore: parseFloat((weightage / 3).toFixed(2)),
                    reviewLevel: 0,
                    nextReviewTime: null
                });
            }

            saved.sort((a, b) => b.priorityScore - a.priorityScore);
            localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
            renderTopics(saved);
            // Uncheck checkboxes instead of resetting the whole form to preserve selected exam & coverage state
            checkboxes.forEach(cb => cb.checked = false);
            updateStats();
        }
    });

    // Add custom topic to storage
    if (customTopicForm) {
        customTopicForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const name = document.getElementById('custom-name').value.trim();
            const marks = parseInt(document.getElementById('custom-weightage').value);
            const difficulty = parseInt(document.getElementById('custom-difficulty').value);

            if (!name || isNaN(marks) || isNaN(difficulty)) return;
            const saved = getSavedTopics();
            if (saved.some(t => t.name.toLowerCase() === name.toLowerCase())) return alert('Topic already exists.');

            saved.push({
                id: Date.now().toString() + Math.random().toString(36).substring(2, 6),
                name,
                marks,
                difficulty,
                priorityScore: parseFloat((marks / difficulty).toFixed(2)),
                reviewLevel: 0,
                nextReviewTime: null
            });

            saved.sort((a, b) => b.priorityScore - a.priorityScore);
            localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
            renderTopics(saved);
            customTopicForm.reset();
            updateStats();
        });
    }

    // Render topic queue cards
    const renderTopics = (topics) => {
        if (!topics.length) {
            priorityList.innerHTML = `
                <div class="bg-[#141e37]/45 backdrop-blur-[16px] border border-dashed border-slate-800 shadow-[0_8px_32px_0_rgba(0,0,0,0.37)] rounded-2xl p-8 text-center">
                    <h4 class="text-slate-300 font-bold mb-1">Queue is empty</h4>
                    <p class="text-slate-500 text-xs">Add syllabus topics to generate your study plan.</p>
                </div>`;
            return;
        }

        priorityList.innerHTML = topics.map(t => {
            const badgeColor = t.priorityScore >= 8 ? 'bg-rose-500/15 text-rose-400 border-rose-500/30' : t.priorityScore >= 4 ? 'bg-amber-500/10 text-amber-400 border-amber-500/20' : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20';
            const mastery = t.reviewLevel === 6 ? 'Fully Mastered' : t.reviewLevel > 0 ? `Level ${t.reviewLevel} Mastered` : 'Not Reviewed';
            return `
                <div class="bg-[#141e37]/45 backdrop-blur-[16px] border border-slate-800/80 shadow-[0_8px_32px_0_rgba(0,0,0,0.37)] rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div class="flex-1 space-y-2">
                        <div class="flex flex-wrap items-center gap-2.5">
                            <span class="px-2.5 py-0.5 rounded-full text-xs font-bold border ${badgeColor}">Score: ${t.priorityScore}</span>
                            <h4 class="text-base font-bold text-white tracking-tight">${t.name}</h4>
                            <span class="text-xs text-slate-400 font-medium">• ${t.marks} marks</span>
                        </div>
                        <div class="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs">
                            <div class="flex items-center gap-2">
                                <span class="text-slate-400">Difficulty:</span>
                                <select data-id="${t.id}" class="difficulty-select bg-slate-900 border border-slate-800 rounded-lg px-2 py-0.5 text-xs text-indigo-350 cursor-pointer">
                                    ${[1, 2, 3, 4, 5].map(v => `<option value="${v}" ${t.difficulty === v ? 'selected' : ''}>${v}</option>`).join('')}
                                </select>
                            </div>
                            <span class="text-slate-300 font-medium">Status: ${mastery}</span>
                            <div id="timer-${t.id}">${getTimerHTML(t)}</div>
                        </div>
                    </div>
                    <div class="flex items-center gap-2">
                        <button class="review-btn bg-indigo-500/10 hover:bg-indigo-500 text-indigo-400 hover:text-white px-3 py-2 rounded-xl text-xs font-semibold" data-topic="${t.name}">Learn</button>
                        <button class="done-btn bg-emerald-500/10 hover:bg-emerald-500 text-emerald-400 hover:text-white px-3 py-2 rounded-xl text-xs font-semibold" data-id="${t.id}">Review ✓</button>
                        <button class="delete-btn bg-slate-800 hover:bg-rose-950/40 text-slate-400 hover:text-rose-400 p-2 rounded-xl" data-id="${t.id}">
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor" class="w-4 h-4"><path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                        </button>
                    </div>
                </div>`;
        }).join('');
    };

    // Calculate stats and syllabus coverage percentage
    const updateStats = () => {
        const saved = getSavedTopics();
        totalTopicsEl.innerText = saved.length;
        totalWeightageEl.innerText = `${saved.reduce((sum, t) => sum + t.marks, 0)} marks`;
        masteredCountEl.innerText = saved.filter(t => t.reviewLevel > 0).length;

        // Update FA queue count
        const faQueueCountEl = document.getElementById('fa-queue-count');
        if (faQueueCountEl) {
            const faNames = mockSyllabus.FA.map(t => t.name.toLowerCase());
            const count = saved.filter(t => faNames.includes(t.name.toLowerCase())).length;
            faQueueCountEl.innerText = count;
        }

        const exam = examSelector.value;
        if (exam) {
            const names = (mockSyllabus[exam] || []).map(t => t.name.toLowerCase());
            let totalProgress = 0;
            (mockSyllabus[exam] || []).forEach(syllabusTopic => {
                const userTopic = saved.find(t => t.name.toLowerCase() === syllabusTopic.name.toLowerCase());
                if (userTopic) {
                    // Base 20% coverage for adding topic, up to 100% progressively as review level increases
                    totalProgress += 0.2 + 0.8 * ((userTopic.reviewLevel || 0) / 6);
                }
            });
            const pct = names.length ? Math.round((totalProgress / names.length) * 100) : 0;
            coveragePercentageEl.innerText = `${pct}%`;
            coverageBarEl.style.width = `${pct}%`;
        } else {
            // Calculate overall coverage across all mockSyllabus topics combined
            const allSyllabusTopics = [];
            const seen = new Set();
            Object.values(mockSyllabus).flat().forEach(t => {
                const lower = t.name.toLowerCase();
                if (!seen.has(lower)) {
                    seen.add(lower);
                    allSyllabusTopics.push(t);
                }
            });
            
            let totalProgress = 0;
            allSyllabusTopics.forEach(syllabusTopic => {
                const userTopic = saved.find(t => t.name.toLowerCase() === syllabusTopic.name.toLowerCase());
                if (userTopic) {
                    totalProgress += 0.2 + 0.8 * ((userTopic.reviewLevel || 0) / 6);
                }
            });
            const pct = allSyllabusTopics.length ? Math.round((totalProgress / allSyllabusTopics.length) * 100) : 0;
            coveragePercentageEl.innerText = `${pct}%`;
            coverageBarEl.style.width = `${pct}%`;
        }
    };

    // Handle clicks inside the Priority List (Learn, Done, Delete)
    priorityList.addEventListener('click', async (e) => {
        const target = e.target;
        const deleteBtn = target.closest('.delete-btn');
        const reviewBtn = target.closest('.review-btn');
        const doneBtn = target.closest('.done-btn');

        let saved = getSavedTopics();

        if (deleteBtn) {
            saved = saved.filter(t => t.id !== deleteBtn.getAttribute('data-id'));
            localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
            renderTopics(saved);
            updateStats();
        }

        if (reviewBtn) {
            const topic = reviewBtn.getAttribute('data-topic');
            wikiDrawer.classList.remove('translate-x-full');
            wikiBackdrop.classList.remove('opacity-0', 'pointer-events-none');
            wikiPanel.innerHTML = `<div class="flex flex-col items-center py-20"><div class="w-8 h-8 border-4 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin mb-4"></div><p class="text-slate-400 text-sm">Searching GeeksforGeeks...</p></div>`;
            
            const { title, matchedTitle, extract, url, exists, isPartial } = await fetchGFGArticle(topic);
            if (exists) {
                const subtitleHTML = isPartial ? `<p class="text-xs text-indigo-400 font-medium italic mb-2">Showing related article: ${matchedTitle}</p>` : '';
                wikiPanel.innerHTML = `
                    <div class="space-y-6">
                        <div>
                            <h2 class="text-xl font-bold text-white pb-1">${title}</h2>
                            ${subtitleHTML}
                            <div class="border-b border-slate-800 w-full mt-2"></div>
                        </div>
                        <p class="text-slate-300 leading-relaxed text-sm">${extract}</p>
                        <a href="${url}" target="_blank" class="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl px-5 py-2.5 text-xs font-semibold shadow-md transition duration-200">
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor" class="w-4 h-4">
                                <path stroke-linecap="round" stroke-linejoin="round" d="M13.5 6H5.25A2.25 2.25 0 003 8.25v10.5A2.25 2.25 0 005.25 21h10.5A2.25 2.25 0 0018 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25" />
                            </svg>
                            Open GeeksforGeeks Article
                        </a>
                    </div>`;
            } else {
                const gfgSearchUrl = `https://www.geeksforgeeks.org/search-results/?q=${encodeURIComponent(topic)}`;
                const googleSearchUrl = `https://www.google.com/search?q=${encodeURIComponent(topic)}`;
                wikiPanel.innerHTML = `
                    <div class="space-y-6">
                        <h2 class="text-xl font-bold text-white border-b border-slate-800 pb-3">${title}</h2>
                        
                        <div class="bg-amber-500/10 border border-amber-500/20 rounded-xl p-4 flex items-start gap-3">
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor" class="w-5 h-5 text-amber-400 shrink-0 mt-0.5">
                                <path stroke-linecap="round" stroke-linejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                            </svg>
                            <div>
                                <h4 class="text-sm font-semibold text-amber-300">Not Found on GeeksforGeeks</h4>
                                <p class="text-xs text-slate-400 mt-1">This custom topic is not in the pre-indexed database.</p>
                            </div>
                        </div>

                        <p class="text-slate-300 leading-relaxed text-sm">
                            Would you like to search GeeksforGeeks using custom keywords, or search on Google instead?
                        </p>

                        <div class="space-y-3 bg-slate-950/40 border border-slate-800 rounded-2xl p-4">
                            <div>
                                <label for="search-keywords" class="block text-slate-400 text-[10px] font-bold uppercase tracking-wider mb-1.5">GeeksforGeeks Search Keywords</label>
                                <input type="text" id="search-keywords" class="w-full bg-slate-900 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-500" value="${title}">
                            </div>
                            
                            <a id="search-gfg-btn" href="${gfgSearchUrl}" target="_blank" class="w-full inline-flex items-center justify-center gap-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl px-5 py-3 text-sm font-bold shadow-md transition duration-200">
                                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor" class="w-4 h-4">
                                    <path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
                                </svg>
                                Search GeeksforGeeks
                            </a>
                        </div>

                        <div class="flex flex-col gap-2 pt-2">
                            <a href="${googleSearchUrl}" target="_blank" class="w-full inline-flex items-center justify-center gap-2 bg-slate-800/80 hover:bg-slate-700/80 text-slate-400 hover:text-slate-350 border border-slate-700/50 rounded-xl px-5 py-2.5 text-xs font-semibold transition duration-200">
                                <svg class="w-3.5 h-3.5 fill-current text-slate-400" viewBox="0 0 24 24">
                                    <path d="M12.24 10.285V14.4h6.887c-.648 2.41-2.519 4.113-5.136 4.113-3.41 0-6.19-2.772-6.19-6.19 0-3.41 2.78-6.19 6.19-6.19 1.56 0 2.97.57 4.07 1.53l3.05-3.05C19.125 1.95 15.96 1 12.24 1 6.046 1 1 6.046 1 12.24s5.046 11.24 11.24 11.24c6.262 0 11.127-4.4 11.127-11.24 0-.756-.076-1.485-.227-1.955H12.24z"/>
                                </svg>
                                Search on Google
                            </a>
                            <a href="${url}" target="_blank" class="w-full inline-flex items-center justify-center gap-2 bg-slate-900 hover:bg-slate-850 text-slate-500 hover:text-slate-400 border border-slate-800/55 rounded-xl px-5 py-2 text-[10px] font-semibold transition duration-200">
                                Try direct slug URL anyway
                            </a>
                        </div>
                    </div>`;

                // Add dynamic update listener to update search link
                const keywordsInput = document.getElementById('search-keywords');
                const gfgBtn = document.getElementById('search-gfg-btn');
                if (keywordsInput && gfgBtn) {
                    keywordsInput.addEventListener('input', (event) => {
                        const val = event.target.value.trim();
                        gfgBtn.href = `https://www.geeksforgeeks.org/search-results/?q=${encodeURIComponent(val)}`;
                    });
                }
            }
        }

        if (doneBtn) {
            const id = doneBtn.getAttribute('data-id');
            const topic = saved.find(t => t.id === id);
            if (topic) {
                topic.reviewLevel = Math.min((topic.reviewLevel || 0) + 1, 6);
                // Intervals: 0m, 1m, 5m, 1h, 1d, 3d, 7d
                const intervals = [0, 60 * 1000, 5 * 60 * 1000, 3600 * 1000, 24 * 3600 * 1000, 3 * 24 * 3600 * 1000, 7 * 24 * 3600 * 1000];
                topic.nextReviewTime = Date.now() + intervals[topic.reviewLevel];
                localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
                renderTopics(saved);
                updateStats();
            }
        }
    });

    // Handle dynamic difficulty dropdown updates
    priorityList.addEventListener('change', (e) => {
        if (e.target.classList.contains('difficulty-select')) {
            const id = e.target.getAttribute('data-id');
            const diff = parseInt(e.target.value);
            const saved = getSavedTopics();
            const topic = saved.find(t => t.id === id);
            if (topic) {
                topic.difficulty = diff;
                topic.priorityScore = parseFloat((topic.marks / diff).toFixed(2));
                saved.sort((a, b) => b.priorityScore - a.priorityScore);
                localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
                renderTopics(saved);
                updateStats();
            }
        }
    });

    // Slide-out Drawer Close events
    const closeDrawer = () => {
        wikiDrawer.classList.add('translate-x-full');
        wikiBackdrop.classList.add('opacity-0', 'pointer-events-none');
    };
    closeDrawerBtn?.addEventListener('click', closeDrawer);
    wikiBackdrop?.addEventListener('click', closeDrawer);

    // Email Reminder Modal Logic
    const emailModalBackdrop = document.getElementById('email-modal-backdrop');
    const emailModal = document.getElementById('email-modal');
    const emailFaReminderBtn = document.getElementById('email-fa-reminder-btn');
    const closeEmailModalBtn = document.getElementById('close-email-modal-btn');
    const cancelEmailBtn = document.getElementById('cancel-email-btn');
    const sendSimulatedBtn = document.getElementById('send-simulated-btn');
    const sendMailtoBtn = document.getElementById('send-mailto-btn');
    
    const emailToPreview = document.getElementById('email-to-preview');
    const emailSubjectPreview = document.getElementById('email-subject-preview');
    const emailBodyPreview = document.getElementById('email-body-preview');
    
    const emailToast = document.getElementById('email-toast');
    const toastMessage = document.getElementById('toast-message');

    let currentEmailBody = "";
    let currentEmailSubject = "";
    let recipientEmail = "";

    const openEmailModal = () => {
        const user = getCurrentUser() || { email: "student@example.com" };
        recipientEmail = user.email;

        const faDateVal = document.getElementById('fa-date-picker')?.value;
        const reminderDaysVal = parseInt(document.getElementById('fa-reminder-days')?.value) || 3;
        
        let faDateStr = "Not Set";
        let reminderDateStr = "Not Set";
        let daysLeftStr = "";

        if (faDateVal) {
            const [y, m, d] = faDateVal.split('-').map(Number);
            const faDate = new Date(y, m - 1, d);
            faDate.setHours(0,0,0,0);
            faDateStr = faDate.toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
            
            const reminderDate = new Date(faDate);
            reminderDate.setDate(reminderDate.getDate() - reminderDaysVal);
            reminderDateStr = reminderDate.toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

            const today = new Date();
            today.setHours(0,0,0,0);
            const diffTime = faDate - today;
            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
            if (diffDays < 0) {
                daysLeftStr = `(Exam passed)`;
            } else if (diffDays === 0) {
                daysLeftStr = `(Today is Exam Day!)`;
            } else {
                daysLeftStr = `(in ${diffDays} days)`;
            }
        }

        currentEmailSubject = `[Study Matrix] FA Study Reminder - Coming up ${daysLeftStr}`;
        
        // Find FA topics
        const saved = getSavedTopics();
        const faNames = mockSyllabus.FA.map(t => t.name.toLowerCase());
        const userFaTopics = saved.filter(t => faNames.includes(t.name.toLowerCase()));
        
        let body = `Hi there!\n\n`;
        body += `This is your scheduled study reminder for your upcoming Formative Assessment (FA).\n\n`;
        body += `FA Exam Date: ${faDateStr} ${daysLeftStr}\n`;
        body += `Reminder Schedule: ${reminderDaysVal} day${reminderDaysVal === 1 ? '' : 's'} early (on ${reminderDateStr})\n\n`;
        body += `Here is your priority study plan to help you prepare:\n\n`;
        
        if (userFaTopics.length > 0) {
            body += `Your active FA Study Queue (ordered by Priority Score):\n`;
            userFaTopics.forEach((t, i) => {
                const mastery = t.reviewLevel === 6 ? 'Fully Mastered' : t.reviewLevel > 0 ? `Level ${t.reviewLevel} Mastered` : 'Not Reviewed';
                body += `${i + 1}. ${t.name}\n`;
                body += `   - Priority Score: ${t.priorityScore} (Weightage: ${t.marks} marks, Difficulty: ${t.difficulty}/5)\n`;
                body += `   - Mastery Status: ${mastery}\n`;
                if (t.nextReviewTime) {
                    const diff = t.nextReviewTime - Date.now();
                    if (diff <= 0) {
                        body += `   - Review Status: Review Due Now!\n`;
                    } else {
                        const secs = Math.ceil(diff / 1000);
                        const display = secs < 60 ? `${secs}s` : secs < 3600 ? `${Math.floor(secs / 60)}m ${secs % 60}s` : `${Math.ceil(secs / 3600)}h`;
                        body += `   - Review Status: Due in ${display}\n`;
                    }
                } else {
                    body += `   - Review Status: Ready to study\n`;
                }
                body += `\n`;
            });
        } else {
            body += `You currently don't have any Formative Assessment (FA) topics in your active study queue.\n\n`;
            body += `Here are the default FA topics available in your syllabus to import and start studying:\n`;
            mockSyllabus.FA.forEach((t, i) => {
                body += `${i + 1}. ${t.name} (Weightage: ${t.weightage} marks)\n`;
            });
            body += `\nGo to the "Import Syllabus" section on your dashboard, select FA, and add these topics to your queue!`;
        }
        
        body += `\n\nKeep up the great progress!\n\nBest regards,\nStudy Matrix Planner`;
        
        currentEmailBody = body;
        
        if (emailToPreview) emailToPreview.innerText = recipientEmail;
        if (emailSubjectPreview) emailSubjectPreview.innerText = currentEmailSubject;
        if (emailBodyPreview) emailBodyPreview.innerText = currentEmailBody;
        
        emailModalBackdrop.classList.remove('opacity-0', 'pointer-events-none');
        emailModal.classList.remove('scale-95', 'opacity-0', 'pointer-events-none');
        emailModal.classList.add('scale-100', 'opacity-100');
    };

    const closeEmailModal = () => {
        emailModalBackdrop.classList.add('opacity-0', 'pointer-events-none');
        emailModal.classList.remove('scale-100', 'opacity-100');
        emailModal.classList.add('scale-95', 'opacity-0', 'pointer-events-none');
    };

    const showToast = (message) => {
        if (toastMessage) toastMessage.innerText = message;
        emailToast.classList.remove('translate-y-12', 'opacity-0', 'pointer-events-none');
        emailToast.classList.add('translate-y-0', 'opacity-100');
        
        setTimeout(() => {
            emailToast.classList.remove('translate-y-0', 'opacity-100');
            emailToast.classList.add('translate-y-12', 'opacity-0', 'pointer-events-none');
        }, 3000);
    };

    emailFaReminderBtn?.addEventListener('click', openEmailModal);
    closeEmailModalBtn?.addEventListener('click', closeEmailModal);
    cancelEmailBtn?.addEventListener('click', closeEmailModal);
    emailModalBackdrop?.addEventListener('click', closeEmailModal);
    emailModal?.addEventListener('click', (e) => {
        if (e.target === emailModal) {
            closeEmailModal();
        }
    });

    sendSimulatedBtn?.addEventListener('click', () => {
        closeEmailModal();
        showToast(`Email simulated successfully to ${recipientEmail}!`);
    });

    sendMailtoBtn?.addEventListener('click', () => {
        closeEmailModal();
        const mailtoUrl = `mailto:${encodeURIComponent(recipientEmail)}?subject=${encodeURIComponent(currentEmailSubject)}&body=${encodeURIComponent(currentEmailBody)}`;
        window.location.href = mailtoUrl;
        showToast(`Opened default mail client for ${recipientEmail}.`);
    });

    // Initial state loading
    const initialTopics = getSavedTopics();
    renderTopics(initialTopics);
    updateStats();

    // Spaced Repetition live countdown timer ticker loop
    setInterval(() => {
        const saved = getSavedTopics();
        for (const t of saved) {
            const el = document.getElementById(`timer-${t.id}`);
            if (el) {
                el.innerHTML = getTimerHTML(t);
            }
        }
    }, 1000);
});
