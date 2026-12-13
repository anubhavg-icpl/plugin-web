/**
 * Shared component library for plugin-web, powered by UI Stacks (MIT) tokens & components.
 * All plugins import UI exclusively from this package (ADR-0004).
 *
 * @packageDocumentation
 */

// UI Stacks MIT Components
export { Button, type ButtonProps, type ButtonVariant, type ButtonSize, type ButtonShape } from './uistacks/button';
export {
  IconButton,
  type IconButtonProps,
  type IconButtonVariant,
  type IconButtonShape,
  type IconButtonSize,
} from './uistacks/icon-button';
export { CopyButton, type CopyButtonProps, type CopyButtonSize, type CopyButtonVariant } from './uistacks/copy-button';
export { Tabs, type TabsProps, type TabItem, type TabsVariant } from './uistacks/tabs';
export { TreeView, type TreeViewProps, type TreeNode, type TreeBadgeTone } from './uistacks/tree-view';
export { Badge, type BadgeProps, type BadgeTone, type BadgeVariant, type BadgeSize } from './uistacks/badge';
export {
  EmptyState,
  type EmptyStateProps,
  type EmptyStateVariant,
  type EmptyStateAction,
} from './uistacks/empty-state';
export {
  AlertBanner,
  type AlertBannerProps,
  type AlertBannerVariant,
  type AlertBannerAction,
} from './uistacks/alert-banner';
export { Input, type InputProps, type InputSize, type InputVariant, type InputValidation } from './uistacks/input';
export {
  SearchInput,
  type SearchInputProps,
  type SearchInputSize,
  type SearchInputHandle,
} from './uistacks/search-input';
export {
  Textarea,
  type TextareaProps,
  type TextareaSize,
  type TextareaVariant,
  type TextareaValidation,
} from './uistacks/textarea';
export { Tooltip, type TooltipProps, type TooltipPlacement } from './uistacks/tooltip';

// Platform Layout Primitives
export { Card, CardHeader, type CardProps, type CardHeaderProps } from './layout/Card';
export {
  PageShell,
  PageHeader,
  Toolbar,
  SplitPane,
  type PageShellProps,
  type PageHeaderProps,
  type ToolbarProps,
  type SplitPaneProps,
} from './layout/PageLayout';
export {
  CommandPalette,
  type CommandPaletteProps,
  type PaletteCommand,
} from './layout/CommandPalette';
export { ToastStack, type ToastStackProps, type ToastItem } from './layout/ToastStack';
