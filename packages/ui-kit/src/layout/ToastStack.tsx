import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { CircleCheck, Info, OctagonAlert, TriangleAlert, X } from 'lucide-react';

export interface ToastItem {
  id: string;
  title?: string;
  message: string;
  severity?: 'info' | 'success' | 'warning' | 'error';
  action?: { label: string; onClick: () => void };
}

export interface ToastStackProps {
  items: readonly ToastItem[];
  onDismiss: (id: string) => void;
}

const ICONS = {
  info: Info,
  success: CircleCheck,
  warning: TriangleAlert,
  error: OctagonAlert,
};

const TONES = {
  info: 'text-select-text',
  success: 'text-success-text',
  warning: 'text-warning-text',
  error: 'text-danger-text',
};

export function ToastStack({ items, onDismiss }: ToastStackProps) {
  const reduce = useReducedMotion();

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed right-4 bottom-4 z-50 flex w-full max-w-sm flex-col gap-2"
    >
      <AnimatePresence initial={false}>
        {items.map((item) => {
          const sev = item.severity ?? 'info';
          const Icon = ICONS[sev];
          return (
            <motion.div
              key={item.id}
              layout
              initial={reduce ? false : { opacity: 0, y: 12, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.97 }}
              transition={{ duration: 0.16 }}
              className="pointer-events-auto flex items-start gap-2.5 rounded-2xl bg-surface px-3.5 py-3 text-fg shadow-[var(--shadow-overlay)]"
            >
              <Icon className={`mt-0.5 size-4 shrink-0 ${TONES[sev]}`} strokeWidth={1.75} />
              <div className="min-w-0 flex-1 text-[13px] leading-[18px]">
                {item.title && <div className="font-semibold text-fg">{item.title}</div>}
                <div className="text-fg-muted">{item.message}</div>
                {item.action && (
                  <button
                    type="button"
                    onClick={() => {
                      item.action?.onClick();
                      onDismiss(item.id);
                    }}
                    className="mt-1.5 text-[12px] font-medium text-select-text hover:underline"
                  >
                    {item.action.label}
                  </button>
                )}
              </div>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => onDismiss(item.id)}
                className="rounded-full p-1 text-fg-subtle hover:bg-subtle hover:text-fg"
              >
                <X className="size-3.5" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
