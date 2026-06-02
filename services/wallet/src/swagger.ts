import swaggerJsdoc from "swagger-jsdoc";
import swaggerUi from "swagger-ui-express";
import type { Express } from "express";

const options: swaggerJsdoc.Options = {
  definition: {
    openapi: "3.0.0",
    info: {
      title: "Wallet Service API",
      version: "1.0.0",
      description:
        "Wallet Service — BRI SNAP BI wrapper untuk Koperasi RSB.\n\nSemua endpoint (kecuali `/health`) wajib menyertakan header `x-api-key`.",
    },
    servers: [{ url: "http://localhost:3001", description: "Local / Sandbox" }],
    components: {
      securitySchemes: {
        ApiKeyAuth: {
          type: "apiKey",
          in: "header",
          name: "x-api-key",
        },
      },
      schemas: {
        Wallet: {
          type: "object",
          properties: {
            id: { type: "string", format: "uuid" },
            id_user: { type: "string", format: "uuid" },
            nama: { type: "string", example: "Budi Santoso" },
            saldo: { type: "number", example: 500000 },
            status: { type: "string", enum: ["AKTIF", "NONAKTIF", "DIBLOKIR"] },
            account_no: { type: "string", nullable: true, example: "123456789" },
            created_at: { type: "string", format: "date-time" },
            updated_at: { type: "string", format: "date-time", nullable: true },
          },
        },
        Topup: {
          type: "object",
          properties: {
            id: { type: "string", format: "uuid" },
            id_wallet: { type: "string", format: "uuid" },
            id_user: { type: "string", format: "uuid" },
            nama: { type: "string" },
            jenis: {
              type: "string",
              enum: ["TOPUP SALDO", "WITHDRAW", "DEBIT", "REFUND", "UPGRADE USER"],
            },
            nominal: { type: "number", example: 100000 },
            saldo_sebelum: { type: "number" },
            saldo_sesudah: { type: "number" },
            status: {
              type: "string",
              enum: [
                "MENUNGGU KONFIRMASI",
                "DIPROSES",
                "SUKSES",
                "GAGAL",
                "DIBATALKAN",
              ],
            },
            keterangan: { type: "string", nullable: true },
            nama_bank: { type: "string", nullable: true },
            no_rekening: { type: "string", nullable: true },
            nama_pemilik_rekening: { type: "string", nullable: true },
            bank_code: { type: "string", nullable: true },
            bukti_pembayaran: { type: "string", nullable: true },
            bukti_transfer: { type: "string", nullable: true },
            bri_reference_no: { type: "string", nullable: true },
            idempotency_key: { type: "string", nullable: true },
            created_at: { type: "string", format: "date-time" },
            confirmed_at: { type: "string", format: "date-time", nullable: true },
          },
        },
        PaginatedTopup: {
          type: "object",
          properties: {
            data: { type: "array", items: { $ref: "#/components/schemas/Topup" } },
            meta: {
              type: "object",
              properties: {
                page: { type: "integer" },
                limit: { type: "integer" },
                total: { type: "integer" },
                total_pages: { type: "integer" },
              },
            },
          },
        },
        SuccessResponse: {
          type: "object",
          properties: {
            success: { type: "boolean", example: true },
            message: { type: "string" },
            data: { type: "object" },
            timestamp: { type: "string", format: "date-time" },
          },
        },
        ErrorResponse: {
          type: "object",
          properties: {
            success: { type: "boolean", example: false },
            message: { type: "string" },
            timestamp: { type: "string", format: "date-time" },
          },
        },
      },
    },
    security: [{ ApiKeyAuth: [] }],
    paths: {
      "/health": {
        get: {
          tags: ["Health"],
          summary: "Health check",
          description: "Cek status service. Tidak butuh x-api-key.",
          security: [],
          responses: {
            "200": {
              description: "Service berjalan",
              content: {
                "application/json": {
                  example: {
                    status: "ok",
                    service: "wallet-service",
                    timestamp: "2025-01-01T00:00:00.000Z",
                  },
                },
              },
            },
          },
        },
      },

      // ── Wallet ────────────────────────────────────────────────────────────
      "/wallet/create": {
        post: {
          tags: ["Wallet"],
          summary: "Buat wallet baru",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["id_user", "nama"],
                  properties: {
                    id_user: { type: "string", format: "uuid" },
                    nama: { type: "string", example: "Budi Santoso" },
                    account_no: { type: "string", example: "123456789" },
                  },
                },
              },
            },
          },
          responses: {
            "201": {
              description: "Wallet berhasil dibuat",
              content: {
                "application/json": {
                  schema: { $ref: "#/components/schemas/SuccessResponse" },
                },
              },
            },
            "400": { description: "id_user sudah punya wallet / validasi gagal" },
          },
        },
      },
      "/wallet/user/{userId}": {
        get: {
          tags: ["Wallet"],
          summary: "Get wallet by user ID",
          parameters: [
            { name: "userId", in: "path", required: true, schema: { type: "string", format: "uuid" } },
          ],
          responses: {
            "200": {
              description: "Detail wallet",
              content: {
                "application/json": {
                  schema: {
                    allOf: [
                      { $ref: "#/components/schemas/SuccessResponse" },
                      {
                        properties: {
                          data: { $ref: "#/components/schemas/Wallet" },
                        },
                      },
                    ],
                  },
                },
              },
            },
            "404": { description: "Wallet tidak ditemukan" },
          },
        },
      },
      "/wallet/{walletId}": {
        get: {
          tags: ["Wallet"],
          summary: "Get wallet by wallet ID",
          parameters: [
            { name: "walletId", in: "path", required: true, schema: { type: "string", format: "uuid" } },
          ],
          responses: {
            "200": { description: "Detail wallet" },
            "404": { description: "Wallet tidak ditemukan" },
          },
        },
        put: {
          tags: ["Wallet"],
          summary: "Update wallet",
          parameters: [
            { name: "walletId", in: "path", required: true, schema: { type: "string", format: "uuid" } },
          ],
          requestBody: {
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    saldo: { type: "integer", minimum: 0 },
                    status: { type: "string", enum: ["AKTIF", "NONAKTIF", "DIBLOKIR"] },
                    account_no: { type: "string" },
                    nama: { type: "string" },
                  },
                },
              },
            },
          },
          responses: {
            "200": { description: "Wallet berhasil diupdate" },
            "404": { description: "Wallet tidak ditemukan" },
          },
        },
      },

      // ── Topup ─────────────────────────────────────────────────────────────
      "/topup/create": {
        post: {
          tags: ["Topup Saldo"],
          summary: "Buat request topup",
          description:
            "Upload bukti pembayaran via multipart/form-data.\nStatus awal: **MENUNGGU KONFIRMASI**. Admin konfirmasi via `PUT /topup/acc/:id`.",
          requestBody: {
            required: true,
            content: {
              "multipart/form-data": {
                schema: {
                  type: "object",
                  required: ["id_user", "id_wallet", "nama", "nominal"],
                  properties: {
                    id_user: { type: "string", format: "uuid" },
                    id_wallet: { type: "string", format: "uuid" },
                    nama: { type: "string" },
                    nominal: {
                      type: "integer",
                      minimum: 10000,
                      description: "Min Rp 10.000. Untuk UPGRADE USER wajib tepat Rp 1.000.000",
                    },
                    jenis: {
                      type: "string",
                      enum: ["TOPUP SALDO", "UPGRADE USER"],
                      default: "TOPUP SALDO",
                    },
                    keterangan: { type: "string" },
                    idempotency_key: { type: "string", maxLength: 128 },
                    bukti_pembayaran: {
                      type: "string",
                      format: "binary",
                      description: "File JPG/PNG/PDF max 5MB",
                    },
                  },
                },
              },
            },
          },
          responses: {
            "201": { description: "Request topup berhasil dibuat" },
            "400": { description: "Validasi gagal / nominal UPGRADE USER tidak tepat" },
          },
        },
      },
      "/topup/acc/{id}": {
        put: {
          tags: ["Topup Saldo"],
          summary: "[ADMIN] Konfirmasi topup",
          description: "Konfirmasi topup SALDO atau UPGRADE USER. Saldo otomatis bertambah.",
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
          ],
          requestBody: {
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: { keterangan: { type: "string" } },
                },
              },
            },
          },
          responses: {
            "200": { description: "Topup dikonfirmasi, saldo bertambah" },
            "400": { description: "Status bukan MENUNGGU KONFIRMASI" },
          },
        },
      },

      // ── Withdraw ──────────────────────────────────────────────────────────
      "/topup/withdraw": {
        get: {
          tags: ["Withdraw"],
          summary: "[ADMIN] Daftar withdraw pending",
          parameters: [
            { name: "page", in: "query", schema: { type: "integer", default: 1 } },
            { name: "limit", in: "query", schema: { type: "integer", default: 20 } },
          ],
          responses: {
            "200": { description: "Daftar withdraw MENUNGGU KONFIRMASI" },
          },
        },
        post: {
          tags: ["Withdraw"],
          summary: "Request penarikan saldo",
          description:
            "Saldo langsung di-lock saat request dibuat.\n`bank_code` wajib untuk interbank (BCA=014, Mandiri=008, BNI=009). Kosongkan untuk sesama BRI.",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: [
                    "id_user", "id_wallet", "nama", "nominal",
                    "nama_bank", "no_rekening", "nama_pemilik_rekening",
                  ],
                  properties: {
                    id_user: { type: "string", format: "uuid" },
                    id_wallet: { type: "string", format: "uuid" },
                    nama: { type: "string" },
                    nominal: { type: "integer", minimum: 50000, description: "Min Rp 50.000" },
                    nama_bank: { type: "string", example: "BCA" },
                    no_rekening: { type: "string", example: "1234567890" },
                    nama_pemilik_rekening: { type: "string" },
                    bank_code: { type: "string", example: "014", description: "Kode bank BI. Kosongkan untuk sesama BRI." },
                    keterangan: { type: "string" },
                    idempotency_key: { type: "string" },
                  },
                },
              },
            },
          },
          responses: {
            "201": { description: "Request penarikan dibuat, saldo di-lock" },
            "400": { description: "Saldo tidak cukup / wallet tidak aktif" },
          },
        },
      },
      "/topup/withdraw/{id}": {
        put: {
          tags: ["Withdraw"],
          summary: "[ADMIN] Konfirmasi & proses penarikan",
          description:
            "Service otomatis transfer via BRI SNAP (intrabank/interbank).\nDi sandbox: jika BRI error, tetap SUKSES dengan note `[SANDBOX DUMMY]`.",
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
          ],
          requestBody: {
            content: {
              "multipart/form-data": {
                schema: {
                  type: "object",
                  properties: {
                    keterangan: { type: "string" },
                    bukti_transfer: {
                      type: "string",
                      format: "binary",
                      description: "Opsional — bukti transfer manual",
                    },
                  },
                },
              },
            },
          },
          responses: {
            "200": { description: "Penarikan diproses, transfer BRI dieksekusi" },
            "400": { description: "Status bukan MENUNGGU KONFIRMASI" },
          },
        },
      },

      // ── Debit & Refund ────────────────────────────────────────────────────
      "/topup/debit": {
        post: {
          tags: ["Debit & Refund"],
          summary: "Debit saldo (saat beli token)",
          description:
            "Dipanggil backend koperasi saat user beli token.\nGunakan `idempotency_key` dari transaction ID backend.",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["id_user", "id_wallet", "nama", "nominal"],
                  properties: {
                    id_user: { type: "string", format: "uuid" },
                    id_wallet: { type: "string", format: "uuid" },
                    nama: { type: "string" },
                    nominal: { type: "integer", minimum: 1 },
                    keterangan: { type: "string" },
                    idempotency_key: { type: "string" },
                  },
                },
              },
            },
          },
          responses: {
            "200": { description: "Saldo berhasil didebit" },
            "400": { description: "Saldo tidak mencukupi / wallet tidak aktif" },
          },
        },
      },
      "/topup/refund": {
        post: {
          tags: ["Debit & Refund"],
          summary: "Refund saldo (compensating transaction)",
          description:
            "Kembalikan saldo jika transaksi blockchain gagal.\nGunakan `idempotency_key` unik agar tidak double refund.",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["id_user", "id_wallet", "nama", "nominal"],
                  properties: {
                    id_user: { type: "string", format: "uuid" },
                    id_wallet: { type: "string", format: "uuid" },
                    nama: { type: "string" },
                    nominal: { type: "integer", minimum: 1 },
                    keterangan: { type: "string" },
                    idempotency_key: { type: "string" },
                    ref_topup_id: {
                      type: "string",
                      format: "uuid",
                      description: "UUID dari transaksi debit asli (opsional, untuk tracing)",
                    },
                  },
                },
              },
            },
          },
          responses: {
            "200": { description: "Saldo berhasil direfund" },
          },
        },
      },

      // ── List & Detail ─────────────────────────────────────────────────────
      "/topup": {
        get: {
          tags: ["Riwayat"],
          summary: "[ADMIN] Semua transaksi",
          parameters: [
            { name: "page", in: "query", schema: { type: "integer", default: 1 } },
            { name: "limit", in: "query", schema: { type: "integer", default: 20 } },
            { name: "search", in: "query", schema: { type: "string" }, description: "Cari nama / no_rekening / id_user" },
            { name: "status", in: "query", schema: { type: "string", enum: ["MENUNGGU KONFIRMASI", "DIPROSES", "SUKSES", "GAGAL", "DIBATALKAN"] } },
            { name: "jenis", in: "query", schema: { type: "string", enum: ["TOPUP SALDO", "WITHDRAW", "DEBIT", "REFUND", "UPGRADE USER"] } },
            { name: "from", in: "query", schema: { type: "string", format: "date" }, description: "Filter dari tanggal (YYYY-MM-DD)" },
            { name: "to", in: "query", schema: { type: "string", format: "date" } },
          ],
          responses: {
            "200": {
              description: "Daftar transaksi dengan paginasi",
              content: {
                "application/json": {
                  schema: { $ref: "#/components/schemas/PaginatedTopup" },
                },
              },
            },
          },
        },
      },
      "/topup/user/{userId}": {
        get: {
          tags: ["Riwayat"],
          summary: "Transaksi milik user",
          parameters: [
            { name: "userId", in: "path", required: true, schema: { type: "string", format: "uuid" } },
            { name: "page", in: "query", schema: { type: "integer", default: 1 } },
            { name: "limit", in: "query", schema: { type: "integer", default: 20 } },
            { name: "status", in: "query", schema: { type: "string" } },
            { name: "jenis", in: "query", schema: { type: "string" } },
          ],
          responses: { "200": { description: "Riwayat transaksi user" } },
        },
      },
      "/topup/{id}": {
        get: {
          tags: ["Riwayat"],
          summary: "Detail transaksi by ID",
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
          ],
          responses: {
            "200": { description: "Detail transaksi" },
            "404": { description: "Tidak ditemukan" },
          },
        },
      },
    },
  },
  apis: [],
};

export const swaggerSpec = swaggerJsdoc(options);

export function setupSwagger(app: Express) {
  app.use(
    "/docs",
    swaggerUi.serve,
    swaggerUi.setup(swaggerSpec, {
      customSiteTitle: "Wallet Service API Docs",
      customCss: ".swagger-ui .topbar { display: none }",
      swaggerOptions: {
        persistAuthorization: true,
        defaultModelsExpandDepth: -1,
      },
    })
  );

  // Expose raw JSON spec (berguna untuk import ke Postman / Insomnia)
  app.get("/docs.json", (_req, res) => {
    res.setHeader("Content-Type", "application/json");
    res.send(swaggerSpec);
  });

  console.log(`   Swagger: http://localhost:${process.env.PORT ?? 3001}/docs`);
}