import { Router } from "express";
import * as categoryController from "./project-category.controller.js";
import { validate } from "../../middlewares/validate.js";
import { validateToken, adminOnly } from "../../middlewares/auth.js";
import { CreateCategorySchema, UpdateCategorySchema } from "./project-category.service.js";

const router = Router();

router.use(validateToken);

// POST   /api/v1/project-category
router.post("/", adminOnly, validate(CreateCategorySchema), categoryController.createCategory);

// GET    /api/v1/project-category?search=xxx
router.get("/", categoryController.getAllCategories);

// GET    /api/v1/project-category/:id
router.get("/:id", categoryController.getCategoryById);

// PUT    /api/v1/project-category
router.put("/", adminOnly, validate(UpdateCategorySchema), categoryController.updateCategory);

// DELETE /api/v1/project-category
router.delete("/", adminOnly, categoryController.deleteCategory);

export default router;
