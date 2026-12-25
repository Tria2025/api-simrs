import React from 'react';

export default function DatePickerInput({ label, value, onChangeText, error }) {
  return React.createElement('input', {
    type: 'date',
    'aria-label': label,
    'aria-invalid': error,
    value: value || '',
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
