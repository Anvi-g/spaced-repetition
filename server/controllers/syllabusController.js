const { parsePdfSyllabus } = require('../utils/syllabusParser');
const StudyTopic = require('../models/StudyTopic');
const { computePriorityScore } = require('../utils/priorityEngine');

// Helper to extract clean course name from filename
const extractCourseFromFilename = (fileName) => {
    if (!fileName) return 'General Course';
    let clean = fileName.replace(/\.pdf$/i, '').replace(/^CHO[_\s]+/i, '');
    const parts = clean.split('_');
    if (parts.length > 0 && parts[0].trim()) {
        const title = parts[0].trim();
        if (title.toUpperCase() === 'CNDC') return 'Computer Networks & Data Comm (CNDC)';
        if (title.toUpperCase() === 'DNN') return 'Deep Neural Networks (DNN)';
        if (title.toUpperCase() === 'NALR') return 'NALR';
        return title;
    }
    return 'General Course';
};

// @desc    Upload handout and return preview checklist (2-step workflow for UI)
// @route   POST /api/syllabus/upload-pdf
// @access  Private
const uploadHandoutAndExtract = async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ message: 'Please provide a PDF course handout file.' });
        }

        const fileName = req.file.originalname;
        const result = await parsePdfSyllabus(req.file.buffer);

        if (result.topics.length === 0) {
            return res.status(422).json({
                message: 'No readable syllabus topics could be parsed from this PDF.',
                fileName
            });
        }

        const courseName = extractCourseFromFilename(fileName);
        const enrichedTopics = result.topics.map(t => ({
            ...t,
            course: courseName,
            sourceFile: fileName,
            module: t.unit || t.module || 'Core Syllabus'
        }));

        res.status(200).json({
            message: `Successfully extracted ${result.topics.length} topics from "${fileName}".`,
            fileName,
            course: courseName,
            totalPages: result.totalPages,
            extractedCount: enrichedTopics.length,
            moduleCount: result.moduleCount || 0,
            topics: enrichedTopics,
            checklist: enrichedTopics
        });
    } catch (error) {
        console.error('PDF Extraction Error:', error);
        res.status(500).json({ message: 'Failed to process course handout PDF', error: error.message });
    }
};

// @desc    ONE-STEP: Upload PDF -> Extract Topics -> Auto-Import directly into MongoDB!
// @route   POST /api/syllabus/upload-and-import
// @access  Private
const uploadAndImport = async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ message: 'Please provide a PDF course handout file.' });
        }

        const fileName = req.file.originalname;
        const result = await parsePdfSyllabus(req.file.buffer);

        if (result.topics.length === 0) {
            return res.status(422).json({ message: 'No topics could be extracted from this PDF.' });
        }

        const courseName = extractCourseFromFilename(fileName);

        // Fetch existing topics to prevent duplicates
        const existingTopics = await StudyTopic.find({ user: req.user._id });
        const existingNames = new Set(existingTopics.map(t => t.name.toLowerCase()));

        const docsToInsert = [];
        for (const item of result.topics) {
            if (!item.name || existingNames.has(item.name.toLowerCase())) continue;

            const marks = Math.max(1, Number(item.weightage || 10));
            const difficulty = Number(item.suggestedDifficulty || 3);
            docsToInsert.push({
                user: req.user._id,
                name: item.name.trim(),
                course: courseName,
                module: item.unit || item.module || 'Core Syllabus',
                sourceFile: fileName,
                marks,
                difficulty,
                priorityScore: computePriorityScore({ marks, difficulty, isWeakArea: false, repetition: 0 }),
                nextReviewDate: new Date() // Available immediately for spaced repetition
            });
            existingNames.add(item.name.toLowerCase());
        }

        if (docsToInsert.length === 0) {
            return res.status(200).json({
                message: `Parsed "${fileName}" (${courseName}), but all ${result.topics.length} topics already exist in your study matrix.`,
                course: courseName,
                importedCount: 0
            });
        }

        const created = await StudyTopic.insertMany(docsToInsert);

        res.status(201).json({
            message: `🎉 Success! Extracted and imported ${created.length} new topics from "${fileName}" (${courseName}) into your matrix.`,
            fileName,
            course: courseName,
            importedCount: created.length,
            topics: created
        });
    } catch (error) {
        console.error('Upload and Import Error:', error);
        res.status(500).json({ message: 'Error during upload and auto-import', error: error.message });
    }
};

module.exports = { uploadHandoutAndExtract, uploadAndImport };
