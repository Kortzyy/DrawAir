// Form fields for settings: a row of choices (radio buttons that look like a
// segmented control) and an on/off switch. Both are native inputs, so the
// keyboard and screen readers handle them as usual.

import { type ReactNode, useId } from 'react'
import './fields.css'

export interface Choice<T extends string> {
  value: T
  label: string
}

interface ChoiceFieldProps<T extends string> {
  label: string
  value: T
  options: ReadonlyArray<Choice<T>>
  onChange: (value: T) => void
  /** Explains the chosen value. */
  hint?: ReactNode
}

export function ChoiceField<T extends string>({ label, value, options, onChange, hint }: ChoiceFieldProps<T>) {
  const name = useId()
  const hintId = useId()
  return (
    <fieldset className="field" aria-describedby={hint ? hintId : undefined}>
      <legend className="field__label">{label}</legend>
      <div className="choices">
        {options.map((option) => (
          <label key={option.value} className="choice">
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
            />
            <span className="choice__text">{option.label}</span>
          </label>
        ))}
      </div>
      {hint && (
        <p id={hintId} className="field__hint">
          {hint}
        </p>
      )}
    </fieldset>
  )
}

interface SwitchFieldProps {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
  hint?: ReactNode
  disabled?: boolean
}

export function SwitchField({ label, checked, onChange, hint, disabled }: SwitchFieldProps) {
  const hintId = useId()
  return (
    <label className={`switch-field${disabled ? ' is-disabled' : ''}`}>
      <span className="switch-field__text">
        <span className="field__label">{label}</span>
        {hint && (
          <span id={hintId} className="field__hint">
            {hint}
          </span>
        )}
      </span>
      <input
        type="checkbox"
        role="switch"
        className="switch"
        checked={checked}
        disabled={disabled}
        aria-describedby={hint ? hintId : undefined}
        onChange={(event) => onChange(event.target.checked)}
      />
    </label>
  )
}
