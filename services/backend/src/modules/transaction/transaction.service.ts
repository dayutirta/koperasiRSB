import { getProjectManager } from "../../config/blockchain.js";

function mapTransaction(t: any) {
  return {
    idUser: t.idUser ?? t[0],
    namaUser: t.namaUser ?? t[1],
    idProjek: t.idProjek ?? t[2],
    judulProjek: t.judulProjek ?? t[3],
    ownerProjek: t.ownerProjek ?? t[4],
    jumlahToken: (t.jumlahToken ?? t[5]).toString(),
    totalNominal: (t.totalNominal ?? t[6]).toString(),
  };
}

export async function getAllTransactions(search?: string) {
  const pm = getProjectManager();
  const all = await pm.getAllTransaction();

  let result = all.map(mapTransaction);

  if (search?.trim()) {
    result = result.filter((t) =>
      t.namaUser.toLowerCase().includes(search.toLowerCase())
    );
  }

  return result;
}

export async function getTransactionsByUserId(userId: string) {
  const pm = getProjectManager();
  const txs = await pm.getTransactionByUserId(userId);

  if (!txs?.length) {
    throw Object.assign(new Error("Transaksi tidak ditemukan untuk user ini"), { statusCode: 404 });
  }

  return txs.map(mapTransaction);
}

export async function getTransactionsByProjectId(projectId: string) {
  const pm = getProjectManager();
  const txs = await pm.getTransactionByProjectId(projectId);

  if (!txs?.length) {
    throw Object.assign(new Error("Transaksi tidak ditemukan untuk project ini"), { statusCode: 404 });
  }

  return txs.map(mapTransaction);
}
