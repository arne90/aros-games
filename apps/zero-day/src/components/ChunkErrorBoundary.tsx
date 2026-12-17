import { Component, type ReactNode } from 'react';

/** Catches a failed lazy chunk load (e.g. after a deploy or offline) so it doesn't blank the whole app. */
export class ChunkErrorBoundary extends Component<{ children: ReactNode; onClose: () => void }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="fixed inset-0 z-50 grid place-items-center bg-black/80 p-4" onClick={this.props.onClose}>
        <div className="max-w-sm rounded-2xl border border-slate-700 bg-slate-900 p-6 text-center text-sm text-slate-200 space-y-3">
          <p>Could not load the wardrobe. Check your connection, or reload the page.</p>
          <button type="button" onClick={() => window.location.reload()} className="text-emerald-400 underline">
            Reload
          </button>
        </div>
      </div>
    );
  }
}
