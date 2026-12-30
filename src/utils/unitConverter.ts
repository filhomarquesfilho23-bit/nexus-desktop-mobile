export type ConverterCategoryId =
  | 'length'
  | 'mass'
  | 'temperature'
  | 'data'
  | 'time'
  | 'area'
  | 'currency';

export interface ConverterUnit {
  id: string;
  label: string;
  symbol: string;
  factor?: number; // relative to base unit
}

export interface ConverterCategory {
  id: ConverterCategoryId;
  label: string;
  note?: string;
  units: ConverterUnit[];
}

export const CONVERTER_CATEGORIES: ConverterCategory[] = [
  {
    id: 'length',
    label: 'Comprimento',
    units: [
      {id: 'mm', label: 'Milímetros', symbol: 'mm', factor: 0.001},
      {id: 'cm', label: 'Centímetros', symbol: 'cm', factor: 0.01},
      {id: 'm', label: 'Metros', symbol: 'm', factor: 1},
      {id: 'km', label: 'Quilômetros', symbol: 'km', factor: 1000},
      {id: 'in', label: 'Polegadas', symbol: 'pol', factor: 0.0254},
      {id: 'ft', label: 'Pés', symbol: 'ft', factor: 0.3048},
      {id: 'mi', label: 'Milhas', symbol: 'mi', factor: 1609.344},
    ],
  },
  {
    id: 'mass',
    label: 'Peso / Massa',
    units: [
      {id: 'mg', label: 'Miligramas', symbol: 'mg', factor: 0.000001},
      {id: 'g', label: 'Gramas', symbol: 'g', factor: 0.001},
      {id: 'kg', label: 'Quilogramas', symbol: 'kg', factor: 1},
      {id: 't', label: 'Toneladas', symbol: 't', factor: 1000},
      {id: 'oz', label: 'Onças', symbol: 'oz', factor: 0.028349523125},
      {id: 'lb', label: 'Libras', symbol: 'lb', factor: 0.45359237},
    ],
  },
  {
    id: 'temperature',
    label: 'Temperatura',
    units: [
      {id: 'c', label: 'Celsius', symbol: '°C'},
      {id: 'f', label: 'Fahrenheit', symbol: '°F'},
      {id: 'k', label: 'Kelvin', symbol: 'K'},
    ],
  },
  {
    id: 'data',
    label: 'Dados Digitais',
    units: [
      {id: 'b', label: 'Bytes', symbol: 'B', factor: 1},
      {id: 'kb', label: 'Kilobytes', symbol: 'KB', factor: 1024},
      {id: 'mb', label: 'Megabytes', symbol: 'MB', factor: 1024 ** 2},
      {id: 'gb', label: 'Gigabytes', symbol: 'GB', factor: 1024 ** 3},
      {id: 'tb', label: 'Terabytes', symbol: 'TB', factor: 1024 ** 4},
    ],
  },
  {
    id: 'time',
    label: 'Tempo',
    units: [
      {id: 's', label: 'Segundos', symbol: 's', factor: 1},
      {id: 'min', label: 'Minutos', symbol: 'min', factor: 60},
      {id: 'h', label: 'Horas', symbol: 'h', factor: 3600},
      {id: 'd', label: 'Dias', symbol: 'd', factor: 86400},
      {id: 'wk', label: 'Semanas', symbol: 'sem', factor: 604800},
    ],
  },
  {
    id: 'area',
    label: 'Área',
    units: [
      {id: 'cm2', label: 'Centímetro²', symbol: 'cm²', factor: 0.0001},
      {id: 'm2', label: 'Metro²', symbol: 'm²', factor: 1},
      {id: 'ha', label: 'Hectare', symbol: 'ha', factor: 10000},
      {id: 'km2', label: 'Quilômetro²', symbol: 'km²', factor: 1000000},
    ],
  },
  {
    id: 'currency',
    label: 'Moedas',
    note: 'Taxas estimadas de referência offline (consulte o Navegador para cotação exata em tempo real).',
    units: [
      {id: 'brl', label: 'Real Brasileiro', symbol: 'R$', factor: 1},
      {id: 'usd', label: 'Dólar Americano', symbol: 'US$', factor: 5.8},
      {id: 'eur', label: 'Euro', symbol: '€', factor: 6.15},
      {id: 'gbp', label: 'Libra Esterlina', symbol: '£', factor: 7.3},
      {id: 'jpy', label: 'Iene Japonês', symbol: '¥', factor: 0.038},
    ],
  },
];

export function convertUnitValue(
  categoryId: ConverterCategoryId,
  value: number,
  fromUnitId: string,
  toUnitId: string
): number {
  if (!Number.isFinite(value)) return 0;
  if (fromUnitId === toUnitId) return value;

  if (categoryId === 'temperature') {
    let celsius = value;
    if (fromUnitId === 'f') celsius = ((value - 32) * 5) / 9;
    else if (fromUnitId === 'k') celsius = value - 273.15;

    if (toUnitId === 'c') return Number(celsius.toFixed(6));
    if (toUnitId === 'f') return Number(((celsius * 9) / 5 + 32).toFixed(6));
    if (toUnitId === 'k') return Number((celsius + 273.15).toFixed(6));
    return celsius;
  }

  const category = CONVERTER_CATEGORIES.find((c) => c.id === categoryId);
  if (!category) return value;
  const fromUnit = category.units.find((u) => u.id === fromUnitId);
  const toUnit = category.units.find((u) => u.id === toUnitId);
  if (!fromUnit?.factor || !toUnit?.factor) return value;

  const base = value * fromUnit.factor;
  const converted = base / toUnit.factor;
  return Number(converted.toPrecision(10));
}
