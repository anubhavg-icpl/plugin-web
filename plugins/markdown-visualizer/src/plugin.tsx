import { FileText } from 'lucide-react';
import {
  CommandBlueprint,
  createFrontendPlugin,
  NavItemBlueprint,
  notificationApiRef,
  PageBlueprint,
  storageApiRef,
} from '@plugin-web/frontend-plugin-api';
import { markdownVisualizerRouteRef } from './routes';
import { MarkdownVisualizerPage } from './components/MarkdownVisualizerPage';
import { STARTER_MARKDOWN } from './markdown';

export const markdownVisualizerPlugin = createFrontendPlugin({
  id: 'markdown-visualizer',
  extensions: [
    PageBlueprint.make({
      name: 'main',
      params: {
        defaultPath: '/markdown',
        defaultTitle: 'Markdown Docs',
        routeRef: markdownVisualizerRouteRef,
        element: <MarkdownVisualizerPage />,
      },
    }),
    NavItemBlueprint.make({
      name: 'nav',
      params: {
        routeRef: markdownVisualizerRouteRef,
        title: 'Markdown Docs',
        icon: <FileText className="size-4" strokeWidth={1.75} />,
        order: 20,
      },
    }),
    CommandBlueprint.make({
      name: 'reset-sample',
      params: {
        title: 'Reset Markdown to Architecture Guide',
        section: 'Markdown Docs',
        run: async (apis) => {
          await apis.get(storageApiRef)?.forBucket('markdown-visualizer').set('active-markdown', STARTER_MARKDOWN);
          apis.get(notificationApiRef)?.post({
            title: 'Markdown reset',
            message: 'Restored starter Architecture Guide template.',
            severity: 'info',
          });
        },
      },
    }),
  ],
});

export default markdownVisualizerPlugin;
