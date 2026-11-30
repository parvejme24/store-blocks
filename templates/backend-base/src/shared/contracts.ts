import type { Router } from "express";

/** Opaque transaction handle: a Mongoose ClientSession or a Drizzle transaction. Only repositories unwrap it. */
export type TxContext = unknown;

export interface UnitOfWork {
  /** Runs fn in a transaction. Commits when it resolves, rolls back when it throws. */
  run<T>(fn: (tx: TxContext) => Promise<T>): Promise<T>;
}

/** What every module's index.ts exports so app.ts can mount it. */
export interface BackendModule {
  basePath: string;
  router: Router;
}
