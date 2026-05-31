import swaggerUi from "swagger-ui-express";
import { Router } from "express";

const spec = {
  openapi: "3.0.0",
  info: {
    title: "Koperasi Digital API",
    version: "1.0.0",
    description: "Backend API untuk Koperasi Digital berbasis Blockchain (Besu)",
  },
  servers: [{ url: "/api/v1", description: "API v1" }],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: "http",
        scheme: "bearer",
        bearerFormat: "JWT",
      },
    },
    schemas: {
      Success: {
        type: "object",
        properties: {
          success: { type: "boolean", example: true },
          message: { type: "string" },
          data: { type: "object" },
        },
      },
      Error: {
        type: "object",
        properties: {
          success: { type: "boolean", example: false },
          message: { type: "string" },
        },
      },
      Pagination: {
        type: "object",
        properties: {
          page: { type: "integer" },
          limit: { type: "integer" },
          total: { type: "integer" },
          totalPages: { type: "integer" },
        },
      },
    },
  },
  security: [{ bearerAuth: [] }],
  paths: {
    // ── AUTH ──────────────────────────────────────────────────────────────────
    "/auth/register": {
      post: {
        tags: ["Auth"],
        summary: "Register user baru",
        security: [],
        requestBody: {
          content: {
            "multipart/form-data": {
              schema: {
                type: "object",
                required: ["nama","no_hp","password","tempat_lahir","tanggal_lahir","provinsi","kota","kecamatan","alamat","nik","foto_diri","foto_ktp"],
                properties: {
                  nama: { type: "string" },
                  no_hp: { type: "string", example: "081234567890" },
                  password: { type: "string", minLength: 8 },
                  tempat_lahir: { type: "string" },
                  tanggal_lahir: { type: "string", example: "1990-01-01" },
                  provinsi: { type: "string" },
                  kota: { type: "string" },
                  kecamatan: { type: "string" },
                  alamat: { type: "string" },
                  nik: { type: "string", minLength: 16, maxLength: 16 },
                  foto_diri: { type: "string", format: "binary" },
                  foto_ktp: { type: "string", format: "binary" },
                  foto_profile: { type: "string", format: "binary" },
                },
              },
            },
          },
        },
        responses: {
          201: { description: "Registrasi berhasil, OTP dikirim via WA" },
          409: { description: "Nomor HP sudah terdaftar" },
        },
      },
    },
    "/auth/verify-otp": {
      post: {
        tags: ["Auth"],
        summary: "Verifikasi OTP dari WhatsApp",
        security: [],
        requestBody: {
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["user_id", "otp"],
                properties: {
                  user_id: { type: "string", format: "uuid" },
                  otp: { type: "string", minLength: 6, maxLength: 6 },
                },
              },
            },
          },
        },
        responses: { 200: { description: "Verifikasi berhasil" }, 400: { description: "OTP salah/expired" } },
      },
    },
    "/auth/resend-otp": {
      post: {
        tags: ["Auth"],
        summary: "Kirim ulang OTP ke WhatsApp",
        security: [],
        requestBody: {
          content: {
            "application/json": {
              schema: { type: "object", required: ["user_id"], properties: { user_id: { type: "string", format: "uuid" } } },
            },
          },
        },
        responses: { 200: { description: "OTP terkirim" }, 429: { description: "OTP lama masih aktif" } },
      },
    },
    "/auth/login": {
      post: {
        tags: ["Auth"],
        summary: "Login",
        security: [],
        requestBody: {
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["no_hp", "password"],
                properties: { no_hp: { type: "string" }, password: { type: "string" } },
              },
            },
          },
        },
        responses: { 200: { description: "Login berhasil, token JWT" }, 401: { description: "Salah kredensial" } },
      },
    },
    "/auth/logout": {
      post: {
        tags: ["Auth"],
        summary: "Logout (blacklist token)",
        responses: { 200: { description: "Logout berhasil" } },
      },
    },

    // ── USER ──────────────────────────────────────────────────────────────────
    "/user/me": {
      get: { tags: ["User"], summary: "Profil user sendiri", responses: { 200: { description: "OK" } } },
      patch: {
        tags: ["User"],
        summary: "Update profil (termasuk signature untuk admin)",
        requestBody: {
          content: {
            "multipart/form-data": {
              schema: {
                type: "object",
                properties: {
                  nama: { type: "string" },
                  alamat: { type: "string" },
                  foto_profile: { type: "string", format: "binary" },
                  signature: { type: "string", format: "binary", description: "Admin only" },
                },
              },
            },
          },
        },
        responses: { 200: { description: "Profil diperbarui" } },
      },
    },
    "/user/me/password": {
      patch: {
        tags: ["User"],
        summary: "Ganti password",
        requestBody: {
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["current_password", "new_password"],
                properties: { current_password: { type: "string" }, new_password: { type: "string", minLength: 8 } },
              },
            },
          },
        },
        responses: { 200: { description: "Password diubah" }, 400: { description: "Password lama salah" } },
      },
    },
    "/user/upgrade-platinum": {
      post: {
        tags: ["User"],
        summary: "Ajukan upgrade ke PLATINUM",
        requestBody: {
          content: {
            "multipart/form-data": {
              schema: {
                type: "object",
                required: ["nama_bank", "no_rekening", "nama_pemilik_rekening", "bukti_pembayaran"],
                properties: {
                  nama_bank: { type: "string" },
                  no_rekening: { type: "string" },
                  nama_pemilik_rekening: { type: "string" },
                  nominal: { type: "integer", description: "Nominal setor tambahan (opsional)" },
                  bukti_pembayaran: { type: "string", format: "binary" },
                },
              },
            },
          },
        },
        responses: { 201: { description: "Pengajuan dikirim" } },
      },
    },
    "/user": {
      get: {
        tags: ["User"],
        summary: "[ADMIN] Daftar semua user",
        parameters: [
          { name: "search", in: "query", schema: { type: "string" } },
          { name: "status", in: "query", schema: { type: "string" } },
          { name: "page", in: "query", schema: { type: "integer" } },
          { name: "limit", in: "query", schema: { type: "integer" } },
        ],
        responses: { 200: { description: "OK" } },
      },
    },
    "/user/{id}/status": {
      patch: {
        tags: ["User"],
        summary: "[ADMIN] Update status user",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        requestBody: {
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["status"],
                properties: { status: { type: "string", enum: ["AKTIF","TIDAK AKTIF","DITOLAK","MENUNGGU KONFIRMASI"] } },
              },
            },
          },
        },
        responses: { 200: { description: "Status diperbarui" } },
      },
    },
    "/user/{id}/reject": {
      patch: {
        tags: ["User"],
        summary: "[ADMIN] Tolak user + notif WA",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        requestBody: {
          content: {
            "application/json": {
              schema: { type: "object", required: ["message"], properties: { message: { type: "string" } } },
            },
          },
        },
        responses: { 200: { description: "User ditolak, notif WA terkirim" } },
      },
    },
    "/user/acc-upgrade": {
      patch: {
        tags: ["User"],
        summary: "[ADMIN] Konfirmasi upgrade PLATINUM",
        requestBody: {
          content: {
            "application/json": {
              schema: { type: "object", required: ["topup_id"], properties: { topup_id: { type: "string", format: "uuid" } } },
            },
          },
        },
        responses: { 200: { description: "Upgrade dikonfirmasi" } },
      },
    },

    // ── WALLET ────────────────────────────────────────────────────────────────
    "/wallet/saldo": {
      get: { tags: ["Wallet"], summary: "Cek saldo via Wallet Service (BRI SNAP BI)", responses: { 200: { description: "OK" } } },
    },
    "/wallet/statement": {
      get: {
        tags: ["Wallet"],
        summary: "Bank statement via Wallet Service",
        parameters: [
          { name: "start_date", in: "query", schema: { type: "string", example: "2024-01-01" } },
          { name: "end_date", in: "query", schema: { type: "string", example: "2024-12-31" } },
        ],
        responses: { 200: { description: "OK" } },
      },
    },
    "/wallet/simpanan": {
      get: { tags: ["Wallet"], summary: "Wallet simpanan wajib & pokok (DB lokal)", responses: { 200: { description: "OK" } } },
    },

    // ── TOPUP ─────────────────────────────────────────────────────────────────
    "/topup/saldo": {
      post: {
        tags: ["Topup"],
        summary: "Topup saldo via Wallet Service",
        requestBody: {
          content: {
            "multipart/form-data": {
              schema: {
                type: "object",
                required: ["nominal","nama_bank","no_rekening","nama_pemilik_rekening","bukti_pembayaran"],
                properties: {
                  nominal: { type: "integer", example: 100000 },
                  nama_bank: { type: "string" },
                  no_rekening: { type: "string" },
                  nama_pemilik_rekening: { type: "string" },
                  bukti_pembayaran: { type: "string", format: "binary" },
                },
              },
            },
          },
        },
        responses: { 201: { description: "Topup dikirim" } },
      },
    },
    "/topup/simpanan-wajib": {
      post: {
        tags: ["Topup"],
        summary: "Bayar simpanan wajib Rp 120.000 (DB lokal)",
        requestBody: { content: { "multipart/form-data": { schema: { type: "object", properties: { bukti_pembayaran: { type: "string", format: "binary" } } } } } },
        responses: { 201: { description: "OK" } },
      },
    },
    "/topup/withdraw": {
      post: {
        tags: ["Topup"],
        summary: "Tarik saldo via Wallet Service",
        requestBody: {
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["nominal","nama_bank","no_rekening","nama_pemilik_rekening"],
                properties: {
                  nominal: { type: "integer" },
                  nama_bank: { type: "string" },
                  no_rekening: { type: "string" },
                  nama_pemilik_rekening: { type: "string" },
                },
              },
            },
          },
        },
        responses: { 201: { description: "OK" } },
      },
    },
    "/topup/acc/{id}": {
      patch: {
        tags: ["Topup"],
        summary: "[ADMIN] Konfirmasi topup saldo",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        responses: { 200: { description: "OK" } },
      },
    },
    "/topup/acc-simpanan": {
      patch: {
        tags: ["Topup"],
        summary: "[ADMIN] Konfirmasi simpanan wajib/pokok",
        requestBody: {
          content: { "application/json": { schema: { type: "object", required: ["id"], properties: { id: { type: "string", format: "uuid" } } } } },
        },
        responses: { 200: { description: "OK" } },
      },
    },

    // ── PROJECT ───────────────────────────────────────────────────────────────
    "/project": {
      get: {
        tags: ["Project"],
        summary: "Daftar semua project",
        parameters: [
          { name: "search", in: "query", schema: { type: "string" } },
          { name: "status", in: "query", schema: { type: "string" } },
          { name: "page", in: "query", schema: { type: "integer" } },
        ],
        responses: { 200: { description: "OK" } },
      },
      post: {
        tags: ["Project"],
        summary: "[PLATINUM] Buat project baru",
        requestBody: {
          content: {
            "multipart/form-data": {
              schema: {
                type: "object",
                required: ["id_kategori","judul","deskripsi","nominal","asset_jaminan","nilai_jaminan","lokasi_usaha","detail_lokasi","pendapatan_perbulan","pengeluaran_perbulan","bagian_pelaksana","bagian_pemilik","bagian_koperasi","bagian_pendana"],
                properties: {
                  id_kategori: { type: "string", format: "uuid" },
                  judul: { type: "string" },
                  deskripsi: { type: "string" },
                  nominal: { type: "integer" },
                  asset_jaminan: { type: "string" },
                  nilai_jaminan: { type: "integer" },
                  lokasi_usaha: { type: "string" },
                  detail_lokasi: { type: "string" },
                  pendapatan_perbulan: { type: "integer" },
                  pengeluaran_perbulan: { type: "integer" },
                  bagian_pelaksana: { type: "integer", description: "Persentase 1-100" },
                  bagian_pemilik: { type: "integer" },
                  bagian_koperasi: { type: "integer" },
                  bagian_pendana: { type: "integer", description: "Total 4 bagian harus = 100" },
                  brosur_produk: { type: "string", format: "binary" },
                  dokumen_proyeksi: { type: "string", format: "binary" },
                  dokumen_pendukung: { type: "array", items: { type: "string", format: "binary" } },
                },
              },
            },
          },
        },
        responses: { 201: { description: "Project dibuat, dikirim ke blockchain DividenDistributor" } },
      },
    },
    "/project/me": {
      get: { tags: ["Project"], summary: "Project milik user sendiri", responses: { 200: { description: "OK" } } },
    },
    "/project/{id}": {
      get: { tags: ["Project"], summary: "Detail project + data blockchain", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { 200: { description: "OK" } } },
      delete: { tags: ["Project"], summary: "[ADMIN] Hapus project (soft delete)", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { 200: { description: "OK" } } },
    },
    "/project/{id}/review": {
      patch: {
        tags: ["Project"],
        summary: "[ADMIN] Review project (accept/reject/revise)",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        requestBody: {
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["action"],
                properties: {
                  action: { type: "string", enum: ["accept", "reject", "revise"] },
                  keterangan: { type: "string" },
                },
              },
            },
          },
        },
        responses: { 200: { description: "OK" } },
      },
    },
    "/project/{id}/approve": {
      patch: {
        tags: ["Project"],
        summary: "[ADMIN] Approve project + buat token di blockchain",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        requestBody: {
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["nominal_disetujui","harga_per_unit","jumlah_koin","minimal_pembelian","maksimal_pembelian"],
                properties: {
                  nominal_disetujui: { type: "integer" },
                  harga_per_unit: { type: "integer" },
                  jumlah_koin: { type: "integer" },
                  minimal_pembelian: { type: "integer" },
                  maksimal_pembelian: { type: "integer" },
                  limit_siklus: { type: "integer" },
                },
              },
            },
          },
        },
        responses: { 200: { description: "Disetujui, token dibuat di blockchain" } },
      },
    },
    "/project/{id}/publish": {
      patch: {
        tags: ["Project"],
        summary: "[ADMIN] Publish project — buka pendanaan",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        requestBody: {
          content: {
            "multipart/form-data": {
              schema: {
                type: "object",
                required: ["mulai_penggalangan_dana","selesai_penggalangan_dana"],
                properties: {
                  mulai_penggalangan_dana: { type: "string", example: "2024-01-01" },
                  selesai_penggalangan_dana: { type: "string", example: "2024-03-01" },
                  dokumen_prospektus: { type: "string", format: "binary" },
                },
              },
            },
          },
        },
        responses: { 200: { description: "Pendanaan dibuka di blockchain" } },
      },
    },
    "/project/{id}/share-profit": {
      patch: {
        tags: ["Project"],
        summary: "[ADMIN] Bagi profit ke investor via DividenDistributor",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        responses: { 200: { description: "Profit dibagikan" } },
      },
    },

    // ── TOKEN ─────────────────────────────────────────────────────────────────
    "/token/buy": {
      post: {
        tags: ["Token"],
        summary: "Beli token — debit saldo, update owner di blockchain",
        requestBody: {
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["project_id","jumlah_token"],
                properties: {
                  project_id: { type: "string", format: "uuid" },
                  jumlah_token: { type: "integer", minimum: 1 },
                },
              },
            },
          },
        },
        responses: { 201: { description: "Token dibeli" }, 400: { description: "Saldo tidak cukup / token habis" } },
      },
    },
    "/token/me": {
      get: { tags: ["Token"], summary: "Token holdings milik user", responses: { 200: { description: "OK" } } },
    },
    "/token/funding/{projectId}": {
      get: {
        tags: ["Token"],
        summary: "Progress funding project (cached Redis 60s)",
        parameters: [{ name: "projectId", in: "path", required: true, schema: { type: "string" } }],
        responses: { 200: { description: "% dana terkumpul" } },
      },
    },
    "/token/claim-dividen": {
      post: {
        tags: ["Token"],
        summary: "Klaim dividen dari DividenDistributor contract",
        requestBody: {
          content: {
            "application/json": {
              schema: { type: "object", required: ["project_id"], properties: { project_id: { type: "string", format: "uuid" } } },
            },
          },
        },
        responses: { 200: { description: "Dividen diklaim" } },
      },
    },

    // ── AGREEMENT LETTER ──────────────────────────────────────────────────────
    "/agreement-letter": {
      post: {
        tags: ["Agreement Letter"],
        summary: "TTD kontrak perjanjian (kirim ke blockchain)",
        requestBody: {
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["id_projek","tanda_tangan"],
                properties: {
                  id_projek: { type: "string", format: "uuid" },
                  tanda_tangan: { type: "string", description: "Base64 signature pemilik" },
                },
              },
            },
          },
        },
        responses: { 201: { description: "Kontrak dibuat di blockchain" } },
      },
      get: { tags: ["Agreement Letter"], summary: "[ADMIN] Semua surat perjanjian", responses: { 200: { description: "OK" } } },
    },
    "/agreement-letter/{projectId}": {
      get: {
        tags: ["Agreement Letter"],
        summary: "Surat perjanjian per project",
        parameters: [{ name: "projectId", in: "path", required: true, schema: { type: "string" } }],
        responses: { 200: { description: "OK" } },
      },
    },

    // ── MUTATION ──────────────────────────────────────────────────────────────
    "/mutation": {
      post: {
        tags: ["Mutation"],
        summary: "[ADMIN] Input laporan mutasi + hitung dividen token investor",
        requestBody: {
          content: {
            "multipart/form-data": {
              schema: {
                type: "object",
                required: ["id_projek","judul","pemasukan","pengeluaran","laporan"],
                properties: {
                  id_projek: { type: "string", format: "uuid" },
                  judul: { type: "string" },
                  pemasukan: { type: "integer" },
                  pengeluaran: { type: "integer" },
                  laporan: { type: "string" },
                  laporan_file: { type: "string", format: "binary" },
                },
              },
            },
          },
        },
        responses: { 201: { description: "Mutasi dicatat, chart token investor diupdate di blockchain" } },
      },
      get: { tags: ["Mutation"], summary: "[ADMIN] Semua laporan mutasi", responses: { 200: { description: "OK" } } },
    },

    // ── PROJECT REPORT ────────────────────────────────────────────────────────
    "/project-report": {
      post: {
        tags: ["Project Report"],
        summary: "[ADMIN] Input laporan keuangan + increment siklus project",
        requestBody: {
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["id_projek","judul","jenis_laporan","modal","nominal"],
                properties: {
                  id_projek: { type: "string", format: "uuid" },
                  judul: { type: "string" },
                  jenis_laporan: { type: "string", enum: ["UNTUNG","RUGI"] },
                  modal: { type: "integer" },
                  nominal: { type: "integer" },
                },
              },
            },
          },
        },
        responses: { 201: { description: "Laporan dibuat, siklus di-increment" } },
      },
    },

    // ── TRANSACTION (BLOCKCHAIN) ──────────────────────────────────────────────
    "/transaction": {
      get: { tags: ["Transaction"], summary: "[ADMIN] Semua transaksi dari blockchain", responses: { 200: { description: "OK" } } },
    },
    "/transaction/me": {
      get: { tags: ["Transaction"], summary: "Transaksi blockchain milik user", responses: { 200: { description: "OK" } } },
    },
    "/transaction/{projectId}": {
      get: {
        tags: ["Transaction"],
        summary: "Transaksi blockchain per project",
        parameters: [{ name: "projectId", in: "path", required: true, schema: { type: "string" } }],
        responses: { 200: { description: "OK" } },
      },
    },

    // ── REPORTING / DASHBOARD ─────────────────────────────────────────────────
    "/reporting/dashboard": {
      get: {
        tags: ["Reporting"],
        summary: "[ADMIN] Dashboard stats (cached Redis 2 menit)",
        responses: { 200: { description: "Statistik user, project, dana, simpanan, topup" } },
      },
    },
    "/reporting/project/{projectId}": {
      get: {
        tags: ["Reporting"],
        summary: "[ADMIN] Ringkasan per project",
        parameters: [{ name: "projectId", in: "path", required: true, schema: { type: "string" } }],
        responses: { 200: { description: "OK" } },
      },
    },
    "/reporting/me": {
      get: { tags: ["Reporting"], summary: "Ringkasan wallet + token milik user", responses: { 200: { description: "OK" } } },
    },

    // ── WILAYAH ───────────────────────────────────────────────────────────────
    "/wilayah/provinces": {
      get: { tags: ["Wilayah"], summary: "Daftar provinsi (public, cached 24 jam)", security: [], responses: { 200: { description: "OK" } } },
    },
    "/wilayah/regencies/{province_code}": {
      get: {
        tags: ["Wilayah"],
        summary: "Kabupaten/kota per provinsi",
        security: [],
        parameters: [{ name: "province_code", in: "path", required: true, schema: { type: "string" } }],
        responses: { 200: { description: "OK" } },
      },
    },
    "/wilayah/districts/{regency_code}": {
      get: {
        tags: ["Wilayah"],
        summary: "Kecamatan per kabupaten",
        security: [],
        parameters: [{ name: "regency_code", in: "path", required: true, schema: { type: "string" } }],
        responses: { 200: { description: "OK" } },
      },
    },
    "/wilayah/villages/{district_code}": {
      get: {
        tags: ["Wilayah"],
        summary: "Kelurahan per kecamatan",
        security: [],
        parameters: [{ name: "district_code", in: "path", required: true, schema: { type: "string" } }],
        responses: { 200: { description: "OK" } },
      },
    },

    // ── WHATSAPP / BAILEYS ────────────────────────────────────────────────────
    "/whatsapp/status": {
      get: { tags: ["WhatsApp"], summary: "[ADMIN] Status koneksi WhatsApp", responses: { 200: { description: "OK" } } },
    },
    "/whatsapp/reset": {
      post: { tags: ["WhatsApp"], summary: "[ADMIN] Reset koneksi WA + generate QR baru", responses: { 200: { description: "OK" } } },
    },

    // ── HISTORY ───────────────────────────────────────────────────────────────
    "/history-project/{projectId}": {
      get: {
        tags: ["History"],
        summary: "Riwayat status project",
        parameters: [{ name: "projectId", in: "path", required: true, schema: { type: "string" } }],
        responses: { 200: { description: "OK" } },
      },
    },
    "/history-project-wallet/{projectWalletId}": {
      get: {
        tags: ["History"],
        summary: "Riwayat keluar-masuk dana project wallet",
        parameters: [{ name: "projectWalletId", in: "path", required: true, schema: { type: "string" } }],
        responses: { 200: { description: "OK" } },
      },
    },
    "/history-token/{projectId}": {
      get: {
        tags: ["History"],
        summary: "Riwayat nilai token user di project (blockchain)",
        parameters: [{ name: "projectId", in: "path", required: true, schema: { type: "string" } }],
        responses: { 200: { description: "OK" } },
      },
    },

    // ── CHART ──────────────────────────────────────────────────────────────────
    "/chart-project/me": {
      get: { tags: ["Chart"], summary: "Monthly profit chart (investor)", responses: { 200: { description: "OK" } } },
    },
    "/chart-project/{projectId}": {
      get: {
        tags: ["Chart"],
        parameters: [{ name: "projectId", in: "path", required: true, schema: { type: "string" } }],
        summary: "Chart profit per project",
        responses: { 200: { description: "OK" } },
      },
    },
    "/chart-token/me": {
      get: { tags: ["Chart"], summary: "Monthly chart token value (investor)", responses: { 200: { description: "OK" } } },
    },
    "/chart-token/{projectId}/latest": {
      get: {
        tags: ["Chart"],
        summary: "Nilai token terbaru di project",
        parameters: [{ name: "projectId", in: "path", required: true, schema: { type: "string" } }],
        responses: { 200: { description: "OK" } },
      },
    },

    // ── NOTIFICATION ──────────────────────────────────────────────────────────
    "/notification/me": {
      get: { tags: ["Notification"], summary: "Riwayat aktivitas/audit log user", responses: { 200: { description: "OK" } } },
    },
  },
};

export function setupSwagger(app: any) {
  app.use("/api/docs", swaggerUi.serve, swaggerUi.setup(spec, {
    customSiteTitle: "Koperasi API Docs",
    swaggerOptions: { persistAuthorization: true },
  }));
  console.log("[Swagger] Docs available at http://localhost:3000/api/docs");
}

export default spec;
