/**
 * DomainEvent: Base inmutable para todos los eventos de dominio.
 *
 * Todo cambio de estado crítico en el módulo IAM DEBE emitir un evento.
 * Estos eventos son la fuente de verdad para:
 *  - Logs de Auditoría (trazabilidad legal)
 *  - Integración entre módulos (vía mediador, no acoplamiento directo)
 *  - Reconstrucción de estado (Event Sourcing futuro, si aplica)
 *
 * Contrato: Los eventos son INMUTABLES y RETROSPECTIVOS.
 * Describen algo que YA OCURRIÓ, nunca algo que debería ocurrir.
 */
export interface DomainEvent {
  /** Identificador único del evento (UUID) */
  readonly eventId: string;
  /** Tipo discriminante del evento */
  readonly eventType: string;
  /** Timestamp de cuándo ocurrió el evento */
  readonly occurredAt: Date;
  /** ID del User que originó la acción (null si fue el sistema) */
  readonly triggeredBy: string | null;
  /** TenantId donde ocurrió el evento (null si es global) */
  readonly tenantId: string | null;
  /** Versión del esquema del evento (para evolución de contratos) */
  readonly schemaVersion: number;
}
