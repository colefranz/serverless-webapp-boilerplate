import {
  STORAGE_SNAPSHOT_VERSION,
  storageSnapshotSchema,
  type ItemRecord,
  type StorageSnapshot,
} from '@branz/contracts';
import {
  createSnapshotEvents,
  type SnapshotEvents,
  type SnapshotTransportCapability,
} from '@branz/local-first/backup';
import { APP_ERROR_CODES, AppError } from '../app-error';
import type { Storage } from '../storage';

export type { SnapshotTransportCapability };

export const EMPTY_SNAPSHOT_WARNING = 'This snapshot contains no items.';

export const NO_ACTIVE_ITEMS_WARNING =
  'This snapshot contains no active items.';

export const FUTURE_SNAPSHOT_ERROR =
  'This snapshot contains records dated in the future. Check the device clock and try again.';

export interface SnapshotCounts {
  readonly items: number;
  readonly active: number;
  readonly archived: number;
}

export interface SnapshotChanges {
  readonly added: number;
  readonly updated: number;
  readonly unchanged: number;
  readonly removed: number;
  readonly tombstones: number;
}

export interface StagedSnapshot {
  readonly snapshot: StorageSnapshot;
  readonly counts: SnapshotCounts;
  readonly localCounts: SnapshotCounts;
  readonly changes: SnapshotChanges;
  readonly warnings: readonly string[];
}

export interface SnapshotKeyPolicy {
  forTransport(
    snapshot: StorageSnapshot,
    capability: SnapshotTransportCapability,
  ): StorageSnapshot;
}

export interface SnapshotApplyOutcome {
  readonly counts: SnapshotCounts;
}

export interface SnapshotAppliedEvent {
  readonly snapshot: StorageSnapshot;
  readonly outcome: SnapshotApplyOutcome;
}

export type SnapshotAppliedListener = (
  event: SnapshotAppliedEvent,
) => void | Promise<void>;

export interface SnapshotService {
  exportLocal(): Promise<StorageSnapshot>;
  validate(value: unknown): StorageSnapshot;
  normalize(snapshot: StorageSnapshot): StorageSnapshot;
  equal(left: StorageSnapshot, right: StorageSnapshot): boolean;
  reconcile(local: StorageSnapshot, incoming: StorageSnapshot): StorageSnapshot;
  readonly keyPolicy: SnapshotKeyPolicy;
  stage(value: unknown): Promise<StagedSnapshot>;
  apply(value: unknown): Promise<SnapshotApplyOutcome>;
  subscribe(listener: SnapshotAppliedListener): () => void;
}

export interface SnapshotServiceOptions {
  readonly events?: SnapshotEvents<SnapshotAppliedEvent>;
}

export interface SnapshotValidationOptions {
  readonly now?: Date;
}

export class InvalidSnapshotError extends AppError {
  constructor(
    message = 'This is not a valid local-first boilerplate snapshot.',
  ) {
    super(message, APP_ERROR_CODES.invalidSnapshot);
    this.name = 'InvalidSnapshotError';
  }
}

function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value) ?? 'null';
  }
  if (Array.isArray(value)) {
    return `[${value.map((entry) => canonicalJson(entry)).join(',')}]`;
  }
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, entry]) => entry !== undefined)
    .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0));
  return `{${entries
    .map(([key, entry]) => `${JSON.stringify(key)}:${canonicalJson(entry)}`)
    .join(',')}}`;
}

function preferItem(candidate: ItemRecord, current: ItemRecord): boolean {
  const candidateTime = Date.parse(candidate.updatedAt);
  const currentTime = Date.parse(current.updatedAt);
  if (
    Number.isFinite(candidateTime) &&
    Number.isFinite(currentTime) &&
    candidateTime !== currentTime
  ) {
    return candidateTime > currentTime;
  }
  const candidateTombstone = candidate.deletedAt !== null;
  const currentTombstone = current.deletedAt !== null;
  if (candidateTombstone !== currentTombstone) {
    return candidateTombstone;
  }
  return canonicalJson(candidate) > canonicalJson(current);
}

function compareItems(left: ItemRecord, right: ItemRecord): number {
  if (left.id === right.id) {
    return 0;
  }
  return left.id < right.id ? -1 : 1;
}

function dedupeItems(items: readonly ItemRecord[]): ItemRecord[] {
  const byId = new Map<string, ItemRecord>();
  for (const item of items) {
    const existing = byId.get(item.id);
    if (!existing || preferItem(item, existing)) {
      byId.set(item.id, item);
    }
  }
  return [...byId.values()].sort(compareItems);
}

function assertNoFutureItems(
  items: readonly ItemRecord[],
  options: SnapshotValidationOptions,
): void {
  const { now } = options;
  if (!now) {
    return;
  }
  const nowTime = now.getTime();
  for (const item of items) {
    for (const timestamp of [item.createdAt, item.updatedAt, item.deletedAt]) {
      if (timestamp !== null && Date.parse(timestamp) > nowTime) {
        throw new InvalidSnapshotError(FUTURE_SNAPSHOT_ERROR);
      }
    }
  }
}

/**
 * Validates a snapshot payload. When `options.now` is supplied, item
 * timestamps later than `now` are rejected; otherwise that check is skipped.
 */
export function validateSnapshot(
  value: unknown,
  options: SnapshotValidationOptions = {},
): StorageSnapshot {
  const parsed = storageSnapshotSchema.safeParse(value);
  if (!parsed.success) {
    throw new InvalidSnapshotError();
  }
  assertNoFutureItems(parsed.data.items, options);
  return parsed.data;
}

export function normalizeSnapshot(
  snapshot: StorageSnapshot,
  options: SnapshotValidationOptions = {},
): StorageSnapshot {
  assertNoFutureItems(snapshot.items, options);
  return { ...snapshot, items: dedupeItems(snapshot.items) };
}

export function snapshotsEqual(
  left: StorageSnapshot,
  right: StorageSnapshot,
): boolean {
  return (
    left.version === right.version &&
    canonicalJson(normalizeSnapshot(left).items) ===
      canonicalJson(normalizeSnapshot(right).items)
  );
}

function laterExportedAt(left: string, right: string): string {
  const leftTime = Date.parse(left);
  const rightTime = Date.parse(right);
  if (Number.isFinite(leftTime) && Number.isFinite(rightTime)) {
    return rightTime > leftTime ? right : left;
  }
  return right > left ? right : left;
}

export function reconcileSnapshots(
  local: StorageSnapshot,
  incoming: StorageSnapshot,
): StorageSnapshot {
  return {
    version: STORAGE_SNAPSHOT_VERSION,
    exportedAt: laterExportedAt(local.exportedAt, incoming.exportedAt),
    items: dedupeItems([...local.items, ...incoming.items]),
  };
}

export function snapshotCounts(snapshot: StorageSnapshot): SnapshotCounts {
  let active = 0;
  for (const item of snapshot.items) {
    if (item.deletedAt === null) {
      active += 1;
    }
  }
  return {
    items: snapshot.items.length,
    active,
    archived: snapshot.items.length - active,
  };
}

function pickItemForTransport(item: ItemRecord): ItemRecord {
  return {
    id: item.id,
    name: item.name,
    notes: item.notes,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
    deletedAt: item.deletedAt,
  };
}

export function forTransport(
  snapshot: StorageSnapshot,
  capability: SnapshotTransportCapability,
): StorageSnapshot {
  if (capability.carriesSecrets) {
    return snapshot;
  }
  const parsed = storageSnapshotSchema.safeParse(snapshot);
  if (!parsed.success) {
    throw new InvalidSnapshotError();
  }
  const { version, exportedAt, items } = parsed.data;
  return {
    version,
    exportedAt,
    items: items.map(pickItemForTransport),
  };
}

function countChanges(
  localItems: readonly ItemRecord[],
  incomingItems: readonly ItemRecord[],
): SnapshotChanges {
  const localById = new Map(localItems.map((item) => [item.id, item]));
  const incomingIds = new Set(incomingItems.map((item) => item.id));
  let added = 0;
  let updated = 0;
  let unchanged = 0;
  let tombstones = 0;

  for (const incoming of incomingItems) {
    if (incoming.deletedAt !== null) {
      tombstones += 1;
    }
    const local = localById.get(incoming.id);
    if (!local) {
      added += 1;
      continue;
    }
    if (canonicalJson(local) === canonicalJson(incoming)) {
      unchanged += 1;
    } else {
      updated += 1;
    }
  }

  let removed = 0;
  for (const local of localItems) {
    if (!incomingIds.has(local.id)) {
      removed += 1;
    }
  }

  return { added, updated, unchanged, removed, tombstones };
}

function stageWarnings(items: readonly ItemRecord[]): string[] {
  if (items.length === 0) {
    return [EMPTY_SNAPSHOT_WARNING];
  }
  if (!items.some((item) => item.deletedAt === null)) {
    return [NO_ACTIVE_ITEMS_WARNING];
  }
  return [];
}

function isolateListener(
  listener: SnapshotAppliedListener,
): SnapshotAppliedListener {
  return async (event) => {
    try {
      await listener(event);
    } catch {
      // Listener failures must not reject a committed apply or skip later listeners.
    }
  };
}

export function createSnapshotService(
  storage: Storage,
  options: SnapshotServiceOptions = {},
): SnapshotService {
  const events = options.events ?? createSnapshotEvents<SnapshotAppliedEvent>();
  const keyPolicy: SnapshotKeyPolicy = { forTransport };

  function validationCeiling(): Date {
    return new Date(storage.clock.nextTimestamp());
  }

  function parseSnapshot(value: unknown): StorageSnapshot {
    const ceiling = validationCeiling();
    return normalizeSnapshot(validateSnapshot(value, { now: ceiling }), {
      now: ceiling,
    });
  }

  async function exportLocal(): Promise<StorageSnapshot> {
    const contents = await storage.snapshot.readAll();
    return normalizeSnapshot({
      version: STORAGE_SNAPSHOT_VERSION,
      exportedAt: storage.clock.nextTimestamp(),
      items: contents.items,
    });
  }

  async function stage(value: unknown): Promise<StagedSnapshot> {
    const snapshot = parseSnapshot(value);
    const contents = await storage.snapshot.readAll();
    const local = normalizeSnapshot({
      version: STORAGE_SNAPSHOT_VERSION,
      exportedAt: snapshot.exportedAt,
      items: contents.items,
    });

    return {
      snapshot,
      counts: snapshotCounts(snapshot),
      localCounts: snapshotCounts(local),
      changes: countChanges(local.items, snapshot.items),
      warnings: stageWarnings(snapshot.items),
    };
  }

  async function apply(value: unknown): Promise<SnapshotApplyOutcome> {
    const snapshot = parseSnapshot(value);

    await storage.snapshot.replaceAll(
      { items: snapshot.items },
      { origin: 'remote' },
    );
    const outcome: SnapshotApplyOutcome = {
      counts: snapshotCounts(snapshot),
    };
    try {
      await events.emit({ snapshot, outcome });
    } catch {
      // The apply already committed; notification failures must not reject it.
    }
    return outcome;
  }

  return {
    exportLocal,
    validate: (value) => validateSnapshot(value, { now: validationCeiling() }),
    normalize: (snapshot) =>
      normalizeSnapshot(snapshot, { now: validationCeiling() }),
    equal: snapshotsEqual,
    reconcile: reconcileSnapshots,
    keyPolicy,
    stage,
    apply,
    subscribe: (listener) => events.subscribe(isolateListener(listener)),
  };
}
