import type { QueryClient } from '@tanstack/react-query';
import type { SnapshotService } from '../../core/snapshot';
import type { Storage } from '../../core/storage';
import { itemsKeys } from './query-keys';

export function invalidatesItemsOnWrite(
  storage: Storage,
  queryClient: Pick<QueryClient, 'invalidateQueries'>,
): () => void {
  return storage.onWrite((event) => {
    if (event.origin !== 'local') {
      return;
    }
    void queryClient.invalidateQueries({ queryKey: itemsKeys.all });
  });
}

export function invalidatesItemsOnSnapshotApplied(
  snapshot: Pick<SnapshotService, 'subscribe'>,
  queryClient: Pick<QueryClient, 'invalidateQueries'>,
): () => void {
  return snapshot.subscribe(() => {
    void queryClient.invalidateQueries({ queryKey: itemsKeys.all });
  });
}
