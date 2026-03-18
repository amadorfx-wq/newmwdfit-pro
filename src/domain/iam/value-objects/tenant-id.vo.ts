/**
 * Identificador opaco de Tenant.
 * Branded type: previene que un string crudo sea aceptado donde se espera un TenantId.
 * Error en compile-time, no runtime.
 */
export type TenantId = Readonly<{
  readonly _brand: unique symbol;
  readonly value: string;
}>;
