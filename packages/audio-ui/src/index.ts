export { EditableValue } from "./EditableValue.tsx";
export { EqResponseChart } from "./EqResponseChart.tsx";
export { ResponseChartGrid } from "./ResponseChartGrid.tsx";
export { SliderControl } from "./SliderControl.tsx";

export {
  describeEqBand,
  EQ_BAND_TYPES,
  EQ_FREQUENCY_RANGE,
  EQ_GAIN_RANGE,
  EQ_Q_RANGE,
  findMatchingEqPreset,
  formatFrequency,
  formatGainDb,
  formatQ,
  getEqBandColor,
  getEqBandTypeLabel,
  limitEqFrequency,
  limitEqGainDb,
  type EqBandSettings,
} from "./eight-band-eq-ui";

export {
  createResponseAreaPath,
  createResponseChartFrame,
  createResponseLinePath,
  dbToUnclampedY,
  dbToY,
  frequencyToX,
  getChartFrequency,
  RESPONSE_CHART_DB_GRID,
  RESPONSE_CHART_HZ_GRID,
  RESPONSE_CHART_MAX_DB,
  RESPONSE_CHART_MIN_DB,
  RESPONSE_CHART_MIN_FREQUENCY,
  RESPONSE_CHART_PLOT_RADIUS,
  xToFrequency,
  yToDb,
  type ResponseChartFrame,
} from "./response-chart";

export {
  clampNumber,
  interpolateLogarithmic,
  normalizeLogarithmic,
  roundToStep,
} from "./scale-math";
