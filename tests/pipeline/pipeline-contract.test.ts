import { EXCHANGE, nextRoutingKey } from '../../shared/event-contracts/src';
describe('pipeline contracts', () => {
  it('uses the expected exchange', () => expect(EXCHANGE).toBe('udp.pipeline'));
  it('routes by event type', () => expect(nextRoutingKey('dataset.ingested')).toBe('dataset.ingested'));
});
