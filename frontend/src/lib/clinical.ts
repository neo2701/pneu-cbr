import type { CaseInput, CaseRecord } from '../types/cbr';

export const DEFAULT_CASE_INPUT: CaseInput = {
  Gender: 'M',
  Age: 45,
  Cough: 'None',
  Fever: 'None',
  Shortness_of_breath: 'None',
  Chest_pain: 'None',
  Fatigue: 'None',
  Confusion: 'No',
  Oxygen_saturation: 96,
  Crackles: 'No',
  Sputum_color: 'Clear',
  Temperature: 37.0,
};

export const PRESET_HIGH_RISK: CaseInput = {
  Gender: 'F',
  Age: 62,
  Cough: 'Bloody',
  Fever: 'High',
  Shortness_of_breath: 'Severe',
  Chest_pain: 'Moderate',
  Fatigue: 'Severe',
  Confusion: 'Yes',
  Oxygen_saturation: 88,
  Crackles: 'Yes',
  Sputum_color: 'Green',
  Temperature: 40.2,
};

export const PRESET_HEALTHY: CaseInput = {
  Gender: 'M',
  Age: 24,
  Cough: 'Dry',
  Fever: 'None',
  Shortness_of_breath: 'None',
  Chest_pain: 'None',
  Fatigue: 'Mild',
  Confusion: 'No',
  Oxygen_saturation: 98,
  Crackles: 'No',
  Sputum_color: 'Clear',
  Temperature: 36.7,
};

export const FEATURE_LABELS: Record<string, string> = {
  Gender: 'Jenis Kelamin',
  Age: 'Usia (Tahun)',
  Cough: 'Batuk',
  Fever: 'Demam',
  Shortness_of_breath: 'Sesak Napas',
  Chest_pain: 'Nyeri Dada',
  Fatigue: 'Kelelahan',
  Confusion: 'Disorientasi',
  Oxygen_saturation: 'Saturasi O₂ (%)',
  Crackles: 'Ronki (Crackles)',
  Sputum_color: 'Warna Dahak',
  Temperature: 'Suhu Tubuh (°C)',
};

export function getVitalAlert(input: Pick<CaseInput, 'Oxygen_saturation' | 'Temperature' | 'Confusion'>) {
  const alerts: string[] = [];
  if (input.Oxygen_saturation < 90) alerts.push('Hipoksemia berat (SpO₂ < 90%)');
  else if (input.Oxygen_saturation < 94) alerts.push('Desaturasi (SpO₂ < 94%)');

  if (input.Temperature >= 39.0) alerts.push('Demam tinggi (≥ 39.0°C)');
  else if (input.Temperature >= 38.0) alerts.push('Demam (≥ 38.0°C)');
  else if (input.Temperature < 35.5) alerts.push('Hipotermia (< 35.5°C)');

  if (input.Confusion === 'Yes') alerts.push('Disorientasi positif (CURB-65 flag)');
  return alerts;
}

export function exportCasesToCsv(cases: CaseRecord[], filename = 'cbr-pneumonia-cases.csv') {
  const headers = [
    'PatientID',
    'Gender',
    'Age',
    'Cough',
    'Fever',
    'Shortness_of_breath',
    'Chest_pain',
    'Fatigue',
    'Confusion',
    'Oxygen_saturation',
    'Crackles',
    'Sputum_color',
    'Temperature',
    'Diagnosis',
  ];
  const rows = cases.map((c) =>
    headers
      .map((h) => {
        const val = String((c as unknown as Record<string, unknown>)[h] ?? '');
        return val.includes(',') || val.includes('"') ? `"${val.replace(/"/g, '""')}"` : val;
      })
      .join(',')
  );
  const csv = [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

