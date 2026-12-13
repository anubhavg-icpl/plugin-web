import { createExtensionBlueprint } from '../wiring/createExtensionBlueprint';
import { coreExtensionData, type CommandItem } from '../wiring/coreExtensionData';

/** @public */
export interface CommandBlueprintParams {
  title: string;
  section?: string;
  shortcut?: string;
  /** Runs with the app's API holder, so commands can reach any service. */
  run: (apis: import('../apis/createApiRef').ApiHolder) => void | Promise<void>;
}

/**
 * Contributes an action to the host command palette (Ctrl/Cmd+K). Attach point: `app/root` → `commands`.
 *
 * @public */
export const CommandBlueprint = createExtensionBlueprint<
  CommandBlueprintParams,
  Record<string, never>,
  Record<string, never>
>({
  kind: 'command',
  attachTo: { id: 'app/root', input: 'commands' },
  output: [coreExtensionData.command],
  factory(params, ctx) {
    const item: CommandItem = {
      id: ctx.node.id,
      title: params.title,
      section: params.section,
      shortcut: params.shortcut,
      run: () => params.run(ctx.apis),
    };
    return [{ id: coreExtensionData.command.id, value: item }];
  },
});
