import {
  ValidationArguments,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';

export const MAX_SPECS = 50;
export const MAX_SPEC_KEY = 100;
export const MAX_SPEC_VALUE = 255;

// specs are a flat "name -> text" object: { "width": "142 mm" }
@ValidatorConstraint({ name: 'isSpecs', async: false })
export class IsSpecsConstraint implements ValidatorConstraintInterface {
  validate(value: unknown): boolean {
    if (value === null) return true;
    if (typeof value !== 'object' || Array.isArray(value)) return false;
    const entries = Object.entries(value);
    return (
      entries.length <= MAX_SPECS &&
      entries.every(
        ([key, text]) =>
          key.trim() !== '' &&
          key.length <= MAX_SPEC_KEY &&
          typeof text === 'string' &&
          text.trim() !== '' &&
          text.length <= MAX_SPEC_VALUE,
      )
    );
  }

  defaultMessage(_: ValidationArguments): string {
    return `specs must be an object of up to ${MAX_SPECS} non-empty "name": "text" pairs (name up to ${MAX_SPEC_KEY}, text up to ${MAX_SPEC_VALUE} characters)`;
  }
}
