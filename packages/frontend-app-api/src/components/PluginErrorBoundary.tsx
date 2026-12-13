import { Component, type ErrorInfo, type ReactNode } from 'react';

/** @public */
export interface PluginErrorBoundaryProps {
  pluginId: string;
  extensionId?: string;
  children: ReactNode;
  fallback?: (error: Error, reset: () => void) => ReactNode;
}

interface State {
  error: Error | null;
}

/**
 * Isolates render crashes inside a single plugin extension so the rest of the app shell stays usable.
 *
 * @public
 */
export class PluginErrorBoundary extends Component<PluginErrorBoundaryProps, State> {
  override state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(
      `[PluginErrorBoundary] Plugin "${this.props.pluginId}"${this.props.extensionId ? ` (${this.props.extensionId})` : ''} threw:`,
      error,
      info.componentStack,
    );
  }

  private reset = () => {
    this.setState({ error: null });
  };

  override render() {
    if (this.state.error) {
      if (this.props.fallback) {
        return this.props.fallback(this.state.error, this.reset);
      }
      return (
        <div
          role="alert"
          style={{
            padding: '1.25rem',
            borderRadius: '0.75rem',
            border: '1px solid var(--border, #e5e7eb)',
            background: 'var(--surface, #fff)',
            color: 'var(--fg, #111)',
          }}
        >
          <p style={{ fontWeight: 600, margin: 0 }}>
            Plugin "{this.props.pluginId}" failed to render
          </p>
          <pre style={{ marginTop: '0.5rem', fontSize: '0.8rem', whiteSpace: 'pre-wrap', opacity: 0.8 }}>
            {this.state.error.message}
          </pre>
          <button
            type="button"
            onClick={this.reset}
            style={{
              marginTop: '0.75rem',
              padding: '0.4rem 0.9rem',
              borderRadius: '999px',
              border: '1px solid currentColor',
              background: 'transparent',
              cursor: 'pointer',
            }}
          >
            Retry
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
