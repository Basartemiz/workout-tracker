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

  // If the value was changed from outside (not by typing here), show the new value.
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
