import Link from "next/link";
import { requireTenantAdmin } from "@/lib/auth/require-tenant-admin";
import { getScopedDb } from "@/lib/db/tenant-db";
import { CreateProductForm } from "../../CreateProductForm";
import { AdminPageHeader } from "../../AdminPageHeader";
import { PageGuide } from "../../PageGuide";
import { HELP_SECTIONS } from "../../help/help-content";
import { adminPageClassName, adminButtonSecondaryClassName } from "../../styles";

export const dynamic = "force-dynamic";

// Add Product, on its own page rather than as one cramped card among many
// on the dashboard — a form this central to daily merchant use deserves
// the room.
//
// This page deliberately renders NO shell of its own. It previously
// wrapped itself in its own <TenantTheme> and its own <main>, which under
// the dashboard shell meant a <main> nested inside the layout's <main>
// (two main landmarks on one page) and a second theme provider inside the
// first. Removing both also removes the two branding queries this page ran
// purely to feed that duplicate theme — the layout already resolves them
// once for every route beneath it.
//
// requireTenantAdmin() stays: every admin page authorizes itself before
// any read, because a layout's gate does not stop a child page segment
// from rendering and streaming its own payload.
const addProductGuide = HELP_SECTIONS.find((section) => section.id === 'them-san-pham')!;

export default async function NewProductPage() {
  const { tenantId } = await requireTenantAdmin();
  const categories = await getScopedDb(tenantId).productCategory.findMany({
    where: { tenantId },
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });

  return (
    <div className={adminPageClassName}>
      <AdminPageHeader
        eyebrow="Danh mục · Thêm sản phẩm"
        title="Thêm sản phẩm"
        description="Tạo sản phẩm với một mức giá. Biến thể, ảnh/video, tồn kho và giảm giá được thiết lập sau, ở trang sửa sản phẩm."
        helpSectionId="them-san-pham"
        actions={
          <Link href="/tenant-admin/catalog" className={adminButtonSecondaryClassName}>
            ← Về danh mục
          </Link>
        }
      />

      <PageGuide pageId="them-san-pham" use={addProductGuide.use} notUse={addProductGuide.notUse} />

      <CreateProductForm categories={categories} />
    </div>
  );
}
