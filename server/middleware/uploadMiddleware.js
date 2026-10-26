// ! multer middleware for handling multipart/form-data file uploads
const multer = require('multer');

// Store file in memory buffer so pdf-parse can process it immediately without saving temporary files to disk
const storage = multer.memoryStorage();

// File filter: ensure only PDF documents are uploaded
const fileFilter = (req, file, cb) => {
    // ? check both mime-type and file extension
    if (file.mimetype === 'application/pdf' || file.originalname.toLowerCase().endsWith('.pdf')) {
        cb(null, true); // accept file
    } else {
        cb(new Error('Invalid file type! Only PDF course handouts are allowed.'), false); // reject file
    }
};

const upload = multer({
    storage,
    limits: {
        fileSize: 15 * 1024 * 1024 // 15 MB maximum file size limit
    },
    fileFilter
});

// ! Flexible single PDF handler supporting any field name ('handout', 'pdf', 'file', etc.)
const handlePdfUpload = (req, res, next) => {
    upload.any()(req, res, (err) => {
        if (err) {
            if (err instanceof multer.MulterError) {
                return res.status(400).json({ message: `Upload error: ${err.message}` });
            }
            return res.status(400).json({ message: err.message || 'File upload failed' });
        }
        if (req.files && req.files.length > 0) {
            req.file = req.files[0];
        }
        next();
    });
};

module.exports = { upload, handlePdfUpload };
