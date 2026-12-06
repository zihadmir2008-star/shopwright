import Link from 'next/link';

export const metadata = {
  title: 'Privacy policy',
  description: 'What Aurelia Leatherworks collects, why, and how long it keeps it.',
};

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16">
      <h1 className="font-heading text-3xl">Privacy policy</h1>
      <p className="mt-2 text-sm text-black/70">Last updated 2026.</p>

      <div className="mt-8 space-y-6 text-black/80">
        <section>
          <h2 className="font-heading text-xl">What we collect</h2>
          <p className="mt-2">
            When you place an order we collect the name, email address, delivery address and phone
            number on the checkout form, plus what you bought. Card details are collected by the
            payment provider on its own page and never reach this store.
          </p>
        </section>

        <section>
          <h2 className="font-heading text-xl">Why we collect it</h2>
          <p className="mt-2">
            To take the order, deliver it, and answer you if something goes wrong. If you give an
            email address for the newsletter, we keep it only to send that newsletter.
          </p>
        </section>

        <section>
          <h2 className="font-heading text-xl">How long we keep it</h2>
          <p className="mt-2">
            Order records are kept for as long as the law requires them for accounting. Newsletter
            addresses are kept until you ask us to remove them.
          </p>
        </section>

        <section>
          <h2 className="font-heading text-xl">Your choices</h2>
          <p className="mt-2">
            You can ask for a copy of what we hold, ask us to correct it, or ask us to delete it.
            Write to us and we will do it.
          </p>
        </section>
      </div>

      <p className="mt-10">
        <Link href="/contact" className="inline-flex min-h-11 items-center underline underline-offset-4">
          Ask us a question about your data
        </Link>
      </p>
    </div>
  );
}
