import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { ChevronDown, Hash, Save } from 'lucide-react-native';
import api from '../../api';
import { useCustomAlert } from '../../Components/CustomAlert';
import InnerHeader from '../../Components/InnerHeader';

type CodeType = 'product' | 'tackOrder' | 'billing' | 'loan' | 'customer' | 'category' | 'metal';
type CodeConfig = { prefix: string; digits: number | string };
type CodeSettings = {
  shopPrefix: string;
  separator: string;
  codes: Record<CodeType, CodeConfig>;
};

const CODE_TYPES: Array<{ key: CodeType; label: string }> = [
  { key: 'product', label: 'Product' },
  { key: 'tackOrder', label: 'Take Order' },
  { key: 'billing', label: 'Billing' },
  { key: 'loan', label: 'Loan' },
  { key: 'customer', label: 'Customer' },
  { key: 'category', label: 'Category' },
  { key: 'metal', label: 'Metal' },
];
const SEPARATORS = [
  { value: '-', label: 'Hyphen (-)' },
  { value: '_', label: 'Underscore (_)' },
  { value: '/', label: 'Slash (/)' },
];

function isCodeSettings(value: unknown): value is CodeSettings {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const data = value as Record<string, unknown>;
  if (
    typeof data.shopPrefix !== 'string' ||
    typeof data.separator !== 'string' ||
    !['-', '_', '/'].includes(data.separator) ||
    typeof data.codes !== 'object' ||
    data.codes === null ||
    Array.isArray(data.codes)
  ) return false;
  const codes = data.codes as Record<string, unknown>;
  return CODE_TYPES.every(({ key }) => {
    const config = codes[key];
    if (typeof config !== 'object' || config === null || Array.isArray(config)) return false;
    const code = config as Record<string, unknown>;
    return typeof code.prefix === 'string' &&
      Number.isInteger(Number(code.digits)) &&
      Number(code.digits) >= 1 &&
      Number(code.digits) <= 8;
  });
}

function getErrorMessage(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'response' in error) {
    const response = error.response;
    if (typeof response === 'object' && response !== null && 'data' in response) {
      const data = response.data;
      if (typeof data === 'object' && data !== null && 'message' in data &&
        typeof data.message === 'string') return data.message;
    }
  }
  if (error instanceof Error) return error.message;
  return 'Please try again.';
}

function getPayload(settings: CodeSettings): CodeSettings {
  return {
    ...settings,
    shopPrefix: settings.shopPrefix.trim().toUpperCase(),
    codes: Object.fromEntries(
      CODE_TYPES.map(({ key }) => [
        key,
        { prefix: settings.codes[key].prefix.trim().toUpperCase(), digits: Number(settings.codes[key].digits) },
      ]),
    ) as CodeSettings['codes'],
  };
}

function isValidSettings(settings: CodeSettings): boolean {
  return /^[a-zA-Z0-9]{1,10}$/.test(settings.shopPrefix.trim()) &&
    ['-', '_', '/'].includes(settings.separator) &&
    CODE_TYPES.every(({ key }) => {
      const config = settings.codes[key];
      return /^[a-zA-Z0-9]{1,12}$/.test(config.prefix.trim()) &&
        Number.isInteger(Number(config.digits)) &&
        Number(config.digits) >= 1 &&
        Number(config.digits) <= 8;
    });
}

export default function CodeSettingsScreen({ onBack }: { onBack: () => void }) {
  const { showAlert } = useCustomAlert();
  const [settings, setSettings] = useState<CodeSettings | null>(null);
  const [savedSettings, setSavedSettings] = useState<CodeSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [expandedCode, setExpandedCode] = useState<CodeType | null>('product');

  const loadSettings = useCallback(async () => {
    setLoadError('');
    try {
      const response = await api.get<unknown>('/code-settings');
      if (!isCodeSettings(response.data)) {
        throw new Error('The server returned invalid code settings.');
      }
      const loaded = getPayload(response.data);
      setSettings(loaded);
      setSavedSettings(loaded);
    } catch (error) {
      setLoadError(getErrorMessage(error));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const hasChanges = settings !== null && savedSettings !== null &&
    JSON.stringify(getPayload(settings)) !== JSON.stringify(getPayload(savedSettings));
  const valid = settings !== null && isValidSettings(settings);

  const updateCode = (key: CodeType, field: keyof CodeConfig, value: string) => {
    setSettings(current => current ? {
      ...current,
      codes: { ...current.codes, [key]: { ...current.codes[key], [field]: value } },
    } : current);
  };

  const saveSettings = async () => {
    if (!settings || saving || !hasChanges) return;
    if (!isValidSettings(settings)) {
      showAlert('Check code settings', 'Use 1–10 letters or numbers for the shop prefix, 1–12 for each type code, and number lengths from 1 to 8.', { variant: 'warning' });
      return;
    }
    setSaving(true);
    try {
      const payload = getPayload(settings);
      const response = await api.put<unknown>('/code-settings', payload);
      if (!isCodeSettings(response.data)) {
        throw new Error('The server returned invalid code settings.');
      }
      const saved = getPayload(response.data);
      setSettings(saved);
      setSavedSettings(saved);
      showAlert('Code settings saved', 'Your code generation preferences have been updated.', { variant: 'success' });
    } catch (error) {
      showAlert('Could not save code settings', getErrorMessage(error), { variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-[#F8F7F2]"
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <InnerHeader title="Code Generation" sectionLabel="More · Settings" onBack={onBack} />
      <ScrollView
        className="flex-1"
        contentContainerClassName="px-4 pb-8"
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadSettings();
            }}
            tintColor="#07564B"
          />
        }>
        {loading ? (
          <View className="items-center py-10">
            <ActivityIndicator color="#07564B" />
            <Text className="mt-3 text-sm text-[#6B7E76]">Loading code settings...</Text>
          </View>
        ) : loadError ? (
          <View className="rounded-2xl border border-[#F2C8C5] bg-white p-4">
            <Text accessibilityRole="alert" className="text-sm leading-5 text-[#B42332]">
              {loadError || 'Code settings could not be loaded.'}
            </Text>
            <Pressable onPress={() => { setLoading(true); loadSettings(); }} className="mt-3 self-start">
              <Text className="font-bold text-[#07564B]">Try again</Text>
            </Pressable>
          </View>
        ) : settings ? (
          <>
            <View className="mb-4 rounded-2xl border border-[#E6E9E3] bg-white p-4">
              <Text className="mb-4 text-base font-extrabold text-[#173F35]">General Format</Text>
              <Text className="mb-1.5 text-xs font-bold uppercase tracking-wide text-[#173F35]">Shop prefix</Text>
              <TextInput
                accessibilityLabel="Shop prefix"
                value={settings.shopPrefix}
                onChangeText={value => setSettings(current => current ? { ...current, shopPrefix: value.toUpperCase() } : current)}
                maxLength={10}
                autoCapitalize="characters"
                className="mb-1 rounded-xl border border-[#E6E9E3] bg-[#F8FAF8] px-3 py-3 text-sm text-[#173F35]"
              />
              <Text className="mb-4 text-xs leading-4 text-[#6B7E76]">Defaults to the first two characters of your shop name.</Text>
              <Text className="mb-2 text-xs font-bold uppercase tracking-wide text-[#173F35]">Separator</Text>
              <View className="flex-row gap-2">
                {SEPARATORS.map(({ value, label }) => {
                  const selected = settings.separator === value;
                  return (
                    <Pressable
                      key={value}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      onPress={() => setSettings(current => current ? { ...current, separator: value } : current)}
                      className={`min-h-11 flex-1 items-center justify-center rounded-xl border px-2 ${selected ? 'border-[#07564B] bg-[#EAF3EF]' : 'border-[#E6E9E3] bg-white'}`}>
                      <Text className={`text-xs font-bold ${selected ? 'text-[#07564B]' : 'text-[#52645F]'}`}>{label}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View className="mb-4 rounded-2xl border border-[#E6E9E3] bg-white p-4">
              <Text className="mb-1 text-base font-extrabold text-[#173F35]">Record Codes</Text>
              <Text className="mb-3 text-xs leading-5 text-[#6B7E76]">Set a type code and sequence length. The preview updates as you edit.</Text>
              {CODE_TYPES.map(({ key, label }) => {
                const config = settings.codes[key];
                const isExpanded = expandedCode === key;
                const example = key === 'billing'
                  ? 'MS-YYYYMMDD-001'
                  : [
                    settings.shopPrefix || 'SR',
                    config.prefix || 'PR',
                    '1'.padStart(Number(config.digits) || 3, '0'),
                  ].join(settings.separator);
                return (
                  <View key={key} className="mb-3 overflow-hidden rounded-xl border border-[#E6E9E3] bg-[#FCFCFA]">
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{ expanded: isExpanded }}
                      testID={`admin-code-settings-toggle-${key}`}
                      onPress={() => setExpandedCode(current => current === key ? null : key)}
                      className="min-h-12 flex-row items-center justify-between px-3 py-3">
                      <Text className="text-sm font-extrabold text-[#173F35]">{label}</Text>
                      <ChevronDown
                        size={18}
                        color="#07564B"
                        style={{ transform: [{ rotate: isExpanded ? '180deg' : '0deg' }] }}
                      />
                    </Pressable>
                    {isExpanded ? (
                      <View className="px-3 pb-3">
                        {key === 'billing' ? (
                          <>
                            <Text className="mb-2 text-xs leading-4 text-[#6B7E76]">Fixed: shop prefix + YYYYMMDD + continuous sequence</Text>
                            <View className="flex-row items-center rounded-lg bg-[#EAF3EF] px-3 py-2">
                              <Hash size={15} color="#07564B" />
                              <Text className="ml-2 font-mono text-sm font-bold text-[#07564B]">{example}</Text>
                            </View>
                          </>
                        ) : (
                          <>
                            <View className="flex-row gap-2">
                              <View className="flex-[1.2]">
                                <Text className="mb-1 text-[10px] font-bold uppercase tracking-wide text-[#6B7E76]">Type code</Text>
                                <TextInput
                                  accessibilityLabel={`${label} type code`}
                                  value={config.prefix}
                                  onChangeText={value => updateCode(key, 'prefix', value.toUpperCase())}
                                  maxLength={12}
                                  autoCapitalize="characters"
                                  className="rounded-lg border border-[#E6E9E3] bg-white px-3 py-2.5 text-sm uppercase text-[#173F35]"
                                />
                              </View>
                              <View className="flex-1">
                                <Text className="mb-1 text-[10px] font-bold uppercase tracking-wide text-[#6B7E76]">Number length</Text>
                                <TextInput
                                  accessibilityLabel={`${label} number length`}
                                  value={String(config.digits)}
                                  onChangeText={value => updateCode(key, 'digits', value)}
                                  keyboardType="number-pad"
                                  maxLength={1}
                                  className="rounded-lg border border-[#E6E9E3] bg-white px-3 py-2.5 text-sm text-[#173F35]"
                                />
                              </View>
                            </View>
                        <View className="mt-2 flex-row items-center rounded-lg bg-[#EAF3EF] px-3 py-2">
                          <Hash size={15} color="#07564B" />
                          <Text className="ml-2 font-mono text-sm font-bold text-[#07564B]">{example}</Text>
                        </View>
                          </>
                        )}
                      </View>
                    ) : null}
                  </View>
                );
              })}
              <View className="mt-1 border-t border-[#E6E9E3] pt-4">
                <Pressable
                  accessibilityRole="button"
                  testID="admin-code-settings-save"
                  disabled={saving || !hasChanges || !valid}
                  onPress={saveSettings}
                  className="min-h-12 flex-row items-center justify-center gap-2 rounded-xl bg-[#07564B] px-4 py-3 disabled:opacity-50">
                  {saving ? <ActivityIndicator color="white" /> : <Save size={17} color="white" />}
                  <Text className="text-sm font-extrabold text-white">{saving ? 'Saving...' : 'Save Code Settings'}</Text>
                </Pressable>
              </View>
            </View>
          </>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
