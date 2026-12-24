'use client';

import type { ItemDraftInput } from '@branz/contracts';
import { useMutation, useQuery } from '@tanstack/react-query';
import { itemsKeys } from '../lib/storage/query-keys';
import { useStorageState } from '../lib/storage/storage-context';

export function useItems() {
  const state = useStorageState();
  const runtime = state.status === 'ready' ? state.runtime : null;

  return useQuery({
    queryKey: itemsKeys.all,
    enabled: runtime !== null,
    queryFn: async () => {
      if (!runtime) {
        throw new Error('Storage is not ready');
      }
      return runtime.items.list();
    },
  });
}

export interface UpdateItemVariables {
  readonly id: string;
  readonly draft: ItemDraftInput;
}

export function useItemMutations() {
  const state = useStorageState();
  const runtime = state.status === 'ready' ? state.runtime : null;
  const items = () => {
    if (!runtime) {
      throw new Error('Storage is not ready');
    }
    return runtime.items;
  };

  const create = useMutation({
    mutationFn: (draft: ItemDraftInput) => items().create(draft),
  });
  const update = useMutation({
    mutationFn: ({ id, draft }: UpdateItemVariables) =>
      items().update(id, draft),
  });
  const softDelete = useMutation({
    mutationFn: (id: string) => items().softDelete(id),
  });
  const restore = useMutation({
    mutationFn: (id: string) => items().restore(id),
  });

  return { create, update, softDelete, restore };
}
