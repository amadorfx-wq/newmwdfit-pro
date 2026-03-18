import type { DomainEvent } from './domain-event';

/**
 * IEventDispatcher: Puerto para la publicación de eventos de dominio.
 *
 * El dominio EMITE eventos a través de esta interfaz.
 * La infraestructura decide el mecanismo: in-memory bus, message queue, etc.
 *
 * Contrato:
 *  - dispatch() NO puede fallar silenciosamente. Si falla, lanza excepción.
 *  - Los eventos DEBEN ser dispatched DESPUÉS de que la transacción de negocio
 *    haya completado exitosamente (patrón Outbox en infra si es necesario).
 */
export interface IEventDispatcher {
  dispatch(event: DomainEvent): Promise<void>;
  dispatchAll(events: readonly DomainEvent[]): Promise<void>;
}

/**
 * IEventSubscriber: Puerto para la suscripción a eventos de dominio.
 *
 * Los módulos que reaccionan a eventos IAM implementan esta interfaz.
 */
export interface IEventSubscriber<T extends DomainEvent = DomainEvent> {
  readonly subscribedTo: T['eventType'];
  handle(event: T): Promise<void>;
}
