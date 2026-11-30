import { getSession } from '@/lib/auth';
import { ProfileForm } from '@/components/profile-form';

export const metadata = { title: 'Your profile' };

export default async function ProfilePage() {
  const session = await getSession();
  if (!session) return null;

  return (
    <div>
      <h2 className="font-display text-xl font-bold text-ink">Profile</h2>
      <p className="mt-1.5 text-sm text-ink-body">
        Your name appears on orders and shipping labels. Your email is how we reach you.
      </p>

      <section className="mt-6 rounded-2xl border border-line bg-surface-raised p-6">
        <ProfileForm
          firstName={session.firstName}
          lastName={session.lastName}
          email={session.email}
        />
      </section>
    </div>
  );
}
