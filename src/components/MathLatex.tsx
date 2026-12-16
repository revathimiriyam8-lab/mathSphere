import { useEffect, useRef } from 'react';
import katex from 'katex';

interface MathLatexProps {
  math: string;
  displayMode?: boolean;
  className?: string;
}

export function MathLatex({ math, displayMode = false, className = '' }: MathLatexProps) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!ref.current) return;
    try {
      katex.render(math || '', ref.current, {
        displayMode,
        throwOnError: false,
        strict: false,
      });
    } catch {
      if (ref.current) {
        ref.current.textContent = math;
      }
    }
  }, [math, displayMode]);

  return <span ref={ref} className={className} />;
}
