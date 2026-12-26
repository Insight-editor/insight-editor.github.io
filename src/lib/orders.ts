import "server-only";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Order } from "./types";

const folder = join(process.cwd(), ".private");
const file = join(folder, "orders.json");

export const readOrders = (): Order[] => (existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : []);

export function writeOrders(orders: Order[]) {
  mkdirSync(folder, { recursive: true });
  writeFileSync(`${file}.tmp`, `${JSON.stringify(orders, null, 2)}\n`);
  renameSync(`${file}.tmp`, file);
}
