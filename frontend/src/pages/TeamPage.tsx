import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  CaretRight,
  ChartLineUp,
  GraduationCap,
  HardDrives,
  Layout,
  Package,
  Scales,
} from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useLanguage } from "@/i18n/LanguageContext";
import { cn } from "@/lib/cn";

interface EditorialLinkProps {
  href: string;
  label: string;
  external?: boolean;
  fullWidth?: boolean;
}

function EditorialLink({ href, label, external, fullWidth }: EditorialLinkProps) {
  const classes = cn(
    "group inline-flex min-h-[44px] items-center gap-1.5 rounded-[4px] text-xs sm:text-[13px] font-bold leading-none text-[var(--primary)] no-underline transition-colors hover:text-[var(--foreground)]",
    fullWidth ? "w-full justify-between" : "justify-start whitespace-nowrap",
  );

  const labelEl = (
    <span className="underline decoration-transparent decoration-[1.5px] underline-offset-4 transition-colors group-hover:decoration-current">
      {label}
    </span>
  );

  const iconEl = external ? (
    <ArrowUpRight
      size={15}
      weight="bold"
      className="shrink-0 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
      aria-hidden="true"
    />
  ) : (
    <CaretRight
      size={14}
      weight="bold"
      className="shrink-0 transition-transform group-hover:translate-x-0.5"
      aria-hidden="true"
    />
  );

  if (external) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={classes}>
        {labelEl}
        {iconEl}
      </a>
    );
  }

  return (
    <Link to={href} className={classes}>
      {labelEl}
      {iconEl}
    </Link>
  );
}

interface GroupMember {
  initials: string;
  name: string;
  nim: string;
}

const GROUP_MEMBERS: readonly GroupMember[] = [
  { initials: "GI", name: "Gatot Irianto", nim: "260103128" },
  { initials: "DB", name: "Danang Ipul Basrin", nim: "260103125" },
  { initials: "AS", name: "Agung Sugiono", nim: "260103120" },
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

        <div
          data-testid="members-roster"
          className="grid grid-cols-1 lg:grid-cols-3 gap-4"
        >
          {GROUP_MEMBERS.map((member) => (
            <Card
              key={member.nim}
              className="flex flex-col transition-colors hover:border-[var(--border-strong)]"
            >
              <CardContent className="flex flex-1 flex-col justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  {/* Solid ink monogram replaces unconfirmed profile photos without nested border clutter. */}
                  <span
                    aria-hidden="true"
                    className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-[4px] bg-[var(--foreground)] font-[var(--font-display)] text-sm font-bold tracking-wider text-[var(--card)]"
                  >
                    {member.initials}
                  </span>
                  <div className="min-w-0 space-y-0.5">
                    <h3 className="text-base sm:text-[17px] font-bold leading-snug tracking-tight text-[var(--foreground)]">
                      {member.name}
                    </h3>
                    <p className="flex items-baseline gap-1.5 text-xs">
                      <span className="font-medium text-[var(--muted-foreground)]">
                        {t.team.memberNimLabel}
                      </span>
                      <span className="font-mono-data font-semibold tracking-wide text-[var(--primary)]">
                        {member.nim}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-3 border-t border-[var(--border)] text-xs text-[var(--muted-foreground)]">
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
                key={pillar.scope}
                className="grid grid-cols-1 lg:grid-cols-12 gap-4 p-4 sm:p-5 items-start"
              >
                <div className="lg:col-span-3 flex items-center gap-2.5 min-w-0">
                  <Icon
                    size={19}
                    weight="bold"
                    className="shrink-0 text-[var(--primary)]"
                    aria-hidden="true"
                  />
                  <p className="text-sm font-bold leading-snug text-[var(--foreground)]">
                    {pillar.scope}
                  </p>
                </div>

                <div className="lg:col-span-6 space-y-1.5 min-w-0">
                  <h3 className="text-sm sm:text-base font-bold text-[var(--foreground)]">
                    {pillar.title}
                  </h3>
                  <p className="text-xs sm:text-sm leading-relaxed text-[var(--muted-foreground)]">
                    {pillar.summary}
                  </p>
                </div>

                <div className="lg:col-span-3 flex items-center lg:justify-end">
                  <EditorialLink
                    href={pillar.href}
                    label={pillar.actionLabel}
                    external={pillar.external}
                  />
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
                key={item.stage}
                className="grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-4 p-4 text-xs"
              >
                <div className="sm:col-span-4 font-bold text-[var(--foreground)]">
                  {item.stage}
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

            <div className="pt-2 border-t border-[var(--border)]">
              <EditorialLink
                href="https://api.suva.web.id/docs"
                label={t.team.swaggerLinkLabel}
                external
                fullWidth
              />
            </div>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
