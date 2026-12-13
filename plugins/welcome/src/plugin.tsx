import { Home } from 'lucide-react';
import {
  createFrontendPlugin,
  PageBlueprint,
  NavItemBlueprint,
} from '@plugin-web/frontend-plugin-api';
import { welcomeRouteRef } from './routes';
import { WelcomePage } from './components/WelcomePage';

export const welcomePlugin = createFrontendPlugin({
  id: 'welcome',
  extensions: [
    PageBlueprint.make({
      name: 'main',
      params: {
        defaultPath: '/',
        defaultTitle: 'Overview',
        routeRef: welcomeRouteRef,
        element: <WelcomePage />,
      },
    }),
    NavItemBlueprint.make({
      name: 'nav',
      params: {
        routeRef: welcomeRouteRef,
        title: 'Overview',
        icon: <Home className="size-4" strokeWidth={1.75} />,
        order: 0,
      },
    }),
  ],
});

export default welcomePlugin;
