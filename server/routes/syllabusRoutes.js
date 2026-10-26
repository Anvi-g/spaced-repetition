const express = require('express');
const router = express.Router();
const { handlePdfUpload } = require('../middleware/uploadMiddleware');
const { protect } = require('../middleware/authMiddleware');
const { uploadHandoutAndExtract, uploadAndImport } = require('../controllers/syllabusController');

// 1. Preview checklist route (supports 'handout', 'pdf', 'file' or any field name)
router.post('/upload-pdf', protect, handlePdfUpload, uploadHandoutAndExtract);

// 2. ONE-STEP: Upload PDF and auto-import into Study Matrix
router.post('/upload-and-import', protect, handlePdfUpload, uploadAndImport);

module.exports = router;
