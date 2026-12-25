import React, { useState } from 'react';
import {
  Platform, StyleSheet, Text, TouchableOpacity, View,
} from 'react-native';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';

const toDateValue = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

const fromDateValue = (value) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return new Date();

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return new Date(year, month - 1, day, 12);
};

export default function DatePickerInput({ label, value, onChangeText, error, maximumDate }) {
  const [showIOSPicker, setShowIOSPicker] = useState(false);

  const openPicker = () => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: fromDateValue(value),
        mode: 'date',
        display: 'default',
        maximumDate,
        onValueChange: (_event, date) => onChangeText(toDateValue(date)),
      });
      return;
    }

    setShowIOSPicker(true);
  };

  return (
    <View>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={`Pilih ${label.toLowerCase()}`}
        style={[s.input, error && s.inputError]}
        onPress={openPicker}>
        <Text style={value ? s.value : s.placeholder}>{value || 'YYYY-MM-DD'}</Text>
      </TouchableOpacity>
      {Platform.OS !== 'android' && showIOSPicker && (
        <View style={s.picker}>
          <DateTimePicker
            value={fromDateValue(value)}
            mode="date"
            display="spinner"
            locale="id-ID"
            maximumDate={maximumDate}
            onValueChange={(_event, date) => onChangeText(toDateValue(date))}
            onDismiss={() => setShowIOSPicker(false)}
          />
          <TouchableOpacity style={s.doneButton} onPress={() => setShowIOSPicker(false)}>
            <Text style={s.doneText}>Selesai</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  input: {
    minHeight: 42, borderWidth: 1, borderColor: '#d1d5db', borderRadius: 8,
    padding: 10, justifyContent: 'center', backgroundColor: '#fff',
  },
  inputError: { borderColor: '#ef4444' },
  value: { color: '#111827' },
  placeholder: { color: '#9ca3af' },
  picker: { marginTop: 8 },
  doneButton: { alignItems: 'flex-end', padding: 10 },
  doneText: { color: '#2563eb', fontWeight: '600' },
});
