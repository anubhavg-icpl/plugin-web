declare module 'virtual:harness-target' {
  import type { FrontendPlugin } from '@plugin-web/frontend-plugin-api';
  import type { HarnessConfig } from '../config';

  export const plugins: readonly FrontendPlugin[];
  export const harnessConfig: HarnessConfig;
}
