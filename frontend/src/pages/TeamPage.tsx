import { Link } from "react-router-dom";
import {
  ArrowSquareOut,
  ChartLineUp,
  GraduationCap,
  HardDrives,
  Layout,
  Package,
  Scales,
} from "@phosphor-icons/react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useLanguage } from "@/i18n/LanguageContext";

interface GroupMember {
  index: string;
  initials: string;
  name: string;
  nim: string;
}

const GROUP_MEMBERS: readonly GroupMember[] = [
  { index: "01", initials: "GI", name: "Gatot Irianto", nim: "260103128" },
  { index: "02", initials: "DB", name: "Danang Ipul Basrin", nim: "260103125" },
  { index: "03", initials: "AS", name: "Agung Sugiono", nim: "260103120" },
] as const;

const PILLAR_ICONS = [ChartLineUp, HardDrives, Layout] as const;

export function TeamPage() {
  const { t } = useLanguage();
  const { dossierRows } = t.team;

  const dossierEntries = [
    { label: dossierRows.courseLabel, value: dossierRows.courseValue },
    { label: dossierRows.lecturerLabel, value: dossierRows.lecturerValue },
    { label: dossierRows.groupLabel, value: dossierRows.groupValue },
    { label: dossierRows.techniqueLabel, value: dossierRows.techniqueValue },
    { label: dossierRows.programLabel, value: dossierRows.programValue },
    { label: dossierRows.scheduleLabel, value: dossierRows.scheduleValue },
  ];

  return (
    <div className="space-y-10">
      <section aria-labelledby="team-page-heading" className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-5 min-w-0">
          <div className="space-y-3">
            <h1
              id="team-page-heading"
              className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--foreground)]"
            >
              {t.team.title}
            </h1>
            <p className="max-w-2xl text-sm sm:text-[15px] leading-relaxed text-[var(--muted-foreground)]">
              {t.team.subtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button asChild size="md">
              <Link to="/" className="inline-flex items-center justify-center gap-2 no-underline">
                <Package size={16} weight="bold" aria-hidden="true" />
                <span>{t.team.ctaPredict}</span>
              </Link>
            </Button>
            <Button asChild variant="outline" size="md">
              <Link
                to="/evaluation"
                className="inline-flex items-center justify-center gap-2 no-underline"
              >
                <Scales size={16} weight="bold" aria-hidden="true" />
                <span>{t.team.ctaEvaluation}</span>
              </Link>
            </Button>
          </div>
        </div>

        <Card variant="framed" data-testid="academic-dossier" className="lg:col-span-5 min-w-0">
          <CardHeader className="pb-3 border-b border-[var(--border)]">
            <CardTitle className="text-sm uppercase tracking-wide text-[var(--muted-foreground)]">
              {t.team.dossierHeading}
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-4">
            <dl className="divide-y divide-[var(--border)] text-xs">
              {dossierEntries.map((row) => (
                <div
                  key={row.label}
                  className="py-2.5 first:pt-0 last:pb-0 grid grid-cols-1 sm:grid-cols-12 gap-1 sm:gap-3"
                >
                  <dt className="sm:col-span-5 font-semibold text-[var(--muted-foreground)]">
                    {row.label}
                  </dt>
                  <dd className="sm:col-span-7 font-semibold text-[var(--foreground)] break-words">
                    {row.value}
                  </dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>
      </section>

      <section aria-labelledby="members-heading" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="space-y-1">
            <h2
              id="members-heading"
              className="text-lg sm:text-xl font-bold tracking-tight text-[var(--foreground)]"
            >
              {t.team.membersHeading}
            </h2>
            <p className="max-w-3xl text-sm text-[var(--muted-foreground)]">
              {t.team.membersSubtitle}
            </p>
          </div>
          <Badge tone="brand" className="font-mono-data">
            {GROUP_MEMBERS.length} / {GROUP_MEMBERS.length}
          </Badge>
        </div>

        <div
          data-testid="members-roster"
          className="grid grid-cols-1 md:grid-cols-3 gap-4"
        >
          {GROUP_MEMBERS.map((member) => (
            <Card
              key={member.nim}
              className="flex flex-col justify-between transition-colors hover:border-[var(--border-strong)]"
            >
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  {/* Monogram avatar replaces unconfirmed photos per initial-based avatar convention. */}
                  <span
                    aria-hidden="true"
                    className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[4px] border border-[var(--border)] bg-[var(--muted)] font-[var(--font-display)] text-sm font-bold tracking-tight text-[var(--primary)]"
                  >
                    {member.initials}
                  </span>
                  <span className="font-mono-data text-xs font-bold text-[var(--muted-foreground)]">
                    #{member.index}
                  </span>
                </div>

                <div className="space-y-2.5">
                  <h3 className="text-lg font-bold tracking-tight text-[var(--foreground)]">
                    {member.name}
                  </h3>
                  <div className="flex items-center justify-between gap-2 rounded-[4px] border border-[var(--border)] bg-[var(--muted)] px-3 py-2 text-xs">
                    <span className="font-semibold text-[var(--muted-foreground)]">
                      {t.team.memberNimLabel}
                    </span>
                    <span className="font-mono-data font-bold text-[var(--foreground)]">
                      {member.nim}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-[var(--border)] text-xs text-[var(--muted-foreground)]">
                  <GraduationCap size={15} weight="bold" className="shrink-0 text-[var(--primary)]" aria-hidden="true" />
                  <span>{t.team.memberAffiliation}</span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <section aria-labelledby="pillars-heading" className="space-y-4">
        <div className="space-y-1">
          <h2
            id="pillars-heading"
            className="text-lg sm:text-xl font-bold tracking-tight text-[var(--foreground)]"
          >
            {t.team.pillarsHeading}
          </h2>
          <p className="max-w-3xl text-sm text-[var(--muted-foreground)]">
            {t.team.pillarsSubtitle}
          </p>
        </div>

        <div className="rounded-[4px] border border-[var(--border)] bg-[var(--card)] divide-y divide-[var(--border)]">
          {t.team.pillars.map((pillar, index) => {
            const Icon = PILLAR_ICONS[index] ?? Layout;
            return (
              <div
                key={pillar.code}
                className="grid grid-cols-1 lg:grid-cols-12 gap-4 p-4 sm:p-5 items-start"
              >
                <div className="lg:col-span-3 flex items-center gap-3 min-w-0">
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[4px] border border-[var(--border)] bg-[var(--muted)] text-[var(--primary)]">
                    <Icon size={18} weight="bold" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="font-mono-data text-xs font-bold text-[var(--muted-foreground)]">
                      {pillar.code}
                    </p>
                    <p className="font-mono text-xs font-bold text-[var(--foreground)] truncate">
                      {pillar.scope}
                    </p>
                  </div>
                </div>

                <div className="lg:col-span-6 space-y-1.5 min-w-0">
                  <h3 className="text-sm sm:text-base font-bold text-[var(--foreground)]">
                    {pillar.title}
                  </h3>
                  <p className="text-xs sm:text-sm leading-relaxed text-[var(--muted-foreground)]">
                    {pillar.summary}
                  </p>
                </div>

                <div className="lg:col-span-3 flex lg:justify-end">
                  {pillar.external ? (
                    <Button asChild variant="outline" size="sm">
                      <a
                        href={pillar.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-1.5 no-underline"
                      >
                        <span>{pillar.actionLabel}</span>
                        <ArrowSquareOut size={14} weight="bold" aria-hidden="true" />
                      </a>
                    </Button>
                  ) : (
                    <Button asChild variant="outline" size="sm">
                      <Link
                        to={pillar.href}
                        className="inline-flex items-center justify-center gap-1.5 no-underline"
                      >
                        <span>{pillar.actionLabel}</span>
                      </Link>
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="crisp-heading" className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-4 min-w-0">
          <div className="space-y-1">
            <h2
              id="crisp-heading"
              className="text-lg sm:text-xl font-bold tracking-tight text-[var(--foreground)]"
            >
              {t.team.crispHeading}
            </h2>
            <p className="text-sm text-[var(--muted-foreground)]">{t.team.crispSubtitle}</p>
          </div>

          <ol className="rounded-[4px] border border-[var(--border)] bg-[var(--card)] divide-y divide-[var(--border)]">
            {t.team.crispStages.map((item) => (
              <li
                key={item.step}
                className="grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-4 p-4 text-xs"
              >
                <div className="sm:col-span-4 flex items-baseline gap-2">
                  <span className="font-mono-data font-bold text-[var(--primary)]">
                    {item.step}
                  </span>
                  <span className="font-bold text-[var(--foreground)]">{item.stage}</span>
                </div>
                <p className="sm:col-span-8 leading-relaxed text-[var(--muted-foreground)]">
                  {item.output}
                </p>
              </li>
            ))}
          </ol>
        </div>

        <Card className="lg:col-span-5 min-w-0">
          <CardHeader className="pb-3 border-b border-[var(--border)]">
            <CardTitle className="text-base">{t.team.factsHeading}</CardTitle>
          </CardHeader>
          <CardContent className="pt-4 space-y-4">
            <dl className="space-y-3 text-xs">
              {t.team.facts.map((fact) => (
                <div
                  key={fact.label}
                  className="rounded-[4px] border border-[var(--border)] bg-[var(--muted)] p-3 space-y-0.5"
                >
                  <dt className="font-semibold text-[var(--muted-foreground)]">{fact.label}</dt>
                  <dd className="font-mono-data font-bold text-[var(--foreground)]">
                    {fact.value}
                  </dd>
                </div>
              ))}
            </dl>

            <p className="text-xs leading-relaxed text-[var(--muted-foreground)]">
              {t.team.datasetCredit}
            </p>

            <div className="pt-1">
              <Button asChild variant="outline" size="sm">
                <a
                  href="https://api.suva.web.id/docs"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 no-underline"
                >
                  <span>{t.team.swaggerLinkLabel}</span>
                  <ArrowSquareOut size={14} weight="bold" aria-hidden="true" />
                </a>
              </Button>
            </div>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
