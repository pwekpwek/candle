"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { ArchivedBadge } from "@/components/batches/archived-badge";
import { batchTitle, formatProducedOn, versionHref } from "@/components/batches/text";
import { PhotoGrid } from "@/components/burn/photos";
import { sessionTitle, sootName } from "@/components/burn/compare/text";
import { investigationTitle } from "@/components/candlefix/investigation/form-model";
import { localDateOf } from "@/components/candlefix/experiments/text";
import { basisText, sheetHref, sheetTitle } from "@/components/cost/text";
import { milestoneName } from "@/components/schedule/names";
import { burnFigures, candleTotals, formatDuration, formatMm, formatRate } from "@/lib/burnmatrix";
import { checklistView } from "@/lib/candlefix";
import { calculateCost, formatPeso } from "@/lib/cost";
import type { BatchRecord, BatchRecordComponent, BatchRecordLot, NowReadsAs } from "@/lib/db";
import { formatGrams, formatWeight } from "@/lib/gramguard";
import { MESSAGES } from "@/lib/messages";
import { cureEndOf, milestoneDueOn } from "@/lib/schedule";
import type { BurnCandle, BurnRecord } from "@/lib/types";
import { cn } from "@/lib/utils";

const R = MESSAGES.batchRecord;
const B = MESSAGES.batches;
const S = MESSAGES.schedule;
const BC = MESSAGES.burnCompare;
const CF = MESSAGES.candleFix;
const X = MESSAGES.candleFixExperiments;
const C = MESSAGES.cost;
const DASH = R.notApplicable;

const TH =
  "border border-border bg-muted px-2 py-1.5 text-left align-top text-sm font-semibold print:border-black print:bg-transparent print:px-1 print:py-0.5 print:text-[8pt]";
const TD =
  "border border-border px-2 py-1.5 align-top text-sm wrap-anywhere whitespace-pre-wrap print:border-black print:px-1 print:py-0.5 print:text-[8pt]";
const LINK = "text-primary underline underline-offset-4 wrap-anywhere";
const SMALL = "text-sm print:text-[9pt]";
const H2 = "text-lg font-semibold break-after-avoid print:text-[13pt]";
const H3 = "text-base font-semibold wrap-anywhere break-after-avoid print:text-[11pt]";
const H4 = "text-sm font-semibold print:text-[9pt]";
const MUTED = "text-text-secondary";

function Section({ id, heading, children }: { id: string; heading: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} data-testid={id} className="grid min-w-0 gap-3">
      <h2 id={id} className={H2}>
        {heading}
      </h2>
      {children}
    </section>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <p className={cn(SMALL, MUTED, "max-w-[60ch]")}>{children}</p>;
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="break-inside-avoid">
      <dt className={H4}>{label}</dt>
      <dd className={cn(SMALL, "wrap-anywhere")}>{children}</dd>
    </div>
  );
}

function Scroll({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div
      role="region"
      aria-label={label}
      tabIndex={0}
      className="max-w-full min-w-0 overflow-x-auto print:overflow-visible"
    >
      {children}
    </div>
  );
}

const grams = (mg: number | undefined | null) => (mg === undefined || mg === null ? DASH : formatGrams(mg, 10));
const mm = (value: number | undefined) => (value === undefined ? DASH : formatMm(value));

// ───────────────────────────── Header facts ─────────────────────────────

export function RecordFacts({ record }: { record: BatchRecord }) {
  const { batch, formula, version } = record;
  return (
    <dl
      aria-label={R.factsLabel}
      data-testid="record-facts"
      className="grid grid-cols-1 gap-x-6 gap-y-1 sm:grid-cols-2 print:grid-cols-2"
    >
      <Fact label={R.factBatch}>{batchTitle(batch)}</Fact>
      <Fact label={R.factProduced}>
        <time dateTime={batch.producedOn}>{formatProducedOn(batch.producedOn)}</time>
      </Fact>
      <Fact label={R.factFormula}>
        <Link href={`/formulas/${formula.id}`} className={LINK}>
          {formula.name}
        </Link>
        {formula.archivedAt !== null ? <ArchivedBadge /> : null}
      </Fact>
      <Fact label={R.factVersion}>
        <Link href={versionHref(formula.id, version.id)} className={LINK}>
          {B.versionText(version.number)}
        </Link>
      </Fact>
      {batch.candlesMade !== undefined ? (
        <Fact label={R.factCandles}>{B.countsLine(batch.candlesMade, batch.sellable ?? null)}</Fact>
      ) : null}
    </dl>
  );
}

// ───────────────────────────── Version and weights ─────────────────────────────

function Hint({ hint, none }: { hint: NowReadsAs<string> | undefined; none: string }) {
  if (!hint) return null;
  return (
    <p data-testid="now-reads-as" className="text-xs text-text-secondary print:text-[7pt]">
      {hint.now === null ? none : R.nowReadsAs(hint.now)}
    </p>
  );
}

const KIND: Record<BatchRecordComponent["kind"], string> = {
  wax: B.partWax,
  fragranceOil: B.partOil,
  wick: B.partWick,
  vessel: B.partVessel,
};

function ComponentRow({ c, precisionMg }: { c: BatchRecordComponent; precisionMg: 1000 | 100 | 10 }) {
  const lot = c.lot;
  const planned = c.plannedMg !== null;
  return (
    <tr className="break-inside-avoid" data-testid="record-component">
      <th scope="row" className={TH}>
        {KIND[c.kind]}
      </th>
      <td className={TD}>
        <span className="font-medium">{c.name}</span>
        <Hint hint={c.nameNow} none={R.nowMissing} />
      </td>
      <td className={TD}>{c.plannedMg === null ? DASH : formatWeight(c.plannedMg, precisionMg)}</td>
      <td className={TD}>
        {!planned ? DASH : c.measuredMg === null ? R.notWeighed : formatWeight(c.measuredMg, 10)}
      </td>
      <td className={TD}>
        {lot ? (
          <>
            <span className="font-medium">{lot.link.lotCode}</span>
            <Hint hint={lot.codeNow} none={R.nowMissing} />
          </>
        ) : (
          <span className={MUTED}>{R.noLot}</span>
        )}
      </td>
      <td className={TD}>
        {lot ? (
          <>
            {lot.link.supplierName ? lot.link.supplierName : <span className={MUTED}>{R.noSupplier}</span>}
            <Hint hint={lot.supplierNow} none={R.nowNoSupplier} />
          </>
        ) : (
          DASH
        )}
      </td>
    </tr>
  );
}

function strayText(stray: BatchRecordLot[]): string {
  return stray.map((l) => l.link.lotCode).join(", ");
}

export function VersionSection({ record }: { record: BatchRecord }) {
  const { version, formula, components, strayLots } = record;
  return (
    <Section id="record-version" heading={R.versionHeading}>
      <p className={cn(SMALL, MUTED)}>{R.versionNote}</p>
      <Scroll label={R.weightsLabel}>
        <table className="w-max min-w-full border-collapse text-left print:w-full print:min-w-0 print:table-fixed">
          <caption className="sr-only">{R.versionCaption(formula.name, version.number)}</caption>
          <thead>
            <tr>
              <th scope="col" className={TH}>
                {R.colKind}
              </th>
              <th scope="col" className={TH}>
                {R.colMaterial}
              </th>
              <th scope="col" className={TH}>
                {R.colPlanned}
              </th>
              <th scope="col" className={TH}>
                {R.colMeasured}
              </th>
              <th scope="col" className={TH}>
                {R.colLot}
              </th>
              <th scope="col" className={TH}>
                {R.colSupplier}
              </th>
            </tr>
          </thead>
          <tbody>
            {components.map((c) => (
              <ComponentRow key={c.slot} c={c} precisionMg={version.inputs.precisionMg} />
            ))}
          </tbody>
        </table>
      </Scroll>
      {strayLots.length > 0 ? (
        <p data-testid="record-stray-lots" className={cn(SMALL, MUTED)}>
          {R.strayLots(strayText(strayLots))}
        </p>
      ) : null}
    </Section>
  );
}

// ───────────────────────────── Cure plan and planned entries ─────────────────────────────

export function CureSection({ record }: { record: BatchRecord }) {
  const { curePlan, batch, plannedEntries } = record;
  const cureEnd = curePlan ? cureEndOf(curePlan) : undefined;
  return (
    <>
      <Section id="record-cure" heading={R.cureHeading}>
        {curePlan === null ? (
          <Empty>{R.cureNone}</Empty>
        ) : (
          <>
            <p className={SMALL}>
              {cureEnd ? (
                <>
                  {S.cureTime(cureEnd.offsetDays)}
                  <span className={MUTED}>
                    {" · "}
                    {S.plannedCureEnd(formatProducedOn(milestoneDueOn(batch.producedOn, cureEnd.offsetDays)))}
                  </span>
                </>
              ) : (
                <span className={MUTED}>{S.noCureTime}</span>
              )}
            </p>
            <ul aria-label={R.cureDatesLabel} className="grid list-none gap-1 p-0">
              {[...curePlan.milestones]
                .sort((a, b) => a.offsetDays - b.offsetDays)
                .map((m) => (
                  <li key={m.id} data-testid="record-milestone" className={cn(SMALL, "break-inside-avoid wrap-anywhere")}>
                    <span className="font-semibold">{milestoneName(m)}</span>
                    {" · "}
                    {R.milestoneDue(formatProducedOn(milestoneDueOn(batch.producedOn, m.offsetDays)))}
                    {" · "}
                    <span className={MUTED}>
                      {m.doneOn === null ? R.milestoneNotDone : S.stateDone(formatProducedOn(m.doneOn))}
                    </span>
                  </li>
                ))}
            </ul>
          </>
        )}
      </Section>
      <Section id="record-planned" heading={R.plannedHeading}>
        {plannedEntries.length === 0 ? (
          <Empty>{R.plannedNone}</Empty>
        ) : (
          <ul className="grid list-none gap-1 p-0">
            {plannedEntries.map((p) => (
              <li key={p.id} data-testid="record-planned-entry" className={cn(SMALL, "wrap-anywhere")}>
                {R.plannedEntry(formatProducedOn(p.plannedOn), p.label?.trim() || null)}
              </li>
            ))}
          </ul>
        )}
      </Section>
    </>
  );
}

// ───────────────────────────── Burn tests ─────────────────────────────

function meltPoolText(burn: BurnRecord): string {
  if (burn.meltPoolDiameterMm === undefined && burn.meltPoolDepthMm === undefined) return DASH;
  return `${mm(burn.meltPoolDiameterMm)} / ${mm(burn.meltPoolDepthMm)}`;
}

const BURN_COLUMNS = [
  BC.reportColNumber,
  BC.reportColDuration,
  BC.reportColBefore,
  BC.reportColAfter,
  BC.reportColLoss,
  BC.reportColRate,
  BC.reportColMeltPool,
  BC.reportColFlame,
  BC.reportColSoot,
];

function BurnsTable({ candle }: { candle: BurnCandle }) {
  if (candle.burns.length === 0) return <Empty>{BC.reportNoBurns}</Empty>;
  return (
    <Scroll label={R.burnsLabel(candle.label)}>
      <table className="w-max min-w-full border-collapse text-left print:w-full print:min-w-0 print:table-fixed">
        <caption className="sr-only">{R.burnsLabel(candle.label)}</caption>
        <thead>
          <tr>
            {BURN_COLUMNS.map((t) => (
              <th key={t} scope="col" className={TH}>
                {t}
              </th>
            ))}
            <th scope="col" className={`${TH} min-w-40 print:min-w-0`}>
              {BC.reportColNotes}
            </th>
          </tr>
        </thead>
        <tbody>
          {candle.burns.map((burn, i) => {
            const f = burnFigures(burn);
            return (
              <tr key={burn.id} className="break-inside-avoid">
                <th scope="row" className={TH}>
                  {i + 1}
                </th>
                <td className={TD}>{formatDuration(burn.durationMin)}</td>
                <td className={TD}>{grams(burn.weightBeforeMg)}</td>
                <td className={TD}>{grams(burn.weightAfterMg)}</td>
                <td className={TD}>{grams(f.weightLossMg)}</td>
                <td className={TD}>{f.mgPerHour === null ? DASH : formatRate(f.mgPerHour)}</td>
                <td className={TD}>{meltPoolText(burn)}</td>
                <td className={TD}>{mm(burn.flameHeightMm)}</td>
                <td className={TD}>{burn.soot ? sootName(burn.soot) : DASH}</td>
                <td className={TD}>{burn.notes ?? DASH}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Scroll>
  );
}

function Labelled({ label, children }: { label: string; children: ReactNode }) {
  return (
    <p className={cn(SMALL, "wrap-anywhere whitespace-pre-wrap")}>
      <span className="font-semibold">{label}: </span>
      {children}
    </p>
  );
}

function CandleBlock({ candle, n }: { candle: BurnCandle; n: number }) {
  const totals = candleTotals(candle);
  return (
    <div className="grid gap-2 border-t border-border pt-2 print:border-black">
      <h4 className={cn(H4, "wrap-anywhere")}>{R.candleHeading(n, candle.label)}</h4>
      <Labelled label={BC.rowWick}>{candle.wick.name}</Labelled>
      <BurnsTable candle={candle} />
      {candle.burns.length > 0 ? (
        <p className={cn(SMALL, MUTED)}>
          {BC.rowTotalTime}: {formatDuration(totals.totalMinutes)}
          {" · "}
          {BC.rowTotalLoss}: {totals.totalLossMg === null ? DASH : formatGrams(totals.totalLossMg, 10)}
        </p>
      ) : null}
      {candle.coldThrow ? <Labelled label={BC.rowColdThrow}>{candle.coldThrow}</Labelled> : null}
      {candle.hotThrow ? <Labelled label={BC.rowHotThrow}>{candle.hotThrow}</Labelled> : null}
      {candle.notes ? <Labelled label={BC.reportCandleNotes}>{candle.notes}</Labelled> : null}
    </div>
  );
}

export function BurnSection({ record }: { record: BatchRecord }) {
  return (
    <Section id="record-burns" heading={R.burnHeading}>
      {record.burnTests.length === 0 ? (
        <Empty>{R.burnNone}</Empty>
      ) : (
        record.burnTests.map(({ session, photos }) => {
          const title = sessionTitle(session);
          return (
            <article key={session.id} data-testid="record-burn-test" aria-label={title} className="grid min-w-0 gap-2">
              <h3 className={H3}>{title}</h3>
              <p className={SMALL}>
                <span className="font-semibold">{R.burnTestDate}: </span>
                <time dateTime={session.testedOn}>{formatProducedOn(session.testedOn)}</time>
              </p>
              <Link
                href={`/burn-tests/${session.id}`}
                aria-label={R.burnOpenFor(title)}
                className={cn(LINK, "inline-flex min-h-11 items-center self-start text-sm print:hidden")}
              >
                {R.burnOpen}
              </Link>
              {session.candles.map((candle, i) => (
                <CandleBlock key={candle.id} candle={candle} n={i + 1} />
              ))}
              <div className="break-inside-avoid">
                <h4 className={H4}>{BC.makerConclusion}</h4>
                <p className={cn(SMALL, "wrap-anywhere whitespace-pre-wrap")}>
                  {session.conclusion ?? <span className={MUTED}>{BC.noConclusion}</span>}
                </p>
              </div>
              {session.notes ? (
                <div className="break-inside-avoid">
                  <h4 className={H4}>{BC.reportNotes}</h4>
                  <p className={cn(SMALL, "wrap-anywhere whitespace-pre-wrap")}>{session.notes}</p>
                </div>
              ) : null}
              {photos.length > 0 ? (
                <div className="grid gap-1">
                  <h4 className={H4}>{R.photosHeading}</h4>
                  <PhotoGrid photos={photos} />
                </div>
              ) : null}
            </article>
          );
        })
      )}
    </Section>
  );
}

// ───────────────────────────── Investigations ─────────────────────────────

function ExperimentItem({ e }: { e: BatchRecord["investigations"][number]["experiments"][number] }) {
  return (
    <li
      data-testid="record-experiment"
      className="grid gap-0.5 break-inside-avoid rounded-md border border-border p-2"
    >
      <Labelled label={CF.hypothesisLabel}>{e.hypothesis ? e.hypothesis.text : X.hypothesisGone}</Labelled>
      <Labelled label={R.experimentChange}>{e.experiment.change ?? R.experimentNoChange}</Labelled>
      <Labelled label={R.experimentBatch}>
        {e.followUpBatch ? (
          <Link
            href={`/batches/${e.followUpBatch.id}/record`}
            aria-label={R.experimentBatchRecord(batchTitle(e.followUpBatch))}
            className={LINK}
          >
            {batchTitle(e.followUpBatch)}
          </Link>
        ) : (
          R.experimentBatchGone
        )}
      </Labelled>
      <Labelled label={R.experimentBurnTests}>
        {e.burnTests.length === 0
          ? R.experimentNoBurnTests
          : e.burnTests.map((s, i) => (
              <span key={s.id}>
                {i > 0 ? ", " : ""}
                <Link href={`/burn-tests/${s.id}`} className={LINK}>
                  {sessionTitle(s)}
                </Link>
              </span>
            ))}
      </Labelled>
      {e.experiment.notes ? <Labelled label={R.experimentNotes}>{e.experiment.notes}</Labelled> : null}
    </li>
  );
}

function InvestigationBlock({ item }: { item: BatchRecord["investigations"][number] }) {
  const { investigation, photos, experiments } = item;
  const title = investigationTitle(investigation);
  const view = checklistView(investigation.issues, investigation.checks);
  const ticks = [...view.groups.flatMap((g) => g.rows.map((r) => r.tick)), ...view.noLongerListed].filter(
    (t): t is NonNullable<typeof t> => t !== null && (t.checked || Boolean(t.note)),
  );
  return (
    <article data-testid="record-investigation" aria-label={title} className="grid min-w-0 gap-2">
      <h3 className={H3}>
        {title}
        {investigation.archivedAt !== null ? (
          <span className="ml-2 inline-block rounded-sm border border-border px-1.5 py-0.5 text-xs font-semibold text-text-secondary">
            {CF.archivedBadge}
          </span>
        ) : null}
      </h3>
      <p className={SMALL}>{CF.rowObserved(formatProducedOn(investigation.observedOn))}</p>
      <Link
        href={`/investigations/${investigation.id}`}
        aria-label={R.investigationOpenFor(title)}
        className={cn(LINK, "inline-flex min-h-11 items-center self-start text-sm print:hidden")}
      >
        {R.investigationOpen}
      </Link>
      <div className="grid gap-1">
        <h4 className={H4}>{R.observedHeading}</h4>
        <Labelled label={R.issuesLabel}>
          {investigation.issues.map((i) => CF.issueLabels[i]).join(", ")}
          {investigation.otherIssue ? ` (${CF.observedOther(investigation.otherIssue)})` : ""}
        </Labelled>
        <Labelled label={R.notesLabel}>
          {investigation.notes ?? <span className={MUTED}>{R.noNotes}</span>}
        </Labelled>
      </div>
      {photos.length > 0 ? (
        <div className="grid gap-1">
          <h4 className={H4}>{R.photosHeading}</h4>
          <PhotoGrid photos={photos} texts={MESSAGES.candleFixPhotos} />
        </div>
      ) : null}
      <div className="grid gap-1">
        <h4 className={H4}>{R.checksHeading}</h4>
        {ticks.length === 0 ? (
          <Empty>{R.checksNone}</Empty>
        ) : (
          <ul className="grid list-none gap-1 p-0">
            {ticks.map((t) => (
              <li key={t.itemId} className={cn(SMALL, "wrap-anywhere")}>
                {t.label}
                {t.note ? (
                  <span className={cn("block whitespace-pre-wrap", MUTED)}>{R.checkNote(t.note)}</span>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </div>
      <div
        data-testid="record-hypotheses"
        role="group"
        aria-label={R.hypothesesHeading}
        className="grid gap-2 rounded-lg border border-dashed border-border bg-muted p-3 print:bg-transparent print:p-2"
      >
        <h4 className={H4}>{R.hypothesesHeading}</h4>
        {investigation.hypotheses.length === 0 ? (
          <Empty>{R.hypothesesNone}</Empty>
        ) : (
          <ul className="grid list-none gap-2 p-0">
            {investigation.hypotheses.map((h, i) => (
              <li key={h.id} data-testid="record-hypothesis" className="grid gap-0.5 break-inside-avoid">
                <p className={SMALL}>
                  <span className="font-semibold">
                    {CF.hypothesisLabel} {i + 1}
                  </span>
                  {" · "}
                  <span className={MUTED}>{CF.hypothesisAssessment(CF.hypothesisStatus[h.status])}</span>
                </p>
                <p className={cn(SMALL, "wrap-anywhere whitespace-pre-wrap")}>{h.text}</p>
                {h.notes ? (
                  <p className={cn(SMALL, MUTED, "wrap-anywhere whitespace-pre-wrap")}>{h.notes}</p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="grid gap-2">
        <h4 className={H4}>{R.experimentsHeading}</h4>
        {experiments.length === 0 ? (
          <Empty>{R.experimentsNone}</Empty>
        ) : (
          <ul className="grid list-none gap-2 p-0">
            {experiments.map((e) => (
              <ExperimentItem key={e.experiment.id} e={e} />
            ))}
          </ul>
        )}
      </div>
    </article>
  );
}

export function InvestigationsSection({ record }: { record: BatchRecord }) {
  return (
    <Section id="record-investigations" heading={R.investigationsHeading}>
      {record.investigations.length === 0 ? (
        <Empty>{R.investigationsNone}</Empty>
      ) : (
        record.investigations.map((item) => <InvestigationBlock key={item.investigation.id} item={item} />)
      )}
    </Section>
  );
}

export function FollowUpSection({ record }: { record: BatchRecord }) {
  return (
    <Section id="record-follow-up" heading={R.followUpHeading}>
      {record.followUpOf.length === 0 ? (
        <Empty>{R.followUpNone}</Empty>
      ) : (
        <ul className="grid list-none gap-3 p-0">
          {record.followUpOf.map((f) => (
            <li key={f.experiment.id} data-testid="record-follow-up-item" className="grid gap-0.5 break-inside-avoid">
              <p className={cn(SMALL, "wrap-anywhere")}>
                {R.followUpIntro}{" "}
                {f.batch ? (
                  <Link
                    href={`/batches/${f.batch.id}/record`}
                    aria-label={R.followUpBatchRecord(batchTitle(f.batch))}
                    className={LINK}
                  >
                    {batchTitle(f.batch)}
                  </Link>
                ) : (
                  R.followUpBatchGone
                )}
              </p>
              {f.investigation ? (
                <Labelled label={R.followUpInvestigation}>{investigationTitle(f.investigation)}</Labelled>
              ) : null}
              <Labelled label={CF.hypothesisLabel}>{f.hypothesis ? f.hypothesis.text : X.hypothesisGone}</Labelled>
              <Labelled label={R.followUpChange}>{f.experiment.change ?? R.experimentNoChange}</Labelled>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

// ───────────────────────────── Cost sheets ─────────────────────────────

export function CostSection({ record }: { record: BatchRecord }) {
  const { costSheets, batch, formula, version } = record;
  return (
    <Section id="record-costs" heading={R.costHeading}>
      {costSheets.length === 0 ? (
        <Empty>{R.costNone}</Empty>
      ) : (
        <ul className="grid list-none gap-2 p-0">
          {costSheets.map((sheet) => {
            const result = calculateCost(sheet);
            const title = sheetTitle(sheet);
            return (
              <li
                key={sheet.id}
                data-testid="record-cost-sheet"
                className="grid gap-0.5 break-inside-avoid rounded-md border border-border p-2"
              >
                <p className={cn(H4, "wrap-anywhere")}>
                  <Link
                    href={sheetHref(sheet.id)}
                    aria-label={R.costOpenFor(title)}
                    className={cn(LINK, "inline-flex min-h-11 items-center print:min-h-0")}
                  >
                    {title}
                  </Link>
                </p>
                <p className={cn(SMALL, MUTED, "wrap-anywhere")}>
                  {basisText({ sheet, formula, version, batch })}
                  {" · "}
                  {R.costSavedOn(formatProducedOn(localDateOf(sheet.updatedAt)))}
                  {" · "}
                  {C.rowCandles(sheet.candlesMade, sheet.sellable)}
                </p>
                <p className={SMALL}>
                  <span className="font-semibold">{R.costPerSellable}: </span>
                  <span data-testid="record-cost-per-sellable">
                    {result.perSellable ? formatPeso(result.perSellable) : C.perSellableNone}
                  </span>
                </p>
                <p className={SMALL}>
                  <span className="font-semibold">{R.costBatchTotal}: </span>
                  {formatPeso(result.batchTotal)}
                </p>
                {result.complete ? null : (
                  <p data-testid="record-cost-incomplete" className={cn(SMALL, "font-semibold")}>
                    {R.costIncomplete(result.missingPrices)}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Section>
  );
}

/** Every section of the record, in order. Shared by the page and the printable report. */
export function RecordSections({ record }: { record: BatchRecord }) {
  return (
    <div className="grid min-w-0 gap-6 print:gap-4">
      <VersionSection record={record} />
      <CureSection record={record} />
      <BurnSection record={record} />
      <InvestigationsSection record={record} />
      <FollowUpSection record={record} />
      <CostSection record={record} />
    </div>
  );
}
