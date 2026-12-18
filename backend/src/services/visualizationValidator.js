export const VALID_VISUALIZATION_TYPES = [
  'loop',
  'array',
  'recursion_stack',
  'sorting',
  'tree_graph',
];

function isPlainObject(val) {
  return val !== null && typeof val === 'object' && !Array.isArray(val);
}

function isPrimitiveOrNull(val) {
  return (
    val === null ||
    typeof val === 'string' ||
    typeof val === 'number' ||
    typeof val === 'boolean'
  );
}

/**
 * Validates `visualization_type` and `visualization_data` against `contracts/visualization-schema.json`.
 * Returns `{ valid, errors, normalizedType, normalizedData }`.
 */
export function validateVisualizationPayload(type, rawData) {
  const errors = [];
  const hasType = type !== null && type !== undefined && String(type).trim() !== '';
  const hasData = rawData !== null && rawData !== undefined && rawData !== '';

  if (!hasType && !hasData) {
    return { valid: true, errors: [], normalizedType: null, normalizedData: null };
  }

  if (!hasType && hasData) {
    return {
      valid: false,
      errors: ['Phải chọn loại trực quan hóa (visualization_type) khi cung cấp dữ liệu kịch bản.'],
      normalizedType: null,
      normalizedData: null,
    };
  }

  const normalizedType = String(type).trim();
  if (!VALID_VISUALIZATION_TYPES.includes(normalizedType)) {
    errors.push(
      `visualization_type không hợp lệ (${normalizedType}). Chỉ chấp nhận: ${VALID_VISUALIZATION_TYPES.join(', ')}.`
    );
  }

  let data = rawData;
  if (typeof rawData === 'string') {
    try {
      data = JSON.parse(rawData);
    } catch {
      return {
        valid: false,
        errors: ['visualization_data không phải JSON hợp lệ.'],
        normalizedType,
        normalizedData: null,
      };
    }
  }

  if (!isPlainObject(data)) {
    errors.push('visualization_data phải là một JSON object.');
    return { valid: false, errors, normalizedType, normalizedData: null };
  }

  if (typeof data.title !== 'string' || data.title.trim().length === 0) {
    errors.push('visualization_data.title là bắt buộc và phải là chuỗi khác rỗng.');
  }

  if (data.description !== undefined && typeof data.description !== 'string') {
    errors.push('visualization_data.description phải là chuỗi.');
  }

  if (typeof data.code !== 'string' || data.code.trim().length === 0) {
    errors.push('visualization_data.code là bắt buộc và phải là chuỗi mã C++ khác rỗng.');
  }

  if (!Array.isArray(data.steps) || data.steps.length === 0) {
    errors.push('visualization_data.steps phải là mảng có ít nhất 1 bước.');
  } else {
    data.steps.forEach((step, idx) => {
      const prefix = `steps[${idx}]`;
      if (!isPlainObject(step)) {
        errors.push(`${prefix} phải là object.`);
        return;
      }
      if (!Number.isInteger(step.stepNumber) || step.stepNumber < 1) {
        errors.push(`${prefix}.stepNumber phải là số nguyên >= 1.`);
      }
      if (!Number.isInteger(step.highlightLine) || step.highlightLine < 1) {
        errors.push(`${prefix}.highlightLine phải là số nguyên >= 1.`);
      }
      if (typeof step.explanation !== 'string' || step.explanation.trim().length === 0) {
        errors.push(`${prefix}.explanation là bắt buộc và phải là chuỗi khác rỗng.`);
      }
      if (!isPlainObject(step.variables)) {
        errors.push(`${prefix}.variables phải là object key-value.`);
      } else {
        for (const [k, v] of Object.entries(step.variables)) {
          if (!isPrimitiveOrNull(v)) {
            errors.push(`${prefix}.variables.${k} chỉ được chứa string, number, boolean hoặc null.`);
          }
        }
      }
      if (!isPlainObject(step.visualState)) {
        errors.push(`${prefix}.visualState phải là object.`);
      }
    });
  }

  return {
    valid: errors.length === 0,
    errors,
    normalizedType,
    normalizedData: errors.length === 0 ? data : null,
  };
}
