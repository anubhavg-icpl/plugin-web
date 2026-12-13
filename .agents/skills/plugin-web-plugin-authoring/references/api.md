# ApiRef: typed dependency injection

A plugin never constructs shared services itself. It asks for a contract.

## Define a contract (in the plugin that *provides* it)

```ts
import { createApiRef } from '@plugin-web/frontend-plugin-api';

export interface ArtifactCatalogApi {
  list(): Promise<Artifact[]>;
  get(id: string): Promise<Artifact | undefined>;
  save(artifact: Artifact): Promise<void>;
}

export const artifactCatalogApiRef = createApiRef<ArtifactCatalogApi>({ id: 'plugin-web.artifact-catalog' });
```

## Provide it

```ts
import { ApiBlueprint } from '@plugin-web/frontend-plugin-api';

export const artifactCatalogApi = ApiBlueprint.make({ namespace: 'app' })
  .create({
    name: 'artifact-catalog',
    params: { instance: artifactCatalogService },
    attachTo: { id: 'app/apis', input: 'apis' },
  });
```

## Consume it

```tsx
const catalog = useApi(artifactCatalogApiRef);
```

## Overriding / testing

The harness accepts `apis: { [artifactCatalogApiRef]: mockCatalog }` to replace any implementation in tests. The host app can override any `ApiRef` in `app-config.json` → no plugin code changes.

## Rules

- `ApiRef` ids are global: prefix with `plugin-web.` for platform contracts, `<plugin-id>.` for plugin-owned contracts.
- Keep contracts small and async-friendly.
- Don't put React in an ApiRef value.
