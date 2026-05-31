import { Router } from "express";
import * as wilayahController from "./wilayah.controller.js";

const router = Router();

// Public endpoints — tidak perlu auth, dipakai saat register/isi form
router.get("/provinces", wilayahController.getProvinces);
router.get("/regencies/:province_code", wilayahController.getRegencies);
router.get("/districts/:regency_code", wilayahController.getDistricts);
router.get("/villages/:district_code", wilayahController.getVillages);

export default router;
