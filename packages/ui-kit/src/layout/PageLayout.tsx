import type { ReactNode } from 'react';

export interface PageShellProps {
  children: ReactNode;
  /** Full-bleed workspaces (diagram canvas, split markdown editor) set `fullHeight`. */
  fullHeight?: boolean;
  className?: string;
}

export function PageShell({ children, fullHeight = false, className = '' }: PageShellProps) {
  return (
    <div
      className={
        fullHeight
          ? `flex h-full min-h-0 flex-col bg-canvas text-fg ${className}`
          : `mx-auto flex w-full max-w-6xl flex-col gap-6 px-6 py-6 text-fg ${className}`
      }
    >
      {children}
    </div>
  );
}

export interface PageHeaderProps {
  title: ReactNode;
  subtitle?: ReactNode;
  badge?: ReactNode;
  actions?: ReactNode;
  bordered?: boolean;
}

export function PageHeader({ title, subtitle, badge, actions, bordered = false }: PageHeaderProps) {
  return (
    <header
      className={`flex flex-wrap items-center justify-between gap-4 ${
        bordered ? 'border-b border-border bg-surface px-5 py-3.5' : ''
      }`}
    >
      <div className="min-w-0">
        <div className="flex items-center gap-2.5">
          <h1 className="truncate text-[20px] font-semibold tracking-[-0.015em] text-fg">{title}</h1>
          {badge}
        </div>
        {subtitle && <p className="mt-0.5 text-[13px] text-fg-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export interface ToolbarProps {
  children: ReactNode;
  className?: string;
}

export function Toolbar({ children, className = '' }: ToolbarProps) {
  return (
    <div
      role="toolbar"
      className={`flex flex-wrap items-center gap-2 border-b border-border bg-surface px-4 py-2 ${className}`}
    >
      {children}
    </div>
  );
}

export interface SplitPaneProps {
  left: ReactNode;
  right: ReactNode;
  className?: string;
}

export function SplitPane({ left, right, className = '' }: SplitPaneProps) {
  return (
    <div className={`grid min-h-0 flex-1 grid-cols-1 divide-y divide-border lg:grid-cols-2 lg:divide-x lg:divide-y-0 ${className}`}>
      <div className="min-h-0 overflow-auto">{left}</div>
      <div className="min-h-0 overflow-auto">{right}</div>
    </div>
  );
}
