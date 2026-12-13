import { Activity } from 'lucide-react';
import {
  createFrontendPlugin,
  NavItemBlueprint,
  PageBlueprint,
} from '@plugin-web/frontend-plugin-api';
import { platformInspectorRouteRef } from './routes';
import { PlatformInspectorPage } from './components/PlatformInspectorPage';

export const platformInspectorPlugin = createFrontendPlugin({
  id: 'platform-inspector',
  extensions: [
    PageBlueprint.make({
      name: 'main',
      params: {
        defaultPath: '/inspector',
        defaultTitle: 'Platform Inspector',
        routeRef: platformInspectorRouteRef,
        element: <PlatformInspectorPage />,
      },
    }),
    NavItemBlueprint.make({
      name: 'nav',
      params: {
        routeRef: platformInspectorRouteRef,
        title: 'Inspector',
        icon: <Activity className="size-4" strokeWidth={1.75} />,
        order: 90,
      },
    }),
  ],
});

export default platformInspectorPlugin;
