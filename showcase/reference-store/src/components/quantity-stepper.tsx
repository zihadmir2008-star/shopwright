'use client';

export type QuantityStepperProps = {
  /** The id of the number input, so a `<label htmlFor>` can point at it. */
  id: string;
  /** The form field name the quantity is submitted under. */
  name: string;
  value: number;
  min?: number;
  max?: number;
  onChange: (value: number) => void;
};

function clamp(value: number, min: number, max: number): number {
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

/**
 * A quantity control.
 *
 * Both buttons are 44 by 44 pixels, carry their own label, and are disabled
 * at the bounds so the shopper can never ask for a quantity that is not
 * allowed.
 */
export function QuantityStepper({
  id,
  name,
  value,
  min = 1,
  max = 10,
  onChange,
}: QuantityStepperProps) {
  return (
    <div className="inline-flex items-center gap-2">
      <button
        type="button"
        onClick={() => onChange(value - 1)}
        disabled={value <= min}
        aria-label="Decrease quantity"
        className="inline-flex h-11 w-11 items-center justify-center rounded-md border border-black/20 disabled:cursor-not-allowed disabled:opacity-40"
      >
        <svg aria-hidden="true" viewBox="0 0 20 20" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M4 10h12" strokeLinecap="round" />
        </svg>
      </button>
      <input
        id={id}
        name={name}
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        step={1}
        value={value}
        onChange={(event) => {
          const next = Number.parseInt(event.target.value, 10);
          if (Number.isFinite(next)) {
            onChange(clamp(next, min, max));
          }
        }}
        className="h-11 w-16 rounded-md border border-black/20 bg-white text-center text-sm"
      />
      <button
        type="button"
        onClick={() => onChange(value + 1)}
        disabled={value >= max}
        aria-label="Increase quantity"
        className="inline-flex h-11 w-11 items-center justify-center rounded-md border border-black/20 disabled:cursor-not-allowed disabled:opacity-40"
      >
        <svg aria-hidden="true" viewBox="0 0 20 20" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M10 4v12M4 10h12" strokeLinecap="round" />
        </svg>
      </button>
    </div>
  );
}
