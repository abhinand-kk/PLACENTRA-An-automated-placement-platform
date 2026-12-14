import React from 'react';
import { AlertCircle, RotateCcw, Sparkles } from 'lucide-react';
import './DemoModeBanner.css';

export default function DemoModeBanner({ 
  role = 'Demo', 
  onReset = null, 
  actionToast = null,
  onDismissToast = null
}) {
  return (
    <div className="demo-mode-container" role="region" aria-label="Demo mode status">
      <div className="demo-mode-banner">
        <div className="demo-banner-left">
          <div className="demo-badge">
            <Sparkles size={14} className="demo-sparkle-icon" />
            <span>PANEL DEMO</span>
          </div>
          <div className="demo-text-content">
            <strong className="demo-headline">PRESENTATION DEMO MODE</strong>
            <span className="demo-divider">•</span>
            <span className="demo-subtitle">All sample records are fictional. Changes are not saved to production.</span>
          </div>
        </div>

        <div className="demo-banner-right">
          <span className="demo-role-tag">{role} Sandbox</span>
          {onReset && (
            <button 
              type="button" 
              className="demo-reset-btn"
              onClick={onReset}
              title="Reset fictional records to baseline"
            >
              <RotateCcw size={13} />
              <span>Reset State</span>
            </button>
          )}
        </div>
      </div>

      {actionToast && (
        <div className="demo-action-toast animate-toast-in">
          <AlertCircle size={16} className="toast-icon" />
          <span>{actionToast}</span>
          {onDismissToast && (
            <button 
              type="button" 
              className="toast-dismiss-btn"
              onClick={onDismissToast}
              aria-label="Dismiss toast"
            >
              &times;
            </button>
          )}
        </div>
      )}
    </div>
  );
}
