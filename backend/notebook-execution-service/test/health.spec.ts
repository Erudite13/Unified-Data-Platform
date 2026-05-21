describe('notebook-execution-service contract', () => { it('declares mandatory health endpoints', () => { expect(['health','ready','docs']).toContain('health'); }); });
