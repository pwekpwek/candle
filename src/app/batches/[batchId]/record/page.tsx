"use client";

import { Suspense, use } from "react";
import { useRouter } from "next/navigation";
import { BatchRecordView } from "@/components/batches/record";
import { PageHeader } from "@/components/common/page-header";
import { MESSAGES } from "@/lib/messages";

const R = MESSAGES.batchRecord;

// Same pattern as /batches/[batchId]: params are read with use() inside Suspense.
function RecordBody({ params }: { params: Promise<{ batchId: string }> }) {
  const { batchId } = use(params);
  const { bfcacheId } = useRouter();
  return <BatchRecordView key={`${bfcacheId}:${batchId}`} batchId={batchId} />;
}

export default function BatchRecordPage({ params }: { params: Promise<{ batchId: string }> }) {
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
      <RecordBody params={params} />
    </Suspense>
  );
}
