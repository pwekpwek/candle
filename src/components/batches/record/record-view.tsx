"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { ArrowLeftIcon, PrinterIcon } from "lucide-react";
import { formatToday } from "@/components/burn/compare/text";
import { Notice } from "@/components/common/notice";
import { PageHeader } from "@/components/common/page-header";
import { Button } from "@/components/ui/button";
import { getDataLayer } from "@/lib/db";
import type { BatchRecord } from "@/lib/db";
import { MESSAGES } from "@/lib/messages";
import { batchTitle } from "../text";
import { RecordFacts, RecordSections } from "./record-sections";

const R = MESSAGES.batchRecord;
const B = MESSAGES.batches;
const BC = MESSAGES.burnCompare;

const PRINT_CSS = "@media print { @page { margin: 14mm; } }";

type Loaded = { status: "ok"; record: BatchRecord } | { status: "missing" } | { status: "error" };

function useRecord(batchId: string) {
  const [reload, setReload] = useState(0);
  const loaded = useLiveQuery<Loaded>(async () => {
    try {
      const record = await getDataLayer().batchRecord.read(batchId);
      return record ? { status: "ok", record } : { status: "missing" };
    } catch {
      return { status: "error" };
    }
  }, [batchId, reload]);
  return { loaded, retry: () => setReload((n) => n + 1) };
}

/** Loading, error and not-found states shared by the page and the report. Null once the record is loaded. */
function Fallback({ loaded, retry, title }: { loaded: Loaded | undefined; retry: () => void; title: string }): ReactNode {
  if (loaded === undefined) {
    return (
      <>
        <PageHeader title={title} />
        <p role="status" className="text-sm text-text-secondary">
          {R.loading}
        </p>
      </>
    );
  }
  if (loaded.status === "error") {
    return (
      <>
        <PageHeader title={title} />
        <Notice
          variant="error"
          action={
            <Button variant="outline" onClick={retry}>
              {R.tryAgain}
            </Button>
          }
        >
          {R.loadFailed}
        </Notice>
      </>
    );
  }
  if (loaded.status === "missing") {
    return (
      <>
        <PageHeader title={B.notFoundTitle} />
        <p className="max-w-[44ch] text-sm text-text-secondary">{B.notFoundBody}</p>
        <div className="mt-4">
          <Button asChild>
            <Link href="/batches">{B.backToBatches}</Link>
          </Button>
        </div>
      </>
    );
  }
  return null;
}

/** The batch record page (`/batches/[batchId]/record`). */
export function BatchRecordView({ batchId }: { batchId: string }) {
  const { loaded, retry } = useRecord(batchId);
  if (loaded === undefined || loaded.status !== "ok") {
    return <Fallback loaded={loaded} retry={retry} title={R.loadingTitle} />;
  }
  const { record } = loaded;
  return (
    <>
      <PageHeader
        title={R.pageTitle(batchTitle(record.batch))}
        description={R.opensRecordNote}
        action={
          <>
            <Button asChild variant="outline" className="min-h-11">
              <Link href={`/batches/${record.batch.id}`}>
                <ArrowLeftIcon aria-hidden="true" />
                {R.backToBatch}
              </Link>
            </Button>
            <Button asChild className="min-h-11">
              <Link href={`/batches/${record.batch.id}/record/report`}>
                <PrinterIcon aria-hidden="true" />
                {R.printableReport}
              </Link>
            </Button>
          </>
        }
      />
      <div className="grid min-w-0 gap-6">
        <RecordFacts record={record} />
        <RecordSections record={record} />
      </div>
    </>
  );
}

/** The printable report (`/batches/[batchId]/record/report`). */
export function BatchRecordReport({ batchId }: { batchId: string }) {
  const { loaded, retry } = useRecord(batchId);
  if (loaded === undefined || loaded.status !== "ok") {
    return <Fallback loaded={loaded} retry={retry} title={R.reportTitle} />;
  }
  const { record } = loaded;
  return (
    <article
      data-testid="record-report"
      className="grid min-w-0 gap-5 print:gap-4 print:text-black print:[&_*]:text-black!"
    >
      <style>{PRINT_CSS}</style>
      <header className="grid gap-1">
        <h1 className="text-xl font-semibold tracking-tight wrap-anywhere print:text-[16pt]">{R.reportTitle}</h1>
        <p className="text-lg font-semibold wrap-anywhere print:text-[12pt]">{batchTitle(record.batch)}</p>
        <p className="text-sm text-text-secondary print:text-[9pt]">{R.reportPrepared(formatToday())}</p>
        <p data-testid="record-report-statement" className="text-sm print:text-[9pt]">
          {R.reportStatement}
        </p>
      </header>
      <div className="flex flex-wrap items-center gap-2 print:hidden" data-testid="report-actions">
        <Button type="button" className="min-h-11" onClick={() => window.print()}>
          <PrinterIcon aria-hidden="true" />
          {BC.reportPrint}
        </Button>
        <Button asChild variant="outline" className="min-h-11">
          <Link href={`/batches/${record.batch.id}/record`}>
            <ArrowLeftIcon aria-hidden="true" />
            {R.backToRecord}
          </Link>
        </Button>
      </div>
      <RecordFacts record={record} />
      <RecordSections record={record} />
    </article>
  );
}
