import React, { useState, useRef } from 'react';
import api from '../api/client';
import { UploadCloud, FileText, CheckCircle2, AlertCircle, X, Loader2, Sparkles, ListChecks } from 'lucide-react';

export default function HandoutUploader({ onClose, onImportSuccess }) {
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [previewData, setPreviewData] = useState(null);
  const [selectedTopics, setSelectedTopics] = useState({});
  const [importedSummary, setImportedSummary] = useState(null);
  const fileInputRef = useRef(null);

  const handleFileChange = (e) => {
    const selected = e.target.files[0];
    if (selected && selected.type === 'application/pdf') {
      setFile(selected);
      setError('');
    } else {
      setError('Please select a valid PDF file.');
    }
  };

  // 1-Click Fast Import
  const handleAutoImport = async () => {
    if (!file) {
      setError('Please select a PDF file first.');
      return;
    }

    setLoading(true);
    setError('');

    const formData = new FormData();
    // ! Send both field names for universal compatibility
    formData.append('handout', file);
    formData.append('pdf', file);

    try {
      const res = await api.post('/syllabus/upload-and-import', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setImportedSummary(res.data);
      if (onImportSuccess) {
        onImportSuccess();
      }
    } catch (err) {
      console.error('Import failed:', err);
      setError(err.response?.data?.message || 'Failed to parse and import PDF.');
    } finally {
      setLoading(false);
    }
  };

  // Preview & Checklist Selection
  const handlePreview = async () => {
    if (!file) {
      setError('Please select a PDF file first.');
      return;
    }

    setLoading(true);
    setError('');

    const formData = new FormData();
    formData.append('handout', file);
    formData.append('pdf', file);

    try {
      const res = await api.post('/syllabus/upload-pdf', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      
      const topicsList = res.data.topics || res.data.checklist || [];
      setPreviewData({
        ...res.data,
        topics: topicsList,
        extractedCount: topicsList.length,
        moduleCount: res.data.moduleCount || 0
      });

      // Select all extracted topics by default
      const initialMap = {};
      topicsList.forEach((_, i) => {
        initialMap[i] = true;
      });
      setSelectedTopics(initialMap);
    } catch (err) {
      console.error('Preview failed:', err);
      setError(err.response?.data?.message || 'Failed to parse PDF.');
    } finally {
      setLoading(false);
    }
  };

  // Import Selected from Checklist
  const handleImportChecklist = async () => {
    const topicsList = previewData?.topics || previewData?.checklist || [];
    if (!topicsList.length) return;

    const chosen = topicsList.filter((_, idx) => selectedTopics[idx]);
    if (chosen.length === 0) {
      setError('Please select at least one topic to import.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const res = await api.post('/topics/bulk', {
        topics: chosen,
        course: previewData?.course || 'General Course',
        sourceFile: previewData?.fileName || null
      });
      setImportedSummary({
        message: `Successfully imported ${res.data.insertedCount} selected topics!`,
        totalImported: res.data.insertedCount
      });
      if (onImportSuccess) {
        onImportSuccess();
      }
    } catch (err) {
      console.error('Bulk import failed:', err);
      setError(err.response?.data?.message || 'Failed to import selected topics.');
    } finally {
      setLoading(false);
    }
  };

  const toggleSelectAll = (checked) => {
    const topicsList = previewData?.topics || previewData?.checklist || [];
    const updated = {};
    if (checked) {
      topicsList.forEach((_, idx) => {
        updated[idx] = true;
      });
    }
    setSelectedTopics(updated);
  };

  const previewTopics = previewData?.topics || previewData?.checklist || [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-md overflow-y-auto">
      {/* Backdrop click listener */}
      <div className="fixed inset-0" onClick={onClose} />

      <div className="bg-[#12192b] border border-slate-800 shadow-2xl rounded-2xl w-full max-w-2xl max-h-[90vh] sm:max-h-[85vh] overflow-hidden flex flex-col relative z-10 animate-in fade-in zoom-in-95 duration-200 my-auto">
        
        {/* Header */}
        <div className="px-5 py-3.5 sm:px-6 sm:py-4 bg-slate-900/80 border-b border-slate-800 flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
              <UploadCloud className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">Course Handout (CHO) Ingestion</h3>
              <p className="text-xs text-slate-400">Extract modules, lectures & exam weightage</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body Content with full vertical scrollability */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-4 flex-1 overscroll-contain">
          
          {error && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Success View */}
          {importedSummary ? (
            <div className="py-8 space-y-4 text-center">
              <div className="w-14 h-14 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 mx-auto flex items-center justify-center">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <div>
                <h4 className="text-lg font-bold text-white">Handout Imported Successfully!</h4>
                <p className="text-xs text-slate-300 mt-1 max-w-md mx-auto">
                  {importedSummary.message}
                </p>
              </div>
              <button
                onClick={onClose}
                className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold shadow-md transition"
              >
                Go to Dashboard
              </button>
            </div>
          ) : previewData ? (
            /* Checklist Preview Mode */
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                <div>
                  <h4 className="text-sm font-bold text-white">Syllabus Topic Checklist</h4>
                  <p className="text-xs text-slate-400">
                    Found {previewData.extractedCount} topics across {previewData.moduleCount} modules
                  </p>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <label className="flex items-center gap-1.5 cursor-pointer text-slate-300">
                    <input
                      type="checkbox"
                      checked={previewTopics.length > 0 && Object.keys(selectedTopics).length === previewTopics.length}
                      onChange={(e) => toggleSelectAll(e.target.checked)}
                      className="rounded bg-slate-900 border-slate-700 text-indigo-600 focus:ring-0"
                    />
                    <span>Select All</span>
                  </label>
                </div>
              </div>

              {/* Topics Scroll List */}
              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {previewTopics.map((t, idx) => (
                  <label
                    key={idx}
                    className="flex items-center gap-3 p-3 rounded-xl bg-slate-900/60 border border-slate-800 hover:bg-slate-850 cursor-pointer transition text-xs"
                  >
                    <input
                      type="checkbox"
                      checked={!!selectedTopics[idx]}
                      onChange={(e) =>
                        setSelectedTopics((prev) => ({ ...prev, [idx]: e.target.checked }))
                      }
                      className="rounded bg-slate-900 border-slate-700 text-indigo-600 focus:ring-0"
                    />
                    <div className="flex-1 min-w-0">
                      <span className="font-semibold text-slate-200 block truncate">{t.name}</span>
                      <span className="text-[10px] text-slate-400">{t.module}</span>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] font-bold text-indigo-300 px-2 py-0.5 rounded bg-indigo-950 border border-indigo-800">
                        {t.marks || t.weightage || 10} Marks
                      </span>
                    </div>
                  </label>
                ))}
              </div>

              {/* Import Button */}
              <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setPreviewData(null)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition"
                >
                  Back to File
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleImportChecklist}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 text-white text-xs font-semibold shadow-md transition flex items-center gap-1.5"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                  Import Selected (
                  {Object.values(selectedTopics).filter(Boolean).length})
                </button>
              </div>
            </div>
          ) : (
            /* File Upload Dropzone */
            <div className="space-y-4">
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-slate-700 hover:border-indigo-500/60 rounded-2xl p-8 text-center cursor-pointer bg-slate-900/40 hover:bg-slate-900/60 transition group"
              >
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileChange}
                  accept=".pdf"
                  className="hidden"
                />
                <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center mx-auto mb-3 group-hover:scale-110 transition">
                  <FileText className="w-6 h-6" />
                </div>
                <p className="text-sm font-semibold text-slate-200">
                  {file ? file.name : 'Click or drag course handout PDF here'}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Supports university CHO format (e.g. Back End Engineering, System Design)
                </p>
              </div>

              {file && (
                <div className="p-3 bg-slate-900/80 border border-slate-800 rounded-xl flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 text-slate-200 truncate">
                    <FileText className="w-4 h-4 text-indigo-400 flex-shrink-0" />
                    <span className="truncate">{file.name}</span>
                    <span className="text-slate-500">({(file.size / 1024).toFixed(0)} KB)</span>
                  </div>
                  <button
                    onClick={() => setFile(null)}
                    className="text-slate-400 hover:text-rose-400 ml-2"
                  >
                    &times;
                  </button>
                </div>
              )}

              {/* Action Buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <button
                  type="button"
                  disabled={!file || loading}
                  onClick={handlePreview}
                  className="w-full py-2.5 px-4 rounded-xl bg-slate-800/90 hover:bg-slate-750 text-slate-200 border border-slate-700/60 text-xs font-semibold shadow-sm transition flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <ListChecks className="w-4 h-4 text-indigo-400" />
                  Preview & Select Topics
                </button>
                <button
                  type="button"
                  disabled={!file || loading}
                  onClick={handleAutoImport}
                  className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 text-white text-xs font-semibold shadow-md shadow-indigo-600/20 transition flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Parsing Handout...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4 text-amber-300" />
                      1-Click Auto Import All
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

        </div>

      </div>
    </div>
  );
}
