import type { Entity } from "@campuscloud/shared";
export type Write =
  | { op: "put"; item: Entity; expected: "absent" | number }
  | {
      op: "delete";
      kind: string;
      id: string;
      expected: number;
      bookingId?: string;
    };
export interface ListQuery {
  scope?: string;
  index?: 1 | 2;
  from?: string;
  to?: string;
  limit?: number;
  after?: string;
}
export interface Page<T> {
  items: T[];
  cursor?: string;
}
export interface Store {
  get<T extends Entity>(kind: string, id: string): Promise<T | undefined>;
  list<T extends Entity>(kind: string, query?: ListQuery): Promise<Page<T>>;
  transact(writes: Write[], requestKey?: string): Promise<void>;
  close?(): void;
}
export const put = (
  item: Entity,
  expected: "absent" | number = "absent",
): Write => ({ op: "put", item, expected });
