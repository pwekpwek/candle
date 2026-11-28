"use client";

import { Suspense, use } from "react";
import { useRouter } from "next/navigation";
import { BatchRecordReport } from "@/components/batches/record";
import { PageHeader } from "@/components/common/page-header";
import { MESSAGES } from "@/lib/messages";

const R = MESSAGES.batchRecord;

// Same pattern as /batches/[batchId]: params are read with use() inside Suspense.
function ReportBody({ params }: { params: Promise<{ batchId: string }> }) {
  const { batchId } = use(params);
  const { bfcacheId } = useRouter();
  return <BatchRecordReport key={`${bfcacheId}:${batchId}`} batchId={batchId} />;
}

export default function BatchRecordReportPage({ params }: { params: Promise<{ batchId: string }> }) {
  return (
    <Suspense
      fallback={
        <>
          <PageHeader title={R.loadingTitle} />
          <p role="status" className="text-sm text-text-secondary">
            {R.loading}
          </p>
        </>
      }
    >
      <ReportBody params={params} />
    </Suspense>
  );
}
