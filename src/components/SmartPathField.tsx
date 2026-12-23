import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { formatPriorityPath } from '../utils/pathFormat.ts';

interface SmartPathFieldProps {
  value: string;
  onChange: (value: string) => void;
  onCommit?: (cleanedValue: string) => void;
  autoCommitOnPaste?: boolean;
  loading?: boolean;
  placeholder?: string;
  variant?: 'box' | 'inline';
  ariaLabel?: string;
}

let sharedCanvasCtx: CanvasRenderingContext2D | null = null;

function getMeasureContext(): CanvasRenderingContext2D | null {
  if (typeof document === 'undefined') return null;
  if (!sharedCanvasCtx) {
    const canvas = document.createElement('canvas');
    sharedCanvasCtx = canvas.getContext('2d');
  }
  return sharedCanvasCtx;
}

function cleanPathString(raw: string): string {
  return raw.trim().replace(/^["']+|["']+$/g, '').trim();
}

export const SmartPathField: React.FC<SmartPathFieldProps> = ({
  value,
  onChange,
  onCommit,
  autoCommitOnPaste = false,
  loading = false,
  placeholder = '',
  variant = 'box',
  ariaLabel,
}) => {
  const [editing, setEditing] = useState(false);
  const [availableWidth, setAvailableWidth] = useState(0);
  const [computedFont, setComputedFont] = useState(
    variant === 'box'
      ? '400 14px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace'
      : '400 13px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace'
  );

  const containerRef = useRef<HTMLDivElement | null>(null);
  const displayRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const valueAtFocusRef = useRef<string>(value);
  const skipNextBlurCommitRef = useRef<boolean>(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;

    const updateMetrics = () => {
      const rect = el.getBoundingClientRect();
      // Reserve horizontal padding + optional loading spinner room so display never clips
      const horizontalReserve = variant === 'box' ? (loading ? 46 : 26) : 6;
      setAvailableWidth(Math.max(0, rect.width - horizontalReserve));
      const targetEl = displayRef.current || el;
      const style = window.getComputedStyle(targetEl);
      if (style.font) {
        setComputedFont(style.font);
      }
    };

    updateMetrics();
    const observer = new ResizeObserver(updateMetrics);
    observer.observe(el);
    return () => observer.disconnect();
  }, [variant, loading]);

  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus();
      const len = inputRef.current.value.length;
      inputRef.current.setSelectionRange(len, len);
    }
  }, [editing]);

  const formattedDisplay = useMemo(() => {
    if (!value) return '';
    if (availableWidth <= 0) return value;
    const ctx = getMeasureContext();
    if (!ctx) return value;
    ctx.font = computedFont;
    return formatPriorityPath(value, availableWidth, (txt) => ctx.measureText(txt).width);
  }, [value, availableWidth, computedFont]);

  const beginEdit = () => {
    valueAtFocusRef.current = value;
    skipNextBlurCommitRef.current = false;
    setEditing(true);
  };

  const commitPath = (rawValue: string) => {
    const cleaned = cleanPathString(rawValue);
    if (cleaned !== value) {
      onChange(cleaned);
    }
    if (cleaned && onCommit) {
      onCommit(cleaned);
    }
  };

  const boxBase =
    'w-full bg-[#171A20] border border-[#323845] rounded-md px-3 py-1.5 text-sm font-mono text-[#E8ECF2] transition-colors';
  const inlineBase =
    'w-full bg-transparent border-b border-transparent hover:border-[#2C313C] py-0.5 font-mono text-[13px] text-[#E8ECF2] transition-colors';

  return (
    <div ref={containerRef} className="relative flex-1 min-w-0">
      {editing ? (
        <input
          ref={inputRef}
          type="text"
          aria-label={ariaLabel}
          value={value}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
          onPaste={(e) => {
            if (!autoCommitOnPaste || !onCommit) return;
            const pasted = e.clipboardData?.getData('text/plain');
            if (!pasted) return;
            e.preventDefault();
            const input = e.currentTarget;
            const start = input.selectionStart ?? 0;
            const end = input.selectionEnd ?? value.length;
            const merged = value.slice(0, start) + pasted + value.slice(end);
            const cleaned = cleanPathString(merged);
            skipNextBlurCommitRef.current = true;
            onChange(cleaned);
            setEditing(false);
            if (cleaned) {
              onCommit(cleaned);
            }
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              skipNextBlurCommitRef.current = true;
              setEditing(false);
              commitPath(value);
            } else if (e.key === 'Escape') {
              e.preventDefault();
              skipNextBlurCommitRef.current = true;
              setEditing(false);
            }
          }}
          onBlur={() => {
            setEditing(false);
            if (skipNextBlurCommitRef.current) {
              skipNextBlurCommitRef.current = false;
              return;
            }
            const cleaned = cleanPathString(value);
            if (cleaned && cleaned !== cleanPathString(valueAtFocusRef.current)) {
              commitPath(cleaned);
            } else if (cleaned !== value) {
              onChange(cleaned);
            }
          }}
          className={
            variant === 'box'
              ? `${boxBase} focus:border-[#7AB7FF] outline-none ${loading ? 'pr-8' : ''}`
              : `${inlineBase} focus:border-[#7AB7FF] outline-none`
          }
        />
      ) : (
        <div
          ref={displayRef}
          role="textbox"
          tabIndex={0}
          aria-label={ariaLabel}
          title={value || placeholder}
          onClick={beginEdit}
          onFocus={beginEdit}
          className={`${
            variant === 'box'
              ? `${boxBase} hover:border-[#464F61] cursor-text flex items-center ${loading ? 'pr-8' : ''}`
              : `${inlineBase} cursor-text flex items-center`
          } overflow-hidden whitespace-nowrap select-none`}
        >
          <span className={value ? 'text-[#E8ECF2]' : 'text-[#6E7787]'}>
            {value ? formattedDisplay : placeholder}
          </span>
        </div>
      )}

      {loading && (
        <Loader2 className="w-3.5 h-3.5 text-[#7AB7FF] animate-spin absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
      )}
    </div>
  );
};
