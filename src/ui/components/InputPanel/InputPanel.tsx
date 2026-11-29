// src/ui/components/InputPanel/InputPanel.tsx
// Four input methods: paste, upload, GitHub URL, sample picker.

import { useState, useRef, useCallback } from 'react';
import type { ChangeEvent } from 'react';
import './InputPanel.css';

// Bundled samples (zero-network)
import legacyJson from '../../../data/samples/legacy.json';
import midageJson from '../../../data/samples/midage.json';
import modernJson from '../../../data/samples/modern.json';

const MAX_FILE_SIZE = 1024 * 1024; // 1 MB

interface Sample {
  id: string;
  label: string;
  description: string;
  emoji: string;
  json: object;
}

const SAMPLES: Sample[] = [
  {
    id: 'legacy',
    label: 'Legacy Express App',
    description: '2016-era Node.js app',
    emoji: '💀',
    json: legacyJson,
  },
  {
    id: 'midage',
    label: 'Mid-age React App',
    description: 'Mixed health',
    emoji: '👻',
    json: midageJson,
  },
  {
    id: 'modern',
    label: 'Modern App',
    description: 'Up-to-date stack',
    emoji: '🏮',
    json: modernJson,
  },
];

type InputMode = 'paste' | 'upload' | 'github';

interface InputPanelProps {
  onScan: (json: string) => void;
  onGithubScan: (url: string, json: string) => void;
  isScanning: boolean;
}

export function InputPanel({ onScan, onGithubScan, isScanning }: InputPanelProps) {
  const [mode, setMode] = useState<InputMode>('paste');
  const [pasteText, setPasteText] = useState('');
  const [githubUrl, setGithubUrl] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [githubLoading, setGithubLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const validateAndScan = useCallback((text: string) => {
    setError(null);
    if (!text.trim()) {
      setError('Please paste your package.json content.');
      return;
    }
    onScan(text);
  }, [onScan]);

  function handlePasteSubmit(e: React.FormEvent) {
    e.preventDefault();
    validateAndScan(pasteText);
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);

    if (file.size > MAX_FILE_SIZE) {
      setError(`File too large (${(file.size / 1024).toFixed(0)} KB). Maximum is 1 MB.`);
      return;
    }

    const reader = new FileReader();
    reader.onload = (evt) => {
      const text = evt.target?.result;
      if (typeof text === 'string') {
        validateAndScan(text);
      }
    };
    reader.readAsText(file);
  }

  async function handleGithubSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const url = githubUrl.trim();
    if (!url) {
      setError('Please enter a GitHub repository URL.');
      return;
    }

    if (!url.match(/^https:\/\/github\.com\/[^/]+\/[^/]+/)) {
      setError('Invalid GitHub URL. Expected format: https://github.com/owner/repo');
      return;
    }

    setGithubLoading(true);
    try {
      const { fetchGithubPackageJson } = await import('../../../core/github.ts');
      const result = await fetchGithubPackageJson(url, (u, init) => fetch(u, init));
      if (!result.ok) {
        setError(result.error.message);
        return;
      }
      onGithubScan(url, result.value);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch from GitHub.');
    } finally {
      setGithubLoading(false);
    }
  }

  function loadSample(sample: Sample) {
    setError(null);
    onScan(JSON.stringify(sample.json, null, 2));
  }

  return (
    <div className="input-panel">
      <div className="input-tabs" role="tablist" aria-label="Input method">
        {(['paste', 'upload', 'github'] as InputMode[]).map(m => (
          <button
            key={m}
            role="tab"
            aria-selected={mode === m}
            className={`input-tab ${mode === m ? 'input-tab--active' : ''}`}
            onClick={() => { setMode(m); setError(null); }}
            id={`tab-${m}`}
            aria-controls={`panel-${m}`}
          >
            {m === 'paste' && '📋 Paste'}
            {m === 'upload' && '📁 Upload'}
            {m === 'github' && '🐙 GitHub'}
          </button>
        ))}
      </div>

      <div className="input-tab-panels">
        {/* Paste */}
        {mode === 'paste' && (
          <div id="panel-paste" role="tabpanel" aria-labelledby="tab-paste">
            <form onSubmit={handlePasteSubmit} className="input-form">
              <label htmlFor="paste-input" className="input-label">
                Paste your <code>package.json</code>
              </label>
              <textarea
                id="paste-input"
                className="input-textarea"
                value={pasteText}
                onChange={e => setPasteText(e.target.value)}
                placeholder={'{\n  "dependencies": {\n    "express": "^4.18.0"\n  }\n}'}
                rows={8}
                aria-describedby={error ? 'input-error' : undefined}
                spellCheck={false}
                autoComplete="off"
              />
              {error && <p id="input-error" className="input-error" role="alert">{error}</p>}
              <button
                type="submit"
                className="input-submit-btn"
                disabled={isScanning || !pasteText.trim()}
                aria-label="Scan dependencies"
              >
                {isScanning ? 'Scanning…' : '⚰️ Exhume the dead'}
              </button>
            </form>
          </div>
        )}

        {/* Upload */}
        {mode === 'upload' && (
          <div id="panel-upload" role="tabpanel" aria-labelledby="tab-upload">
            <div className="input-form">
              <label htmlFor="file-input" className="input-label">
                Upload a <code>package.json</code> file
              </label>
              <div
                className="input-dropzone"
                onClick={() => fileInputRef.current?.click()}
                onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click(); }}
                tabIndex={0}
                role="button"
                aria-label="Click to upload package.json"
              >
                <span className="input-dropzone-icon" aria-hidden="true">📂</span>
                <span className="input-dropzone-text">
                  Click or drop a <code>package.json</code> file here
                </span>
                <span className="input-dropzone-hint">Maximum 1 MB</span>
              </div>
              <input
                ref={fileInputRef}
                id="file-input"
                type="file"
                accept=".json,application/json"
                onChange={handleFileChange}
                className="input-file-hidden"
                aria-label="Upload package.json file"
              />
              {error && <p id="input-error" className="input-error" role="alert">{error}</p>}
            </div>
          </div>
        )}

        {/* GitHub URL */}
        {mode === 'github' && (
          <div id="panel-github" role="tabpanel" aria-labelledby="tab-github">
            <form onSubmit={handleGithubSubmit} className="input-form">
              <label htmlFor="github-input" className="input-label">
                Enter a public GitHub repository URL
              </label>
              <input
                id="github-input"
                type="url"
                className="input-text"
                value={githubUrl}
                onChange={e => setGithubUrl(e.target.value)}
                placeholder="https://github.com/expressjs/express"
                aria-describedby={error ? 'input-error' : undefined}
                autoComplete="url"
              />
              {error && <p id="input-error" className="input-error" role="alert">{error}</p>}
              <button
                type="submit"
                className="input-submit-btn"
                disabled={isScanning || githubLoading || !githubUrl.trim()}
                aria-label="Fetch and scan from GitHub"
              >
                {githubLoading ? 'Fetching…' : isScanning ? 'Scanning…' : '⚰️ Exhume from GitHub'}
              </button>
            </form>
          </div>
        )}
      </div>

      {/* Sample projects */}
      <div className="input-samples">
        <p className="input-samples-label">Exhume a famous project:</p>
        <div className="input-samples-row">
          {SAMPLES.map(sample => (
            <button
              key={sample.id}
              className="input-sample-btn"
              onClick={() => loadSample(sample)}
              disabled={isScanning}
              aria-label={`Load sample: ${sample.label} — ${sample.description}`}
            >
              <span className="input-sample-emoji" aria-hidden="true">{sample.emoji}</span>
              <span className="input-sample-label">{sample.label}</span>
              <span className="input-sample-desc">{sample.description}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
