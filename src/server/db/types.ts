/** Interfaz mínima común a PGlite, sus transacciones y (a futuro) node-postgres. */
export interface Queryable {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<{ rows: T[] }>;
}
