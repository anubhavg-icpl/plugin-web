import type { FrontendPlugin } from '@plugin-web/frontend-plugin-api';
import { welcomePlugin } from '@plugin-web/plugin-welcome';
import { diagramCanvasPlugin } from '@plugin-web/plugin-diagram-canvas';
import { markdownVisualizerPlugin } from '@plugin-web/plugin-markdown-visualizer';
import { platformInspectorPlugin } from '@plugin-web/plugin-platform-inspector';

/**
 * Plug-and-play plugin registry.
 * Adding or removing a plugin requires touching ONLY this list — zero shell changes.
 */
export const plugins: readonly FrontendPlugin[] = [
  welcomePlugin,
  diagramCanvasPlugin,
  markdownVisualizerPlugin,
  platformInspectorPlugin,
];
