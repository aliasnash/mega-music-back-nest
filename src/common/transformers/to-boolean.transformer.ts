import { TransformFnParams } from 'class-transformer';

/** Преобразует строковые 'true'/'false' (из query/multipart) в boolean. */
export function toBoolean({ value }: TransformFnParams): boolean | unknown {
    if (value === 'true' || value === true) return true;
    if (value === 'false' || value === false) return false;
    return value;
}
