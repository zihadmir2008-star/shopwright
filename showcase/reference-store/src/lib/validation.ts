import { z } from 'zod';

/**
 * Form validation.
 *
 * These schemas are the contract for what a form may send. They are used on
 * the client so a shopper sees the problem immediately, and on the server so
 * a hand-crafted request is checked the same way.
 *
 * Zod v4 moved the string format validators to the top level, so an email
 * address is `z.email()` and a UUID is `z.uuid()`.
 */

export const checkoutSchema = z.object({
  email: z.email('Enter a valid email address.'),
  fullName: z.string().trim().min(2, 'Enter your full name.').max(120, 'That name is too long.'),
  addressLine1: z
    .string()
    .trim()
    .min(3, 'Enter the first line of your address.')
    .max(200, 'That address is too long.'),
  city: z.string().trim().min(1, 'Enter your city.').max(80, 'That city name is too long.'),
  postalCode: z
    .string()
    .trim()
    .min(2, 'Enter your postal code.')
    .max(20, 'That postal code is too long.'),
  country: z.string().trim().length(2, 'Choose a country from the list.'),
  phone: z.string().trim().max(32, 'That phone number is too long.').optional(),
});

export const addToCartSchema = z.object({
  variantId: z
    .string()
    .trim()
    .min(1, 'Choose a variant before adding to the bag.')
    .max(64, 'That variant reference is not valid.'),
  quantity: z.coerce
    .number()
    .int('Quantity must be a whole number.')
    .min(1, 'Quantity must be at least one.')
    .max(10, 'Ten is the maximum for one line.'),
});

export const couponSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1, 'Enter a coupon code.')
    .max(64, 'That coupon code is too long.')
    .transform((code) => code.toUpperCase()),
});

export const orderReferenceSchema = z.uuid('That order reference is not a valid identifier.');

/** The shape of the error a validation run produces. */
export type ValidationIssue = {
  path: ReadonlyArray<PropertyKey>;
  message: string;
};

export type ValidationIssueSource = {
  issues: ReadonlyArray<ValidationIssue>;
};

/**
 * Turn a validation error into a flat map of field name to message, which is
 * what a form needs to show the problem next to the field that caused it.
 */
export function formatValidationError(error: ValidationIssueSource): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.length > 0 ? issue.path.map((part) => String(part)).join('.') : '_form';
    if (!(key in fields)) {
      fields[key] = issue.message;
    }
  }
  return fields;
}
