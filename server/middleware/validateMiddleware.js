/**
 * Declarative request payload validator middleware.
 * Supports type checks, string trimming/length bounds, numeric ranges, enums, and arrays.
 */
function validateBody(schema) {
    return (req, res, next) => {
        const body = req.body;
        if (!body || typeof body !== 'object' || Array.isArray(body)) {
            return res.status(400).json({ message: 'Request body must be a JSON object.' });
        }

        const errors = [];

        for (const [field, rules] of Object.entries(schema)) {
            const raw = body[field];

            if (raw === undefined || raw === null || raw === '') {
                if (rules.required) {
                    errors.push(rules.requiredMessage || `${field} is required.`);
                }
                continue;
            }

            if (rules.type === 'string') {
                if (typeof raw !== 'string') {
                    errors.push(`${field} must be a string.`);
                    continue;
                }
                const val = rules.trim !== false ? raw.trim() : raw;
                if (rules.required && val.length === 0) {
                    errors.push(rules.requiredMessage || `${field} cannot be empty.`);
                    continue;
                }
                if (rules.minLength && val.length < rules.minLength) {
                    errors.push(`${field} must be at least ${rules.minLength} characters.`);
                }
                if (rules.maxLength && val.length > rules.maxLength) {
                    errors.push(`${field} cannot exceed ${rules.maxLength} characters.`);
                }
                if (rules.pattern && !rules.pattern.test(val)) {
                    errors.push(rules.patternMessage || `${field} has an invalid format.`);
                }
            } else if (rules.type === 'number') {
                const num = Number(raw);
                if (!Number.isFinite(num)) {
                    errors.push(`${field} must be a valid number.`);
                    continue;
                }
                if (rules.min !== undefined && num < rules.min) {
                    errors.push(`${field} must be at least ${rules.min}.`);
                }
                if (rules.max !== undefined && num > rules.max) {
                    errors.push(`${field} cannot exceed ${rules.max}.`);
                }
            } else if (rules.type === 'boolean') {
                if (typeof raw !== 'boolean') {
                    errors.push(`${field} must be a boolean.`);
                }
            } else if (rules.type === 'array') {
                if (!Array.isArray(raw)) {
                    errors.push(`${field} must be an array.`);
                    continue;
                }
                if (rules.minItems && raw.length < rules.minItems) {
                    errors.push(`${field} must contain at least ${rules.minItems} item(s).`);
                }
                if (rules.maxItems && raw.length > rules.maxItems) {
                    errors.push(`${field} cannot exceed ${rules.maxItems} item(s).`);
                }
            }

            if (rules.enum && !rules.enum.includes(raw)) {
                errors.push(`${field} must be one of: ${rules.enum.join(', ')}.`);
            }
        }

        if (errors.length > 0) {
            return res.status(400).json({ message: errors[0], errors });
        }

        next();
    };
}

module.exports = { validateBody };
