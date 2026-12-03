import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";
import type { Db, Document, IndexDescription } from "mongodb";

const { EJSON } = mongoose.mongo.BSON;

export interface BackupManifest {
  version: 1;
  createdAt: string;
  sourceDatabase: string;
  collections: Record<string, number>;
}

export interface BackupPayload {
  manifest: BackupManifest;
  collections: Record<string, unknown>;
  indexes: Record<string, IndexDescription[]>;
}

export interface RestoreResult {
  targetDatabase: string;
  counts: Record<string, number>;
  indexes: Record<string, number>;
}

function skipCollection(name: string): boolean {
  return name.startsWith("system.");
}

/**
 * Captures every user collection as canonical Extended JSON so ObjectId, Date,
 * Decimal128, and Binary values survive a round trip.
 */
export async function captureDatabase(db: Db): Promise<BackupPayload> {
  const infos = await db.listCollections({}, { nameOnly: true }).toArray();
  const names = infos
    .map((info) => info.name)
    .filter((name) => !skipCollection(name))
    .sort();

  const collections: Record<string, unknown> = {};
  const indexes: Record<string, IndexDescription[]> = {};
  const counts: Record<string, number> = {};

  for (const name of names) {
    const collection = db.collection(name);
    const [documents, indexList] = await Promise.all([
      collection.find({}).toArray(),
      collection.indexes(),
    ]);
    collections[name] = EJSON.serialize(documents, { relaxed: false });
    indexes[name] = indexList.filter((index) => index.name !== "_id_");
    counts[name] = documents.length;
  }

  return {
    manifest: {
      version: 1,
      createdAt: new Date().toISOString(),
      sourceDatabase: db.databaseName,
      collections: counts,
    },
    collections,
    indexes,
  };
}

export function writeBackup(payload: BackupPayload, destination: string): number {
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  const compressed = zlib.gzipSync(Buffer.from(JSON.stringify(payload), "utf8"), {
    level: 9,
  });
  fs.writeFileSync(destination, compressed);
  return compressed.byteLength;
}

export function readBackup(source: string): BackupPayload {
  const payload = JSON.parse(
    zlib.gunzipSync(fs.readFileSync(source)).toString("utf8"),
  ) as BackupPayload;

  if (payload.manifest?.version !== 1) {
    throw new Error("Unsupported or missing backup manifest version.");
  }
  if (!payload.collections || typeof payload.collections !== "object") {
    throw new Error("Backup file has no collections payload.");
  }
  return payload;
}

export async function restorePayload(
  payload: BackupPayload,
  targetDatabase: string,
  options: { drop?: boolean; force?: boolean } = {},
): Promise<RestoreResult> {
  const connection = mongoose.connection;
  const client = connection.getClient();
  const sourceDatabase = connection.name;

  if (targetDatabase === sourceDatabase && !options.force) {
    throw new Error(
      `Refusing to restore into the live database "${sourceDatabase}" without --force.`,
    );
  }

  const db = client.db(targetDatabase);
  const existing = await db.listCollections({}, { nameOnly: true }).toArray();
  if (existing.length > 0 && !options.drop) {
    throw new Error(
      `Target database "${targetDatabase}" is not empty. Pass --drop to replace its collections.`,
    );
  }

  if (options.drop) {
    for (const info of existing) {
      await db
        .collection(info.name)
        .drop()
        .catch(() => undefined);
    }
  }

  const counts: Record<string, number> = {};
  const indexes: Record<string, number> = {};

  for (const [name, encoded] of Object.entries(payload.collections)) {
    const documents = EJSON.deserialize(encoded as Document, {
      relaxed: false,
    }) as Document[];
    if (documents.length > 0) {
      await db.collection(name).insertMany(documents, { ordered: false });
    }
    const indexList = payload.indexes?.[name] ?? [];
    if (indexList.length > 0) {
      await db.collection(name).createIndexes(indexList);
    }
    counts[name] = documents.length;
    indexes[name] = indexList.length;
  }

  return { targetDatabase, counts, indexes };
}

export function assertCountsMatch(payload: BackupPayload, result: RestoreResult): void {
  const expected = payload.manifest.collections;
  for (const [name, count] of Object.entries(expected)) {
    if (result.counts[name] !== count) {
      throw new Error(
        `Collection ${name} restored ${result.counts[name] ?? 0} of ${count} documents.`,
      );
    }
  }
}

export function defaultBackupPath(database: string): string {
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const backupDir = fileURLToPath(new URL("../../../backups", import.meta.url));
  return path.join(backupDir, `${database}-${stamp}.json.gz`);
}

export function argValue(flag: string): string | undefined {
  const index = process.argv.indexOf(flag);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

export function hasFlag(flag: string): boolean {
  return process.argv.includes(flag);
}
