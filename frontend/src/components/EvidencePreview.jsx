import { FileText, Film, Image as ImageIcon, ExternalLink } from 'lucide-react';
import { getFileUrl } from '../services/api';

export default function EvidencePreview({ files = [] }) {
  if (!files || files.length === 0) {
    return (
      <p className="text-xs italic text-slate-400">No evidence files attached.</p>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {files.map((file, idx) => {
        const url = getFileUrl(file.url);
        const isVideo = file.fileType === 'video' || file.mimeType?.startsWith('video/');
        const isDoc = file.fileType === 'document' || file.mimeType === 'application/pdf';

        return (
          <div
            key={file._id || idx}
            className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50"
          >
            <div className="aspect-video w-full bg-slate-900/5 flex items-center justify-center overflow-hidden">
              {isVideo ? (
                <video src={url} controls className="h-full w-full object-contain bg-black" />
              ) : isDoc ? (
                <div className="flex flex-col items-center gap-2 p-6 text-slate-600">
                  <FileText className="h-10 w-10 text-[#2563EB]" />
                  <span className="text-xs font-medium">{file.originalName || 'PDF Document'}</span>
                </div>
              ) : (
                <img
                  src={url}
                  alt={file.originalName || 'Evidence'}
                  className="h-full w-full object-cover"
                />
              )}
            </div>
            <div className="flex items-center justify-between bg-white px-3 py-2 border-t border-slate-100">
              <div className="flex items-center gap-2 truncate text-xs text-slate-600">
                {isVideo ? (
                  <Film className="h-3.5 w-3.5 text-purple-600 shrink-0" />
                ) : isDoc ? (
                  <FileText className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                ) : (
                  <ImageIcon className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                )}
                <span className="truncate font-medium">{file.originalName || file.fileName}</span>
              </div>
              <a
                href={url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:underline shrink-0 ml-2"
              >
                Open <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>
        );
      })}
    </div>
  );
}
