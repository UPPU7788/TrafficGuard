import { useState } from 'react';
import { UploadCloud, X, Film, FileText, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';

export default function FileUploadZone({
  files = [],
  onChange,
  accept = 'image/*,video/*,.pdf',
  allowedMimeTypes = null,
  maxSizeMB = 15,
  required = false,
  label = 'Upload Evidence (Images / Video)',
  hint = 'JPG, PNG, WEBP, MP4, WEBM, or PDF up to 15MB (Max 5 files)',
  maxFiles = 5,
}) {
  const [validationError, setValidationError] = useState('');

  const handleSelect = (e) => {
    const selected = Array.from(e.target.files || []);
    setValidationError('');

    const rejected = [];
    const accepted = [];

    for (const file of selected) {
      if (file.size <= 0) {
        rejected.push(`${file.name} (empty file)`);
        continue;
      }
      if (file.size > maxSizeMB * 1024 * 1024) {
        rejected.push(`${file.name} (exceeds ${maxSizeMB}MB)`);
        continue;
      }
      if (allowedMimeTypes && !allowedMimeTypes.includes(file.type)) {
        rejected.push(`${file.name} (unsupported type: ${file.type || 'unknown'})`);
        continue;
      }
      accepted.push(file);
    }

    if (rejected.length > 0) {
      const msg = `Skipped invalid file(s): ${rejected.join(', ')}`;
      setValidationError(msg);
      toast.error(msg);
    }

    if (files.length + accepted.length > maxFiles) {
      const limitMsg = `Maximum ${maxFiles} files allowed. Extra files were trimmed.`;
      setValidationError((prev) => (prev ? `${prev}. ${limitMsg}` : limitMsg));
      toast.error(limitMsg);
    }

    if (accepted.length > 0) {
      const combined = [...files, ...accepted].slice(0, maxFiles);
      onChange(combined);
    }
    e.target.value = '';
  };

  const removeFile = (idx) => {
    setValidationError('');
    onChange(files.filter((_, i) => i !== idx));
  };

  return (
    <div>
      <label className="block text-sm font-semibold text-slate-700 mb-1.5">
        {label} {required && <span className="text-red-600">*</span>}
      </label>
      <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/70 px-4 py-6 text-center transition hover:border-[#2563EB] hover:bg-blue-50/40">
        <UploadCloud className="h-8 w-8 text-[#2563EB]" />
        <span className="mt-2 text-sm font-semibold text-slate-700">
          Click to browse files
        </span>
        <span className="mt-1 text-xs text-slate-500">{hint}</span>
        <input
          type="file"
          multiple
          accept={accept}
          onChange={handleSelect}
          className="hidden"
        />
      </label>

      {validationError && (
        <div className="mt-2 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{validationError}</span>
        </div>
      )}

      {files.length > 0 && (
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {files.map((file, idx) => {
            const isImg = file.type.startsWith('image/');
            const isVid = file.type.startsWith('video/');
            const previewUrl = isImg || isVid ? URL.createObjectURL(file) : null;

            return (
              <div
                key={`${file.name}-${idx}`}
                className="relative flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-2.5 shadow-sm"
              >
                <div className="h-14 w-16 shrink-0 overflow-hidden rounded-lg bg-slate-100 flex items-center justify-center">
                  {isImg && previewUrl ? (
                    <img src={previewUrl} alt={file.name} className="h-full w-full object-cover" />
                  ) : isVid && previewUrl ? (
                    <video
                      src={previewUrl}
                      muted
                      playsInline
                      className="h-full w-full object-cover"
                    />
                  ) : isVid ? (
                    <Film className="h-6 w-6 text-purple-600" />
                  ) : (
                    <FileText className="h-6 w-6 text-blue-600" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-slate-800">{file.name}</p>
                  <p className="text-[11px] text-slate-500">
                    {(file.size / (1024 * 1024)).toFixed(2)} MB •{' '}
                    {isImg ? 'Image' : isVid ? 'Video' : 'Document'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => removeFile(idx)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                  title="Remove file"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
