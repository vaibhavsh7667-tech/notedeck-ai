import { AlertCircle, AlertTriangle, X } from 'lucide-react';
import { PdfExtractionError } from '../types/studyPack';

interface ErrorBannerProps {
  error: PdfExtractionError;
  onDismiss: () => void;
}

export function ErrorBanner({ error, onDismiss }: ErrorBannerProps) {
  const isWarning = error.severity === 'warning';

  return (
    <div
      role="alert"
      aria-live="assertive"
      data-testid="pdf-error-banner"
      data-error-code={error.code}
      className={`rounded-xl border px-5 py-4 flex items-start gap-3.5 ${
        isWarning
          ? 'bg-amber-50 border-amber-200 text-amber-950'
          : 'bg-red-50 border-red-200 text-red-950'
      }`}
    >
      {isWarning ? (
        <AlertTriangle
          className="h-5 w-5 text-amber-600 shrink-0 mt-0.5"
          aria-hidden="true"
        />
      ) : (
        <AlertCircle
          className="h-5 w-5 text-red-600 shrink-0 mt-0.5"
          aria-hidden="true"
        />
      )}

      <div className="flex-1 min-w-0 space-y-1">
        <h2
          className={`text-sm font-semibold ${
            isWarning ? 'text-amber-950' : 'text-red-950'
          }`}
        >
          {error.title}
        </h2>
        <p
          className={`text-sm leading-relaxed ${
            isWarning ? 'text-amber-900' : 'text-red-900'
          }`}
        >
          {error.message}
        </p>
        {error.details && (
          <p
            className={`text-xs pt-0.5 ${
              isWarning ? 'text-amber-800' : 'text-red-800'
            }`}
          >
            {error.details}
          </p>
        )}
      </div>

      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss error message"
        className={`inline-flex h-8 w-8 items-center justify-center rounded-lg shrink-0 transition-colors focus:outline-none focus-visible:ring-2 ${
          isWarning
            ? 'text-amber-700 hover:bg-amber-100 focus-visible:ring-amber-600'
            : 'text-red-700 hover:bg-red-100 focus-visible:ring-red-600'
        }`}
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}
