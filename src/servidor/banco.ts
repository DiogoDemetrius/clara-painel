import { chmodSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

/** Só a equipe da clínica fica aqui. Nada de paciente (LGPD): isso é sempre lido da API. */
const MIGRACOES = [
  `CREATE TABLE usuarios (
     id INTEGER PRIMARY KEY,
     nome TEXT NOT NULL,
     email TEXT NOT NULL UNIQUE COLLATE NOCASE,
     senha_hash TEXT NOT NULL,
     perfil TEXT NOT NULL CHECK (perfil IN ('recepcao', 'admin')),
     ativo INTEGER NOT NULL DEFAULT 1,
     trocar_senha INTEGER NOT NULL DEFAULT 1,
     criado_em INTEGER NOT NULL
   ) STRICT;
   CREATE TABLE sessoes (
     token_hash TEXT PRIMARY KEY,
     usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
     expira_em INTEGER NOT NULL
   ) STRICT;
   CREATE TABLE tentativas (chave TEXT NOT NULL, em INTEGER NOT NULL) STRICT;
   CREATE INDEX tentativas_chave ON tentativas (chave, em);`,
];

export type Banco = DatabaseSync;

export function abrirBanco(arquivo: string): Banco {
  if (arquivo !== ':memory:') mkdirSync(dirname(arquivo), { recursive: true });
  const db = new DatabaseSync(arquivo);
  if (arquivo !== ':memory:') chmodSync(arquivo, 0o600);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
  transacao(db, () => {
    const { user_version: v } = db.prepare('PRAGMA user_version').get() as { user_version: number };
    MIGRACOES.slice(v).forEach((sql) => db.exec(sql));
    db.exec(`PRAGMA user_version = ${MIGRACOES.length}`);
  });
  return db;
}

export function transacao<T>(db: Banco, fn: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try {
    const r = fn();
    db.exec('COMMIT');
    return r;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}
