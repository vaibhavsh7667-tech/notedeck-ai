import { useState } from 'react';
import { Check, Copy, Download, SendHorizontal } from 'lucide-react';
import { GenerateStudyPackPayload } from '../types/studyPack';
import { formatFileSize, formatNumber } from '../lib/pdfValidation';

interface PayloadPreviewPanelProps {
  payload: GenerateStudyPackPayload;
  isStale: boolean;
}

export function PayloadPreviewPanel({
  payload,
  isStale,
}: PayloadPreviewPanelProps) {
  const [copied, setCopied] = useState(false);
  const [showFullText, setShowFullText] = useState(false);

  const displayBody = showFullText
    ? payload.body
    : {
        ...payload.body,
        extractedText:
          payload.body.extractedText.length > 320
            ? `${payload.body.extractedText.slice(0, 320)}... [${formatNumber(
                payload.body.characterCount - 320
              )} more characters]`
            : payload.body.extractedText,
      };

  const formattedDisplayJson = JSON.stringify(displayBody, null, 2);
  const fullJsonString = JSON.stringify(payload.body, null, 2);

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(fullJsonString);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback copy if Clipboard API is restricted in iframe context
      const textarea = document.createElement('textarea');
      textarea.value = fullJsonString;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleDownloadJson = () => {
    const blob = new Blob([fullJsonString], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const baseName = payload.body.fileName.replace(/\.pdf$/i, '');
    link.href = url;
    link.download = `${baseName}-study-pack-payload.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <section
      aria-label="Prepared API request payload"
      data-testid="prepared-payload-panel"
      className="bg-white border border-slate-200 rounded-xl overflow-hidden"
    >
      <div className="px-6 py-5 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <SendHorizontal
              className="h-4 w-4 text-blue-600 shrink-0"
              aria-hidden="true"
            />
            <h2 className="text-base font-semibold text-slate-900">
              Prepared Request Payload
            </h2>
          </div>
          <p className="text-xs text-slate-500 font-mono tabular-nums">
            {payload.method} {payload.endpoint} · {payload.headers['Content-Type']} ·{' '}
            {formatFileSize(payload.payloadSizeBytes)}
            {isStale ? ' · Outdated (settings modified)' : ' · Last submitted request'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowFullText((prev) => !prev)}
            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            {showFullText ? 'Abbreviate Text' : 'Show Full Text'}
          </button>

          <button
            type="button"
            onClick={handleCopyJson}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                <span>Copied JSON</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                <span>Copy JSON</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleDownloadJson}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <Download className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
            <span>Download JSON</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 border-b border-slate-200 bg-slate-50/60">
        <div className="px-5 py-3.5">
          <p className="text-xs text-slate-500">Difficulty</p>
          <p
            data-testid="payload-difficulty"
            className="mt-0.5 text-sm font-semibold text-slate-900"
          >
            {payload.body.config.difficulty}
          </p>
        </div>
        <div className="px-5 py-3.5">
          <p className="text-xs text-slate-500">MCQs Requested</p>
          <p
            data-testid="payload-mcq-count"
            className="mt-0.5 text-sm font-semibold text-slate-900 font-mono tabular-nums"
          >
            {payload.body.config.mcqCount}
          </p>
        </div>
        <div className="px-5 py-3.5">
          <p className="text-xs text-slate-500">Flashcards Requested</p>
          <p
            data-testid="payload-flashcard-count"
            className="mt-0.5 text-sm font-semibold text-slate-900 font-mono tabular-nums"
          >
            {payload.body.config.flashcardCount}
          </p>
        </div>
        <div className="px-5 py-3.5">
          <p className="text-xs text-slate-500">Source Characters</p>
          <p className="mt-0.5 text-sm font-semibold text-slate-900 font-mono tabular-nums">
            {formatNumber(payload.body.characterCount)}
          </p>
        </div>
      </div>

      <div className="p-5 bg-slate-950 text-slate-100 overflow-x-auto">
        <pre className="text-xs leading-relaxed font-mono">
          <code>{formattedDisplayJson}</code>
        </pre>
      </div>

    </section>
  );
}
