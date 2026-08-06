import { KYCReviewList } from "@/features/kyc-review/KYCReviewList";
import { FileCheck2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/Card";

export default function KYCReviewPage() {
  return (
    <div className="p-8 max-w-6xl mx-auto space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <FileCheck2 className="w-6 h-6 text-blue-600" />
          KYC Review
        </h1>
        <p className="text-sm text-slate-500 mt-1">Review and approve tier upgrade requests for customers.</p>
      </div>

      <Card>
        <CardContent className="p-6">
          <KYCReviewList />
        </CardContent>
      </Card>
    </div>
  );
}
