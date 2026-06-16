/**
 * SecureImage.jsx
 *
 * Renders images and files stored at /api/files/:filename.
 * Because browser <img src> tags cannot send Authorization headers,
 * this component fetches the file via axios (which sends the JWT token),
 * converts it to a Blob URL, and uses that for rendering.
 *
 * Direct URL access (/api/files/xxx) without a valid token returns 401.
 */

import { useState, useEffect } from 'react';
import api from '../api';

/**
 * Converts a stored file path (e.g. "/uploads/file-123.jpg" or "uploads/file.png")
 * to the secure API URL relative to the Axios baseURL: "/files/file-123.jpg"
 */
export function toSecureUrl(filePath) {
  if (!filePath) return null;
  // Extract just the filename — strip any leading path segments
  const filename = filePath.split('/').pop();
  return `/files/${filename}`;
}

/**
 * Hook: Fetches a protected file and returns a blob URL + loading/error state.
 * Automatically revokes the object URL on cleanup to prevent memory leaks.
 *
 * @param {string|null} filePath - Raw file path from DB (e.g. "/uploads/file.jpg")
 * @returns {{ blobUrl: string|null, loading: boolean, error: boolean }}
 */
export function useSecureFile(filePath) {
  const [blobUrl, setBlobUrl] = useState(null);
  const [loading, setLoading]  = useState(false);
  const [error, setError]      = useState(false);

  const secureUrl = filePath ? toSecureUrl(filePath) : null;

  useEffect(() => {
    if (!secureUrl) { setBlobUrl(null); return; }

    let revoked = false;
    setLoading(true);
    setError(false);

    api.get(secureUrl, { responseType: 'blob' })
      .then(res => {
        if (revoked) return;
        const url = URL.createObjectURL(res.data);
        setBlobUrl(url);
      })
      .catch(() => { if (!revoked) setError(true); })
      .finally(() => { if (!revoked) setLoading(false); });

    return () => {
      revoked = true;
      setBlobUrl(prev => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
    };
  }, [secureUrl]);

  return { blobUrl, loading, error };
}

/**
 * SecureImage — Drop-in replacement for <img> that works with auth-protected files.
 *
 * Props:
 *   filePath   — raw DB path e.g. "/uploads/file-123.jpg"
 *   alt        — img alt text
 *   style      — CSS style object
 *   className  — CSS class
 *   fallback   — ReactNode to show on error (default: broken image icon)
 */
export default function SecureImage({ filePath, alt = 'Attachment', style, className, fallback }) {
  const { blobUrl, loading, error } = useSecureFile(filePath);

  if (!filePath) return null;

  if (loading) {
    return (
      <div
        className={className}
        style={{
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: 'var(--gray-100)', borderRadius: 'var(--radius-md)',
          color: 'var(--text-muted)', fontSize: 12,
          ...style
        }}
      >
        <span style={{ opacity: 0.5 }}>⏳</span>
      </div>
    );
  }

  if (error || !blobUrl) {
    return fallback || (
      <div
        className={className}
        style={{
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: 'var(--gray-50)', borderRadius: 'var(--radius-md)',
          color: 'var(--text-muted)', fontSize: 12, border: '1px dashed var(--gray-300)',
          ...style
        }}
      >
        <span title="Could not load image">🖼️</span>
      </div>
    );
  }

  return <img src={blobUrl} alt={alt} style={style} className={className} />;
}

/**
 * SecurePdfFrame — Renders a PDF file inside an iframe using a secure blob URL.
 */
export function SecurePdfFrame({ filePath, style }) {
  const { blobUrl, loading, error } = useSecureFile(filePath);

  if (loading) return <div style={{ padding: 20, textAlign: 'center', color: 'var(--text-muted)' }}>Loading PDF…</div>;
  if (error || !blobUrl) return <div style={{ padding: 20, textAlign: 'center', color: 'var(--danger-500)' }}>Could not load PDF.</div>;

  return (
    <iframe
      src={blobUrl}
      title="PDF Attachment"
      style={{ width: '100%', height: '60vh', border: 'none', borderRadius: 'var(--radius-md)', ...style }}
    />
  );
}
