import React, { useEffect, useRef, useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView, StyleSheet, ActivityIndicator,
  Keyboard, KeyboardAvoidingView, Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import DatePickerInput from './DatePickerInput';
import { notify } from '../utils/dialog';
import { required } from '../utils/validators';

export default function makeFormScreen({ api, fields }) {
  return function FormScreen({ route, navigation }) {
    const item = route.params?.item;           // ada = mode ubah
    const defaults = route.params?.defaults || {};
    const isEdit = !!item;

    const [values, setValues] = useState(() => {
      const v = {};
      fields.forEach((f) => {
        v[f.name] = String(item?.[f.name] ?? defaults[f.name] ?? f.default ?? '');
      });
      return v;
    });
    const [errors, setErrors] = useState({});

    const [options, setOptions] = useState({});
    const [optionsLoading, setOptionsLoading] = useState({});
    const [optionsErrors, setOptionsErrors] = useState({});
    const [visiblePasswords, setVisiblePasswords] = useState({});
    const [saving, setSaving] = useState(false);
    const [openDropdown, setOpenDropdown] = useState('');
    const scrollViewRef = useRef(null);
    const [multilineFocused, setMultilineFocused] = useState(false);
    const [keyboardVisible, setKeyboardVisible] = useState(false);

    useEffect(() => {
      const showSubscription = Keyboard.addListener('keyboardDidShow', () => {
        setKeyboardVisible(true);
      });
      const hideSubscription = Keyboard.addListener('keyboardDidHide', () => {
        setKeyboardVisible(false);
      });

      return () => {
        showSubscription.remove();
        hideSubscription.remove();
      };
    }, []);

    useEffect(() => {
      if (!keyboardVisible || !multilineFocused) return undefined;

      const frame = requestAnimationFrame(() =>
        scrollViewRef.current?.scrollToEnd({ animated: true })
      );
      return () => cancelAnimationFrame(frame);
    }, [keyboardVisible, multilineFocused]);

    const normalizeOption = (o) =>
  o !== null && typeof o === 'object'
    ? {
        value: String(o.value ?? ''),
        label: String(o.label ?? o.value ?? ''),
        description: String(o.description ?? ''),
      }
    : { value: String(o), label: String(o) };

    // Muat pilihan untuk field select yang datanya berasal dari API
    useEffect(() => {
      fields.filter((f) => f.loadOptions).forEach(async (f) => {
        setOptionsLoading((current) => ({ ...current, [f.name]: true }));
        setOptionsErrors((current) => ({ ...current, [f.name]: '' }));
        try {
          const opts = await f.loadOptions(values[f.name], { item, defaults, values });
          setOptions((current) => ({
            ...current,
            [f.name]: Array.isArray(opts) ? opts : [],
          }));
        } catch (e) {
          setOptionsErrors((current) => ({ ...current, [f.name]: e.message }));
          notify('Gagal memuat pilihan', e.message);
        } finally {
          setOptionsLoading((current) => ({ ...current, [f.name]: false }));
        }
      });
    }, []);

    const setField = (name, val) => {
      setValues((current) => ({ ...current, [name]: val }));
      setErrors((current) => {
        if (!current[name]) return current;
        const next = { ...current };
        delete next[name];
        return next;
      });
    };

    const validate = () => {
      const err = {};
      fields.forEach((f) => {
        if (f.type === 'hidden') return;
        const val = values[f.name].trim();
        const fieldRequired = f.required || (f.requiredOnCreate && !isEdit);
        const fieldLabel = isEdit && f.editLabel ? f.editLabel : f.label;
        if (val === '' && !fieldRequired) return;
        const rules = [...(fieldRequired ? [required(fieldLabel)] : []), ...(f.validate || [])];
        for (const rule of rules) {
          const msg = rule(val);
          if (msg) { err[f.name] = msg; break; }
        }
      });
      setErrors(err);
      return Object.keys(err).length === 0;
    };

    const handleSave = async () => {
      if (!validate()) return;
      setSaving(true);
      try {
        const body = {};
        fields.forEach((f) => { body[f.name] = values[f.name].trim(); });
        const res = isEdit ? await api.update(item.id, body) : await api.create(body);
        notify('Berhasil', res.message, () => navigation.goBack());
      } catch (e) {
        notify('Gagal menyimpan', e.message);
      } finally {
        setSaving(false);
      }
    };

    const renderField = (f) => {
      if (f.type === 'hidden') return null;
      const rawOpts = options[f.name] || f.options || [];
      const opts = (Array.isArray(rawOpts) ? rawOpts : []).map(normalizeOption);
      const selectedOption = opts.find((o) => values[f.name] === o.value);
      const optionsMessage = optionsLoading[f.name]
        ? 'Sedang memuat pilihan...'
        : optionsErrors[f.name]
          ? 'Pilihan gagal dimuat. Periksa koneksi API lalu buka ulang form.'
          : f.emptyOptionsMessage || 'Belum ada pilihan yang tersedia.';
      const maximumDate = f.maximumDate === 'today' ? new Date() : undefined;
      maximumDate?.setHours(23, 59, 59, 999);
      const fieldRequired = f.required || (f.requiredOnCreate && !isEdit);
      const fieldLabel = isEdit && f.editLabel ? f.editLabel : f.label;
      const textInput = (
        <TextInput
          style={[
            s.input,
            f.type === 'multiline' && s.multiline,
            f.type === 'password' && s.passwordInput,
            errors[f.name] && s.inputError,
          ]}
          value={values[f.name]}
          onChangeText={(t) => setField(f.name, t)}
          onFocus={() => setMultilineFocused(f.type === 'multiline')}
          onBlur={() => setMultilineFocused(false)}
          placeholder={f.type === 'date' ? 'YYYY-MM-DD' : f.placeholder}
          keyboardType={
            f.type === 'number' ? 'numeric' : f.type === 'email' ? 'email-address' : 'default'
          }
          secureTextEntry={f.type === 'password' && !visiblePasswords[f.name]}
          autoCapitalize={f.type === 'email' || f.type === 'password' ? 'none' : 'sentences'}
          multiline={f.type === 'multiline'}
          maxLength={f.maxLength}
        />
      );
      return (
        <View key={f.name}>
          <Text style={s.label}>{fieldLabel}{fieldRequired ? ' *' : ''}</Text>
          {f.type === 'select' ? (
            f.dropdown ? (
              <View>
                {opts.length === 0 && (
                  <Text style={s.hint}>{optionsMessage}</Text>
                )}
                <TouchableOpacity
                  style={[s.input, s.dropdownTrigger, errors[f.name] && s.inputError]}
                  onPress={() => setOpenDropdown(openDropdown === f.name ? '' : f.name)}>
                  <Text style={selectedOption ? s.chipText : s.hint}>
                    {selectedOption?.label || f.placeholder || `Pilih ${f.label.toLowerCase()}`}
                  </Text>
                  <Text style={s.chipText}>{openDropdown === f.name ? '▲' : '▼'}</Text>
                </TouchableOpacity>
                {!!selectedOption?.description && (
                  <Text style={s.hint}>{selectedOption.description}</Text>
                )}
                {openDropdown === f.name && (
                  <ScrollView style={s.dropdownOptions} nestedScrollEnabled>
                    {opts.map((o) => {
                      const active = values[f.name] === o.value;
                      return (
                        <TouchableOpacity
                          key={o.value}
                          style={[s.dropdownOption, active && s.chipActive]}
                          onPress={() => {
                            setField(f.name, o.value);
                            setOpenDropdown('');
                          }}>
                          <Text style={active ? s.chipTextActive : s.chipText}>{o.label}</Text>
                          {!!o.description && (
                            <Text style={active ? s.chipTextActive : s.hint}>
                              {o.description}
                            </Text>
                          )}
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                )}
              </View>
            ) : (
              <View style={s.chipRow}>
                {opts.length === 0 && <Text style={s.hint}>{optionsMessage}</Text>}
                {opts.map((o) => {
                  const active = values[f.name] === o.value;
                  return (
                    <TouchableOpacity
                      key={o.value}
                      style={[s.chip, active && s.chipActive]}
                      onPress={() => setField(f.name, o.value)}>
                      <Text style={active ? s.chipTextActive : s.chipText}>{o.label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )
          ) : f.datePicker ? (
            <DatePickerInput
              label={f.label}
              value={values[f.name]}
              onChangeText={(value) => setField(f.name, value)}
              error={!!errors[f.name]}
              maximumDate={maximumDate}
            />
          ) : f.type === 'password' ? (
            <View style={s.passwordWrapper}>
              {textInput}
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel={visiblePasswords[f.name] ? 'Sembunyikan password' : 'Lihat password'}
                style={s.passwordToggle}
                onPress={() => setVisiblePasswords((current) => ({
                  ...current,
                  [f.name]: !current[f.name],
                }))}>
                <Ionicons
                  name={visiblePasswords[f.name] ? 'eye-off-outline' : 'eye-outline'}
                  size={22}
                  color="#2563eb"
                />
              </TouchableOpacity>
            </View>
          ) : (
            textInput
          )}
          {!!errors[f.name] && <Text style={s.error}>{errors[f.name]}</Text>}
        </View>
      );
    };

    return (
      <KeyboardAvoidingView
        style={s.keyboardAvoiding}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView
          ref={scrollViewRef}
          style={s.container}
          contentContainerStyle={[
            s.content,
            keyboardVisible && multilineFocused && s.keyboardContent,
          ]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}>
          {fields.map(renderField)}
          <TouchableOpacity style={s.btn} onPress={handleSave} disabled={saving}>
            {saving ? <ActivityIndicator color="#fff" />
                    : <Text style={s.btnText}>{isEdit ? 'Perbarui' : 'Simpan'}</Text>}
          </TouchableOpacity>
          <View style={{ height: 40 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    );
  };
}

const s = StyleSheet.create({
  keyboardAvoiding: { flex: 1 },
  container: { flex: 1, backgroundColor: '#fff' },
  content: { padding: 16, paddingBottom: 40 },
  keyboardContent: { paddingBottom: 260 },
  label: { fontWeight: '600', marginTop: 14, marginBottom: 6 },
  input: { borderWidth: 1, borderColor: '#d1d5db', borderRadius: 8, padding: 10 },
  passwordWrapper: { justifyContent: 'center' },
  passwordInput: { paddingRight: 48 },
  passwordToggle: { position: 'absolute', right: 8, padding: 8 },
  dropdownTrigger: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dropdownOptions: {
    maxHeight: 240, borderWidth: 1, borderColor: '#d1d5db', borderRadius: 8, marginTop: 4,
  },
  dropdownOption: { padding: 10, borderBottomWidth: 1, borderBottomColor: '#e5e7eb' },
  multiline: { minHeight: 80, textAlignVertical: 'top' },
  inputError: { borderColor: '#ef4444' },
  error: { color: '#ef4444', marginTop: 4 },
  hint: { color: '#6b7280' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap' },
  chip: { borderWidth: 1, borderColor: '#d1d5db', borderRadius: 16, paddingVertical: 6, paddingHorizontal: 12, marginRight: 6, marginBottom: 6 },
  chipActive: { backgroundColor: '#2563eb', borderColor: '#2563eb' },
  chipText: { color: '#111827' },
  chipTextActive: { color: '#fff', fontWeight: '600' },
  btn: { backgroundColor: '#2563eb', padding: 14, borderRadius: 8, marginTop: 24, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
});
