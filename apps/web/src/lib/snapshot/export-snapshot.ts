import type { SnapshotService } from '../../core/snapshot';
import type { SnapshotWriter } from '../../core/transports';

export type SnapshotExportService = Pick<
  SnapshotService,
  'exportLocal' | 'keyPolicy'
>;

export async function exportSnapshotThroughTransport(
  snapshot: SnapshotExportService,
  createTransport: () => SnapshotWriter,
): Promise<void> {
  const exported = await snapshot.exportLocal();
  const transport = createTransport();
  const payload = snapshot.keyPolicy.forTransport(exported, transport);
  await transport.writeRaw(payload);
}
