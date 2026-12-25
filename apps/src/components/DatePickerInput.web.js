import React from 'react';

export default function DatePickerInput({ label, value, onChangeText, error, maximumDate }) {
  const max = maximumDate
    ? `${maximumDate.getFullYear()}-${String(maximumDate.getMonth() + 1).padStart(2, '0')}-${String(maximumDate.getDate()).padStart(2, '0')}`
    : undefined;

  return React.createElement('input', {
    type: 'date',
    'aria-label': label,
    'aria-invalid': error,
    value: value || '',
    max,
    onChange: (event) => onChangeText(event.target.value),
    style: {
      boxSizing: 'border-box',
      width: '100%',
      minHeight: 42,
      border: `1px solid ${error ? '#ef4444' : '#d1d5db'}`,
      borderRadius: 8,
      padding: 10,
      backgroundColor: '#fff',
      color: '#111827',
      fontSize: 16,
    },
  });
}
