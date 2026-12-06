import Link from 'next/link';

export const metadata = {
  title: 'Contact',
  description: 'How to reach Aurelia Leatherworks.',
};

export default function ContactPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16">
      <h1 className="font-heading text-3xl">Contact us</h1>
      <p className="mt-3 max-w-prose text-black/75">
        We read every message. Write to us about a piece, an order or anything else and we will
        answer within two working days.
      </p>

      <dl className="mt-8 space-y-4">
        <div>
          <dt className="text-sm font-semibold">Email</dt>
          <dd className="mt-1">
            <a
              href="mailto:orders@example.com"
              className="inline-flex min-h-11 items-center underline underline-offset-4"
            >
              orders@example.com
            </a>
          </dd>
        </div>
        <div>
          <dt className="text-sm font-semibold">Post</dt>
          <dd className="mt-1 text-black/80">
            Write to Aurelia Leatherworks, and we will send you the workshop address once your first order is
            on its way.
          </dd>
        </div>
      </dl>

      <p className="mt-10">
        <Link href="/legal/privacy" className="inline-flex min-h-11 items-center underline underline-offset-4">
          Read the privacy policy
        </Link>
      </p>
    </div>
  );
}
