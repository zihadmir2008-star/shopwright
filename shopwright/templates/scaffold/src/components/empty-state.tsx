import type { ReactNode } from 'react';

import { StateMessage } from '@/components/state-message';

export type EmptyStateProps = {
  /** The heading. It says what is missing, not just that something is. */
  title: string;
  /** One line that explains what the shopper can do about it. */
  description: string;
  /** The single action that moves them forward. */
  action: ReactNode;
};

/**
 * An empty panel that teaches.
 *
 * It always has a heading, one line of explanation and exactly one action,
 * so a shopper is never left looking at an empty box.
 */
export function EmptyState({ title, description, action }: EmptyStateProps) {
  return <StateMessage tone="empty" title={title} description={description} action={action} />;
}
