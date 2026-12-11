import { requireCmsSession } from "@/lib/cms/auth";
import { cmsFailure } from "@/lib/cms/http";
import { getVercelDashboard } from "@/lib/cms/vercel-dashboard";

export async function GET() {
    try {
        await requireCmsSession();
        return Response.json(await getVercelDashboard());
    } catch (error) {
        return cmsFailure(error);
    }
}
