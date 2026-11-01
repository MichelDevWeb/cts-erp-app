import React from 'react'
import { Input } from './input'

interface CurrencyInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> {
  value: number | string
  onChange: (value: number) => void
  suffix?: string
}

/**
 * CurrencyInput - Tự động format số thành định dạng tiền tệ có dấu chấm phân cách hàng nghìn
 * Ví dụ: 1000000 -> 1.000.000 đ
 */
export function CurrencyInput({
  value,
  onChange,
  suffix = 'đ',
  className = '',
  disabled,
  placeholder = '0',
  ...props
}: CurrencyInputProps) {
  const numericValue =
    typeof value === 'number'
      ? value
      : Number(String(value || '').replace(/\D/g, '')) || 0

  const displayValue = numericValue > 0 ? numericValue.toLocaleString('vi-VN') : ''

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawDigits = e.target.value.replace(/\D/g, '')
    const num = rawDigits ? parseInt(rawDigits, 10) : 0
    onChange(num)
  }

  return (
    <div className="relative flex items-center w-full">
      <Input
        type="text"
        inputMode="numeric"
        value={displayValue}
        onChange={handleChange}
        disabled={disabled}
        placeholder={placeholder}
        className={`pr-8 text-right font-mono font-semibold ${className}`}
        {...props}
      />
      {suffix && (
        <span className="absolute right-3 text-xs text-muted-foreground pointer-events-none select-none font-medium">
          {suffix}
        </span>
      )}
    </div>
  )
}
