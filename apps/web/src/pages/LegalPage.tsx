// Shared renderer for /privacy + /terms (N-06). Renders anchored sections so
// the mobile Settings deep links (D-14) and in-page #anchors both work.
//
// NOTE: the actual legal copy is owned by Q-08 (privacy) + Q-09 (terms) and is
// not yet written. These pages render the structure with placeholder sections;
// fill `sections` once the approved copy lands — no code change needed.

export interface LegalSection {
  id: string;
  heading: string;
  body: string;
}

export interface LegalPageProps {
  title: string;
  lastUpdated: string;
  sections: readonly LegalSection[];
  pending?: boolean;
}

export function LegalPage({ title, lastUpdated, sections, pending }: LegalPageProps) {
  return (
    <article className="mx-auto max-w-3xl px-5 py-16">
      <h1 className="font-serif text-4xl text-ink">{title}</h1>
      <p className="mt-2 text-sm text-ink3">Last updated: {lastUpdated}</p>

      {pending ? (
        <p className="mt-6 rounded-xl border border-border bg-bgAlt p-4 text-sm text-ink2">
          The final {title.toLowerCase()} is being prepared and will appear here before launch.
        </p>
      ) : null}

      <div className="mt-8 flex flex-col gap-8">
        {sections.map((s) => (
          <section key={s.id} id={s.id} className="scroll-mt-24">
            <h2 className="text-xl font-semibold text-ink">{s.heading}</h2>
            <p className="mt-2 whitespace-pre-line text-ink2">{s.body}</p>
          </section>
        ))}
      </div>
    </article>
  );
}
