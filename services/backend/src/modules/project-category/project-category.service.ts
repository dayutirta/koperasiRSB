import { db } from "../../config/database.js";
import { ProjectCategoryTable } from "../../db/schema.js";
import { eq, ilike } from "drizzle-orm";
import { cached, invalidate, CacheKey } from "../../shared/cache.js";
import { z } from "zod";

export const CreateCategorySchema = z.object({
  kategori: z.string().min(2).max(255),
});

export const UpdateCategorySchema = z.object({
  id: z.string().uuid(),
  kategori: z.string().min(2).max(255),
});

export type CreateCategoryInput = z.infer<typeof CreateCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof UpdateCategorySchema>;

export async function createCategory(input: CreateCategoryInput) {
  // Cek duplikat (case-insensitive)
  const all = await db.select({ kategori: ProjectCategoryTable.kategori }).from(ProjectCategoryTable);
  const isDuplicate = all.some(
    (c) => c.kategori.toLowerCase() === input.kategori.toLowerCase()
  );
  if (isDuplicate) throw Object.assign(new Error("Kategori sudah ada"), { statusCode: 409 });

  const [created] = await db
    .insert(ProjectCategoryTable)
    .values({ kategori: input.kategori })
    .returning();

  // Invalidate cache list
  await invalidate(CacheKey.categoryList);
  return created;
}

export async function getAllCategories(search?: string) {
  // Jika ada search, tidak pakai cache (dynamic query)
  if (search) {
    return db
      .select()
      .from(ProjectCategoryTable)
      .where(ilike(ProjectCategoryTable.kategori, `%${search}%`));
  }

  // Tanpa search → cache 5 menit
  return cached(CacheKey.categoryList, () =>
    db.select().from(ProjectCategoryTable), 300
  );
}

export async function getCategoryById(id: string) {
  const [category] = await db
    .select()
    .from(ProjectCategoryTable)
    .where(eq(ProjectCategoryTable.id, id))
    .limit(1);

  if (!category) throw Object.assign(new Error("Kategori tidak ditemukan"), { statusCode: 404 });
  return category;
}

export async function updateCategory(input: UpdateCategoryInput) {
  await getCategoryById(input.id); // throws 404 jika tidak ada

  const [updated] = await db
    .update(ProjectCategoryTable)
    .set({ kategori: input.kategori, updated_at: new Date() })
    .where(eq(ProjectCategoryTable.id, input.id))
    .returning();

  await invalidate(CacheKey.categoryList);
  return updated;
}

export async function deleteCategory(id: string) {
  await getCategoryById(id); // throws 404 jika tidak ada
  await db.delete(ProjectCategoryTable).where(eq(ProjectCategoryTable.id, id));
  await invalidate(CacheKey.categoryList);
}
