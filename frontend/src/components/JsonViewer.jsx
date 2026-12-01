import React, { useEffect, useRef, useState } from 'react';

export default function JsonViewer({ data, title = 'Response JSON' }) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef(null);
  const formatted = typeof data === 'string' ? data : JSON.stringify(data, null, 2);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(formatted);
      setCopied(true);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="json-viewer">
      <div className="code-header">
        <span className="code-lang">{title}</span>
        <button type="button" className="copy-btn" onClick={handleCopy}>
          {copied ? 'Copied' : 'Copy JSON'}
        </button>
      </div>
      <pre className="json-pre">
        <code>{formatted}</code>
      </pre>
    </div>
  );
}
