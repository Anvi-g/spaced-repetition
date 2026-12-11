import React, { useState, useRef } from 'react';
import api from '../api/client';
import {
  UploadCloud,
  FileText,
  CheckCircle2,
  AlertCircle,
  X,
  Loader2,
  ListChecks,
  AlertTriangle,
  Flame
} from 'lucide-react';

export default function HandoutUploader({ onClose, onImportSuccess }) {
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [previewData, setPreviewData] = useState(null);
  const [selectedTopics, setSelectedTopics] = useState({});
  const [weakAreas, setWeakAreas] = useState({});
  const [importedSummary, setImportedSummary] = useState(null);
  const fileInputRef = useRef(null);

  const isPdf = (f) => f && (f.type === 'application/pdf' || f.name?.toLowerCase().endsWith('.pdf'));

  // File selection
  const handleFileChange = (e) => {
    const selected = e.target.files?.[0];
    if (isPdf(selected)) {
      setFile(selected);
      setError('');
      extractPdfChecklist(selected);
    } else if (selected) {
      setError('Please select a valid PDF course handout (.pdf).');
    }
  };

  // Drag and drop handlers
  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const droppedFile = e.dataTransfer.files?.[0];
    if (isPdf(droppedFile)) {
      setFile(droppedFile);
      setError('');
      extractPdfChecklist(droppedFile);
    } else if (droppedFile) {
      setError('Please drop a valid PDF course handout (.pdf).');
    }
  };

  // Extract syllabus and display checklist
  const extractPdfChecklist = async (targetFile) => {
    const uploadFile = targetFile || file;
    if (!uploadFile) {
      setError('Please select a PDF file first.');
      return;
    }

    setLoading(true);
    setError('');

    const formData = new FormData();
    formData.append('handout', uploadFile);

    try {
      const res = await api.post('/syllabus/upload-pdf', formData, {
        timeout: 60000
      });

      const topicsList = res.data.topics || res.data.checklist || [];
      setPreviewData({
        ...res.data,
        topics: topicsList,
        extractedCount: topicsList.length,
        moduleCount: res.data.moduleCount || 0
      });

      const initialMap = {};
      const initialWeak = {};
      topicsList.forEach((t, i) => {
        initialMap[i] = true;
        if (Number(t.difficulty || t.suggestedDifficulty) >= 4) {
          initialWeak[i] = true;
        }
      });
      setSelectedTopics(initialMap);
      setWeakAreas(initialWeak);
    } catch (err) {
      console.error('Checklist extraction failed:', err);
      setError(err.response?.data?.message || 'Failed to extract syllabus from PDF.');
    } finally {
      setLoading(false);
    }
  };

  // Toggle weak area for an individual topic
  const toggleWeakArea = (idx) => {
    setWeakAreas((prev) => ({
      ...prev,
      [idx]: !prev[idx]
    }));
  };

  // Bulk toggle all weak areas
  const toggleAllWeakAreas = (markWeak) => {
    const previewTopics = previewData?.topics || previewData?.checklist || [];
    const updated = {};
    if (markWeak) {
      previewTopics.forEach((_, idx) => {
        if (selectedTopics[idx]) {
          updated[idx] = true;
        }
      });
    }
    setWeakAreas(updated);
  };

  // Toggle select all topics
  const toggleSelectAll = (checked) => {
    const previewTopics = previewData?.topics || previewData?.checklist || [];
    const updated = {};
    if (checked) {
      previewTopics.forEach((_, idx) => {
        updated[idx] = true;
      });
    }
    setSelectedTopics(updated);
  };

  // Import selected topics with weak area priority flags
  const handleImportChecklist = async () => {
    const topicsList = previewData?.topics || previewData?.checklist || [];
    if (!topicsList.length) return;

    const chosen = topicsList
      .filter((_, idx) => selectedTopics[idx])
      .map((t, idx) => ({
        ...t,
        isWeakArea: Boolean(weakAreas[idx]),
        difficulty: weakAreas[idx] ? Math.max(4, Number(t.difficulty || 4)) : Number(t.difficulty || 3)
      }));

    if (chosen.length === 0) {
      setError('Please select at least one topic from the checklist.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const res = await api.post('/topics/bulk', {
        topics: chosen,
        course: previewData?.course || 'General Course',
        sourceFile: previewData?.fileName || (file ? file.name : null)
      });

      const weakCount = chosen.filter((t) => t.isWeakArea).length;
      setImportedSummary({
        message: `Successfully imported ${res.data.insertedCount} topics (${weakCount} flagged as Weak Areas with priority boost)!`,
        totalImported: res.data.insertedCount,
        weakCount
      });

      if (onImportSuccess) {
        onImportSuccess();
      }
    } catch (err) {
      console.error('Handout import failed:', err);
      setError(err.response?.data?.message || 'Failed to import selected topics.');
    } finally {
      setLoading(false);
    }
  };

  const previewTopics = previewData?.topics || previewData?.checklist || [];
  const selectedCount = Object.values(selectedTopics).filter(Boolean).length;
  const weakCount = Object.entries(weakAreas).filter(([idx, isWeak]) => isWeak && selectedTopics[idx]).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#2D3A47]/45 backdrop-blur-md overflow-y-auto font-sans">
      <div className="fixed inset-0" onClick={onClose} />

      <div className="glass-panel border border-white/45 shadow-[0_24px_64px_rgba(45,58,71,0.18)] rounded-3xl w-full max-w-2xl max-h-[92vh] sm:max-h-[88vh] overflow-hidden flex flex-col relative z-10 my-auto text-[#2D3A47] bg-white/28 backdrop-blur-2xl">
        
        {/* Header */}
        <div className="px-6 py-4 bg-white/18 backdrop-blur-md border-b border-white/35 flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-[#F7C8D3]/35 border border-[#B46A72]/20 text-[#8B2C35] flex items-center justify-center shadow-xs">
              <UploadCloud className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-serif font-bold text-[#2D3A47]">Course Handout (CHO) Import</h3>
              <p className="text-xs text-[#475569] font-medium">Extract syllabus topics & flag weak areas for priority review</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-[#475569] hover:text-[#1E293B] p-1.5 rounded-full hover:bg-white/30 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-4 flex-1 overscroll-contain">
          
          {error && (
            <div className="p-3.5 rounded-2xl bg-[#FEF2F2] border border-[#FCA5A5] text-[#991B1B] text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0 text-[#DC2626]" />
              <span className="font-semibold">{error}</span>
            </div>
          )}

          {/* Success Screen */}
          {importedSummary ? (
            <div className="py-8 space-y-4 text-center">
              <div className="w-16 h-16 rounded-full bg-[#A8B58A]/25 border border-[#A8B58A]/40 text-[#486b36] mx-auto flex items-center justify-center shadow-xs">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <div>
                <h4 className="text-xl font-serif font-bold text-[#2D3A47]">Handout Imported Successfully!</h4>
                <p className="text-xs text-[#475569] mt-1.5 max-w-md mx-auto font-medium">
                  {importedSummary.message}
                </p>
              </div>
              <button
                onClick={onClose}
                className="pill-btn-primary px-7 py-2.5 text-xs font-semibold text-[#FFF7E6] shadow-md transition"
              >
                Go to Dashboard
              </button>
            </div>
          ) : previewData ? (
            /* Checklist & Weak Area Selection Screen */
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#2D3A47]/10">
                <div>
                  <h4 className="font-serif text-sm font-bold text-[#2D3A47] flex items-center gap-1.5">
                    <ListChecks className="w-4 h-4 text-[#8B2C35]" />
                    <span>Topic Checklist & Weak Area Selection</span>
                  </h4>
                  <p className="text-xs text-[#475569] font-medium">
                    Found {previewData.extractedCount} topics across {previewData.moduleCount} modules
                  </p>
                </div>
                
                {/* Global Topic & Weak Area Toggles */}
                <div className="flex items-center gap-2 text-xs flex-wrap">
                  <label className="flex items-center gap-1.5 cursor-pointer text-[#2D3A47] glass-block px-3 py-1.5 rounded-full border border-white/60 shadow-xs font-semibold">
                    <input
                      type="checkbox"
                      checked={previewTopics.length > 0 && selectedCount === previewTopics.length}
                      onChange={(e) => toggleSelectAll(e.target.checked)}
                      className="rounded accent-[#B46A72] focus:ring-0"
                    />
                    <span>Select All ({selectedCount})</span>
                  </label>

                  <button
                    type="button"
                    onClick={() => toggleAllWeakAreas(weakCount < selectedCount)}
                    className="px-3 py-1.5 rounded-full bg-[#F7C8D3]/35 border border-[#B46A72]/30 text-[#8B2C35] hover:bg-[#F7C8D3]/50 text-xs font-semibold flex items-center gap-1 transition shadow-xs"
                  >
                    <Flame className="w-3.5 h-3.5 text-[#8B2C35]" />
                    <span>{weakCount > 0 ? 'Clear Weak' : 'Mark All Weak'}</span>
                  </button>
                </div>
              </div>

              {/* Topics Scrollable Checklist */}
              <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                {previewTopics.map((t, idx) => {
                  const isChecked = Boolean(selectedTopics[idx]);
                  const isWeak = Boolean(weakAreas[idx]) && isChecked;

                  return (
                    <div
                      key={idx}
                      className={`p-3 rounded-2xl border transition flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                        isWeak
                          ? 'bg-[#F7C8D3]/30 border-[#B46A72]/40 backdrop-blur-md'
                          : isChecked
                          ? 'glass-block glass-block-hover hover:border-[#B46A72]/40 shadow-xs'
                          : 'bg-white/20 border-white/40 opacity-60 backdrop-blur-sm'
                      }`}
                    >
                      {/* Checkbox and Topic Details */}
                      <label className="flex items-center gap-3 cursor-pointer flex-1 min-w-0">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) =>
                            setSelectedTopics((prev) => ({ ...prev, [idx]: e.target.checked }))
                          }
                          className="rounded accent-[#B46A72] focus:ring-0"
                        />
                        <div className="flex-1 min-w-0">
                          <span className="font-semibold text-[#2D3A47] block truncate text-xs">
                            {t.name}
                          </span>
                          <span className="text-[10px] text-[#475569] font-medium">
                            {t.module || 'Core Syllabus'} • {t.marks || t.weightage || 10} Marks
                          </span>
                        </div>
                      </label>

                      {/* Weak Area Toggle Button */}
                      <div className="flex items-center justify-end gap-2 flex-shrink-0 pl-6 sm:pl-0">
                        {isChecked && (
                          <button
                            type="button"
                            onClick={() => toggleWeakArea(idx)}
                            className={`px-3 py-1 rounded-full text-[11px] font-semibold flex items-center gap-1.5 transition ${
                              isWeak
                                ? 'bg-[#F7C8D3]/40 border border-[#B46A72]/40 text-[#8B2C35] shadow-xs'
                                : 'bg-white/50 hover:bg-white/70 border border-white/60 text-[#475569] font-medium'
                            }`}
                            title="Flag as Weak Area to boost revision priority score by 50%"
                          >
                            <AlertTriangle className={`w-3.5 h-3.5 ${isWeak ? 'text-[#8B2C35]' : 'text-[#475569]'}`} />
                            <span>{isWeak ? 'Weak Area' : 'Mark Weak'}</span>
                          </button>
                        )}
                        <span className="text-[10px] font-bold text-[#2D3A47] px-2.5 py-0.5 rounded-full bg-white/40 backdrop-blur-sm border border-white/60">
                          {t.marks || t.weightage || 10}m
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Bottom Actions */}
              <div className="pt-3 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-[#2D3A47]/10">
                <div className="text-xs text-[#475569] font-medium">
                  Selected <strong className="text-[#2D3A47]">{selectedCount}</strong> topics • <strong className="text-[#8B2C35]">{weakCount}</strong> weak areas
                </div>
                <div className="flex items-center gap-2.5 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={() => setPreviewData(null)}
                    className="pill-btn-secondary flex-1 sm:flex-none px-4 py-2 text-xs font-semibold"
                  >
                    Change File
                  </button>
                  <button
                    type="button"
                    disabled={loading || selectedCount === 0}
                    onClick={handleImportChecklist}
                    className="pill-btn-primary flex-1 sm:flex-none px-5 py-2.5 text-xs font-semibold text-[#FFF7E6] flex items-center justify-center gap-1.5 disabled:opacity-50 shadow-md"
                  >
                    {loading ? <Loader2 className="w-4 h-4 animate-spin text-white" /> : <CheckCircle2 className="w-4 h-4 text-white" />}
                    Import Selected ({selectedCount})
                  </button>
                </div>
              </div>
            </div>
          ) : (
            /* File Upload Dropzone */
            <div className="space-y-4">
              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                className={`border-2 border-dashed rounded-3xl p-8 text-center cursor-pointer backdrop-blur-md transition group shadow-inner ${
                  isDragging
                    ? 'border-[#B46A72] bg-[#F7C8D3]/30 scale-[1.01]'
                    : 'border-[#B46A72]/30 hover:border-[#B46A72] bg-white/18 hover:bg-white/28'
                }`}
              >
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileChange}
                  accept=".pdf"
                  className="hidden"
                />
                <div className="w-14 h-14 rounded-2xl bg-[#F7C8D3]/35 border border-[#B46A72]/20 text-[#8B2C35] flex items-center justify-center mx-auto mb-3 group-hover:scale-105 transition shadow-xs">
                  <FileText className="w-7 h-7" />
                </div>
                <p className="font-serif font-bold text-base text-[#2D3A47]">
                  {file ? file.name : 'Click or drag course handout PDF here'}
                </p>
                <p className="text-xs text-[#475569] mt-1 max-w-md mx-auto font-medium">
                  Upload CHO handout to automatically generate topics checklist & select weak areas
                </p>
              </div>

              {file && (
                <div className="p-3.5 glass-block rounded-2xl flex items-center justify-between text-xs shadow-xs">
                  <div className="flex items-center gap-2 text-[#2D3A47] truncate">
                    <FileText className="w-4 h-4 text-[#8B2C35] flex-shrink-0" />
                    <span className="truncate font-semibold">{file.name}</span>
                    <span className="text-[#475569] font-medium">({(file.size / 1024).toFixed(0)} KB)</span>
                  </div>
                  <button
                    onClick={() => setFile(null)}
                    className="text-[#475569] hover:text-[#8B2C35] ml-2 text-base"
                  >
                    &times;
                  </button>
                </div>
              )}

              {/* Extraction Trigger Button */}
              <div className="pt-2">
                <button
                  type="button"
                  disabled={!file || loading}
                  onClick={() => extractPdfChecklist(file)}
                  className="w-full pill-btn-primary py-2.5 px-4 text-xs font-semibold text-[#FFF7E6] flex items-center justify-center gap-2 disabled:opacity-50 shadow-md"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-white" />
                      Parsing Syllabus & Building Checklist...
                    </>
                  ) : (
                    <>
                      <ListChecks className="w-4 h-4 text-white" />
                      Extract Handout & Open Topic Checklist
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
