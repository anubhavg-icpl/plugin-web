import { Handle, Position, type NodeProps } from '@xyflow/react';
import { Cloud, Database, Globe, Layers, Server, Zap } from 'lucide-react';
import { NODE_KIND_META, type ArchNode as ArchNodeType, type ArchNodeKind } from '../model';

const ICONS: Record<ArchNodeKind, typeof Server> = {
  webapp: Globe,
  service: Server,
  database: Database,
  queue: Layers,
  cache: Zap,
  cloud: Cloud,
};

export function ArchNodeComponent({ data, selected }: NodeProps<ArchNodeType>) {
  const kind = data.kind ?? 'service';
  const meta = NODE_KIND_META[kind] ?? NODE_KIND_META.service;
  const Icon = ICONS[kind] ?? Server;

  return (
    <div
      className={`min-w-[205px] max-w-[240px] rounded-2xl bg-surface px-3.5 py-2.5 text-fg transition-shadow ${
        selected
          ? 'ring-2 ring-[var(--select)] shadow-[var(--shadow-overlay)]'
          : 'shadow-[var(--shadow-card)]'
      }`}
      style={{ borderLeft: `4px solid ${meta.accent}` }}
    >
      <Handle
        type="target"
        position={Position.Top}
        className="!size-2.5 !border-2 !border-surface !bg-[var(--select)]"
      />
      <div className="flex items-center gap-1.5">
        <Icon className="size-3.5 shrink-0" style={{ color: meta.accent }} strokeWidth={2} />
        <span
          className="text-[10px] font-semibold uppercase tracking-wider"
          style={{ color: meta.accent }}
        >
          {meta.label}
        </span>
      </div>
      <div className="mt-1 truncate text-[13px] font-semibold leading-tight text-fg">
        {data.label}
      </div>
      {data.subtitle && (
        <div className="mt-0.5 truncate text-[11px] leading-4 text-fg-muted">{data.subtitle}</div>
      )}
      <Handle
        type="source"
        position={Position.Bottom}
        className="!size-2.5 !border-2 !border-surface !bg-[var(--select)]"
      />
    </div>
  );
}
