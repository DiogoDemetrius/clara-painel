/** Tudo o que os visitantes da demonstração enviam divide este espaço. Cheio, sai o mais antigo. */
const MAXIMO = 150 * 1024 * 1024;
const guardados = new Map<string, Uint8Array<ArrayBuffer>>();
let usado = 0;

function soltar(chave: string) {
  usado -= guardados.get(chave)?.length ?? 0;
  guardados.delete(chave);
}

/** Os arquivos de um visitante, só na memória. */
export class Gaveta {
  private readonly dono = crypto.randomUUID();
  guardar(id: number, bytes: Uint8Array<ArrayBuffer>) {
    const chave = `${this.dono} ${id}`;
    soltar(chave);
    while (guardados.size && usado + bytes.length > MAXIMO) soltar(guardados.keys().next().value!);
    guardados.set(chave, bytes);
    usado += bytes.length;
  }
  ler(id: number) {
    return guardados.get(`${this.dono} ${id}`);
  }
  apagar(id: number) {
    soltar(`${this.dono} ${id}`);
  }
}
