import { useCallback, useState } from "react";
import { useDropzone, type FileRejection } from "react-dropzone";
import { UploadSimple, WarningCircle } from "@phosphor-icons/react";
import { cn } from "@/lib/cn";

interface FileDropzoneProps {
  idleText: string;
  activeText: string;
  hintText: string;
  browseLabel: string;
  invalidTypeMessage: string;
  onFileAccepted: (file: File) => void;
  disabled?: boolean;
  className?: string;
}

export function FileDropzone({
  idleText,
  activeText,
  hintText,
  browseLabel,
  invalidTypeMessage,
  onFileAccepted,
  disabled = false,
  className,
}: FileDropzoneProps) {
  const [rejectionMessage, setRejectionMessage] = useState<string | null>(null);

  const onDrop = useCallback(
    (acceptedFiles: File[], rejections: FileRejection[]) => {
      if (rejections.length > 0) {
        setRejectionMessage(invalidTypeMessage);
        return;
      }
      const first = acceptedFiles[0];
      if (!first) return;
      if (!first.name.toLowerCase().endsWith(".csv")) {
        setRejectionMessage(invalidTypeMessage);
        return;
      }
      setRejectionMessage(null);
      onFileAccepted(first);
    },
    [invalidTypeMessage, onFileAccepted],
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { "text/csv": [".csv"], "application/vnd.ms-excel": [".csv"] },
    maxFiles: 1,
    multiple: false,
    disabled,
  });

  return (
    <div className={cn("space-y-2", className)}>
      <div
        {...getRootProps()}
        className={cn(
          "flex flex-col items-center justify-center gap-3 rounded-[4px] border-2 border-dashed px-5 py-8 text-center transition-colors cursor-pointer",
          isDragActive
            ? "border-solid border-[var(--primary)] bg-[var(--card)]"
            : "border-[var(--border-strong)] bg-[var(--muted)] hover:bg-[var(--card)]",
          disabled && "pointer-events-none opacity-60",
        )}
      >
        <input {...getInputProps()} aria-label={idleText} />
        <div
          className={cn(
            "inline-flex h-11 w-11 items-center justify-center rounded-[4px] border border-[var(--border-strong)] bg-[var(--card)] text-[var(--primary)] transition-transform duration-150",
            isDragActive && "motion-safe:-translate-y-0.5",
          )}
        >
          <UploadSimple size={22} weight="bold" aria-hidden="true" />
        </div>
        <p className="text-sm font-bold text-[var(--foreground)]">
          {isDragActive ? activeText : idleText}
        </p>
        <p className="text-xs text-[var(--muted-foreground)] max-w-xl">{hintText}</p>
        <span className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-[4px] border border-[var(--border-strong)] bg-[var(--card)] px-4 text-xs font-semibold leading-none text-[var(--foreground)]">
          {browseLabel}
        </span>
      </div>
      {rejectionMessage ? (
        <p
          role="alert"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--risk-high)]"
        >
          <WarningCircle size={15} weight="bold" className="shrink-0" aria-hidden="true" />
          <span>{rejectionMessage}</span>
        </p>
      ) : null}
    </div>
  );
}
