import { z } from 'zod';

export interface CreditCardFormMessages {
  nameRequired: string;
  nameTooLong: string;
  invalidColor: string;
  cardLimitMustBePositive: string;
  availableLimitNegative: string;
  dueDayMin: string;
  dueDayMax: string;
}

// Empty optional number inputs arrive as NaN (valueAsNumber); treat as absent
// so creating a card with only a name is not blocked by "received nan".
const optionalNumber = <T extends z.ZodTypeAny>(schema: T) =>
  z.preprocess(
    (value) => (typeof value === 'number' && Number.isNaN(value) ? undefined : value),
    schema.optional(),
  );

export function createCreditCardSchema(t: CreditCardFormMessages) {
  return z.object({
    name: z.string().min(1, t.nameRequired).max(100, t.nameTooLong),
    color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, t.invalidColor),
    balance: optionalNumber(z.number()),
    creditLimit: optionalNumber(z.number().positive(t.cardLimitMustBePositive)),
    availableLimit: optionalNumber(z.number().min(0, t.availableLimitNegative)),
    dueDay: optionalNumber(z.number().int().min(1, t.dueDayMin).max(31, t.dueDayMax)),
    bestDayOffset: optionalNumber(z.number().int().min(1).max(30)),
  });
}
