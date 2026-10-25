const express = require('express');
const router = express.Router();
const upload = require('../middleware/uploadMiddleware');
const { protect } = require('../middleware/authMiddleware');
const { uploadHandoutAndExtract, uploadAndImport } = require('../controllers/syllabusController');

// 1. Preview checklist route
router.post('/upload-pdf', protect, upload.single('handout'), uploadHandoutAndExtract);

// 2. ONE-STEP: Upload PDF and auto-import into Study Matrix
router.post('/upload-and-import', protect, upload.single('handout'), uploadAndImport);

module.exports = router;
