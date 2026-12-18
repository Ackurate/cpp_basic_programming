import test from 'node:test';
import assert from 'node:assert/strict';
import {
  VALID_VISUALIZATION_TYPES,
  validateVisualizationPayload,
} from '../src/services/visualizationValidator.js';
import { VISUALIZATION_SCENARIOS } from '../src/data/visualizationScenarios.js';

test('validateVisualizationPayload accepts null type and null data', () => {
  const result = validateVisualizationPayload(null, null);
  assert.equal(result.valid, true);
  assert.equal(result.normalizedType, null);
  assert.equal(result.normalizedData, null);
});

test('validateVisualizationPayload rejects invalid visualization_type', () => {
  const result = validateVisualizationPayload('invalid_type', {
    title: 'Demo',
    code: 'int x = 1;',
    steps: [
      {
        stepNumber: 1,
        highlightLine: 1,
        explanation: 'Step 1',
        variables: { x: 1 },
        visualState: {},
      },
    ],
  });
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes('visualization_type')));
});

test('validateVisualizationPayload rejects steps missing required fields or non-primitive variables', () => {
  const result = validateVisualizationPayload('loop', {
    title: 'Loop',
    code: 'for(;;){}',
    steps: [
      {
        stepNumber: 0,
        highlightLine: 1,
        explanation: '',
        variables: { nested: { a: 1 } },
        visualState: {},
      },
    ],
  });
  assert.equal(result.valid, false);
  assert.ok(result.errors.length >= 3);
});

test('all 5 curated visualization scenarios validate cleanly', () => {
  const typesFound = new Set();
  for (const [lessonCode, item] of Object.entries(VISUALIZATION_SCENARIOS)) {
    const res = validateVisualizationPayload(item.visualization_type, item.visualization_data);
    assert.equal(res.valid, true, `Scenario ${lessonCode} failed: ${res.errors.join('; ')}`);
    typesFound.add(item.visualization_type);
  }
  assert.equal(typesFound.size, VALID_VISUALIZATION_TYPES.length);
  for (const t of VALID_VISUALIZATION_TYPES) {
    assert.ok(typesFound.has(t), `Missing curated scenario for ${t}`);
  }
});
