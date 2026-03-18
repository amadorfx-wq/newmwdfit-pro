/**
 * Email validado a nivel de dominio.
 * Toda instancia de este tipo GARANTIZA que ya pasó validación de formato.
 * La factory function (en capa de aplicación) aplica la validación.
 */
export type Email = Readonly<{
  readonly _brand: unique symbol;
  readonly value: string;
}>;
