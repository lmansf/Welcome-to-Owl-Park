/**
 * The daily gifts per address, in the Collections object's SQLite beside the collections. Each owl takes
 * the shop's gift and the nest's furniture gift once a park day; a fresh guest pass is a fresh owl, so a
 * script minting passes could take a gift with each. This counts the gifts given to owls from one
 * address (keyed with the signing secret, `addressKey`, so the address itself is never kept) and stops
 * at `GIFTS_PER_ADDRESS` of each kind a day: plenty for a household or a small class on one address,
 * far too few to farm. Unlike the Worker's own counts (limits.ts) it holds across all of the Worker's
 * copies, and it costs no extra request: the claim goes to this object anyway.
 * The days are the park's own (`parkDay`), so the count turns over when the gifts do.
 * Written without platform APIs beyond `SqlStorage`, so Node tests it.
 */
import { nextParkDayAt, parkDay } from '@owl-park/shared';

/** Gifts of each kind a day to owls on one address. */
export const GIFTS_PER_ADDRESS = 10;

export type GiftKind = 'shop' | 'nest';

/** A claim refused for its address: try again in `wait` seconds (when the park day turns). */
export interface AddressFull {
  full: true;
  wait: number;
}

export class GiftAddressBook {
  constructor(
    private readonly sql: SqlStorage,
    private readonly cap = GIFTS_PER_ADDRESS,
  ) {
    sql.exec(
      'CREATE TABLE IF NOT EXISTS gift_addresses (day TEXT NOT NULL, addr TEXT NOT NULL, kind TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (day, addr, kind))',
    );
  }

  /** Null while this address may take another gift of this kind today; else how long until it may. */
  full(addr: string, kind: GiftKind, now: number): AddressFull | null {
    const row = this.sql
      .exec<{ n: number }>('SELECT n FROM gift_addresses WHERE day = ? AND addr = ? AND kind = ?', parkDay(now), addr, kind)
      .toArray()[0];
    if (!row || row.n < this.cap) return null;
    return { full: true, wait: Math.max(1, Math.ceil((nextParkDayAt(now) - now) / 1000)) };
  }

  /** A gift went to an owl on this address; the other days' counts are swept. */
  given(addr: string, kind: GiftKind, now: number): void {
    const day = parkDay(now);
    this.sql.exec(
      'INSERT INTO gift_addresses (day, addr, kind, n) VALUES (?, ?, ?, 1) ON CONFLICT (day, addr, kind) DO UPDATE SET n = n + 1',
      day,
      addr,
      kind,
    );
    this.sql.exec('DELETE FROM gift_addresses WHERE day <> ?', day);
  }
}
