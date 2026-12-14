import { useState, type InputHTMLAttributes } from 'react'

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> & {
  value: number | null
  onChange: (value: number | null) => void
}

function parse(text: string): number | null {
  const number = Number(text.replace(',', '.'))
  return text.trim() === '' || isNaN(number) ? null : number
}

/**
 * A number field that accepts both "62,5" and "62.5".
 * (A Turkish iPhone keyboard types a comma, which <input type="number"> rejects.)
 */
export function NumberInput({ value, onChange, ...rest }: Props) {
  const [text, setText] = useState(value?.toString() ?? '')
  const [previousValue, setPreviousValue] = useState(value)

  // If the value was changed from outside (e.g. a target was filled in), show the new value,
  // unless the typed text already means this value (e.g. "62," while typing "62,5").
  // Updating state during render like this is React's recommended way to react to a changed prop.
  if (value !== previousValue) {
    setPreviousValue(value)
    if (value !== parse(text)) setText(value?.toString() ?? '')
  }

  return (
    <input
      type="text"
      inputMode="decimal"
      value={text}
      onChange={(event) => {
        setText(event.target.value)
        onChange(parse(event.target.value))
      }}
      {...rest}
    />
  )
}
