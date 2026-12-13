import { Network } from 'lucide-react';
import {
  artifactCatalogApiRef,
  CommandBlueprint,
  createFrontendPlugin,
  NavItemBlueprint,
  notificationApiRef,
  PageBlueprint,
} from '@plugin-web/frontend-plugin-api';
import { diagramCanvasRouteRef } from './routes';
import { DiagramCanvasPage } from './components/DiagramCanvasPage';
import { DEFAULT_DIAGRAM, renderDiagramToSvg } from './model';

export const diagramCanvasPlugin = createFrontendPlugin({
  id: 'diagram-canvas',
  extensions: [
    PageBlueprint.make({
      name: 'main',
      params: {
        defaultPath: '/diagrams',
        defaultTitle: 'Diagram Canvas',
        routeRef: diagramCanvasRouteRef,
        element: <DiagramCanvasPage />,
      },
    }),
    NavItemBlueprint.make({
      name: 'nav',
      params: {
        routeRef: diagramCanvasRouteRef,
        title: 'Diagram Canvas',
        icon: <Network className="size-4" strokeWidth={1.75} />,
        order: 10,
      },
    }),
    CommandBlueprint.make({
      name: 'publish-starter',
      params: {
        title: 'Publish Starter Architecture Diagram',
        section: 'Diagram Canvas',
        run: async (apis) => {
          const catalog = apis.get(artifactCatalogApiRef);
          const notifs = apis.get(notificationApiRef);
          if (!catalog) return;
          await catalog.save({
            id: DEFAULT_DIAGRAM.id,
            kind: 'diagram',
            title: DEFAULT_DIAGRAM.title,
            summary: `${DEFAULT_DIAGRAM.nodes.length} nodes · ${DEFAULT_DIAGRAM.edges.length} connections`,
            previewSvg: renderDiagramToSvg(DEFAULT_DIAGRAM),
            data: DEFAULT_DIAGRAM,
          });
          notifs?.post({
            title: 'Diagram published',
            message: `Saved "::diagram[${DEFAULT_DIAGRAM.id}]" to Artifact Catalog`,
            severity: 'success',
          });
        },
      },
    }),
  ],
});

export default diagramCanvasPlugin;
