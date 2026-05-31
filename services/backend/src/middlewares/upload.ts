import multer from "multer";
import path from "path";
import { Request } from "express";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// HIGH-003: validasi MIME type
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
const ALLOWED_DOC_TYPES = ["application/pdf", ...ALLOWED_IMAGE_TYPES];

function imageFilter(_req: Request, file: Express.Multer.File, cb: multer.FileFilterCallback) {
  if (!ALLOWED_IMAGE_TYPES.includes(file.mimetype)) {
    return cb(new Error(`File type not allowed: ${file.mimetype}. Only JPEG, PNG, WEBP allowed.`));
  }
  cb(null, true);
}

function docFilter(_req: Request, file: Express.Multer.File, cb: multer.FileFilterCallback) {
  if (!ALLOWED_DOC_TYPES.includes(file.mimetype)) {
    return cb(new Error(`File type not allowed: ${file.mimetype}.`));
  }
  cb(null, true);
}

function makeStorage(subdir: string) {
  return multer.diskStorage({
    destination: (_req, _file, cb) => {
      cb(null, path.join(__dirname, "../../assets/uploads", subdir));
    },
    // LOW-013: uuid-based filename untuk menghindari collision
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      cb(null, `${crypto.randomUUID()}${ext}`);
    },
  });
}

// MED-016: batasi file size (5MB images, 10MB docs)
export const uploadKYC = multer({
  storage: makeStorage("kyc"),
  fileFilter: imageFilter,
  limits: { fileSize: 5 * 1024 * 1024 },
}).fields([
  { name: "foto_diri", maxCount: 1 },
  { name: "foto_ktp", maxCount: 1 },
  { name: "foto_profile", maxCount: 1 },
]);

export const uploadSignature = multer({
  storage: makeStorage("tanda_tangan_admin"),
  fileFilter: imageFilter,
  limits: { fileSize: 2 * 1024 * 1024 },
}).single("signature");

export const uploadBrosur = multer({
  storage: makeStorage("brosur_produk"),
  fileFilter: imageFilter,
  limits: { fileSize: 5 * 1024 * 1024 },
}).single("brosur_produk");

export const uploadBuktiPembayaran = multer({
  storage: makeStorage("bukti_pembayaran"),
  fileFilter: docFilter,
  limits: { fileSize: 10 * 1024 * 1024 },
}).single("bukti_pembayaran");

export const uploadProyeksi = multer({
  storage: makeStorage("dokumen_proyeksi"),
  fileFilter: docFilter,
  limits: { fileSize: 10 * 1024 * 1024 },
}).single("dokumen_proyeksi");

export const uploadProspektus = multer({
  storage: makeStorage("dokumen_prospektus"),
  fileFilter: docFilter,
  limits: { fileSize: 10 * 1024 * 1024 },
}).single("dokumen_prospektus");

export const uploadLaporan = multer({
  storage: makeStorage("laporan_keuangan"),
  fileFilter: docFilter,
  limits: { fileSize: 10 * 1024 * 1024 },
}).single("laporan");
