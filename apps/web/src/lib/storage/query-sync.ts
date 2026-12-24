import type { QueryClient } from '@tanstack/react-query';
import type { Storage } from '../../core/storage';
import { itemsKeys } from './query-keys';

export function invalidatesItemsOnWrite(
  storage: Storage,
  queryClient: Pick<QueryClient, 'invalidateQueries'>,
): () => void {
  return storage.onWrite(() => {
    void queryClient.invalidateQueries({ queryKey: itemsKeys.all });
  });
}
