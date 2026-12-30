import { describe, expect, it } from 'vitest';
import { createMockServices } from '@/services';
import { evaluateTwoProportionExperiment } from '@/services/mockServices';

describe('evaluateTwoProportionExperiment()', () => {
  it('returns inconclusive when either arm has zero observations', () => {
    const res = evaluateTwoProportionExperiment({
      n1: 0,
      conversions1: 0,
      n2: 100,
      conversions2: 10,
    });

    expect(res.isStatisticallySignificant).toBe(false);
    expect(res.pValue).toBe(1);
    expect(res.zScore).toBe(0);
    expect(res.inconclusiveReason).toMatch(/Insufficient sample size/i);
    expect(res.provenance).toBe('demo');
  });

  it('returns inconclusive when sample size or expected cell counts are too small', () => {
    const res = evaluateTwoProportionExperiment({
      n1: 25,
      conversions1: 2,
      n2: 25,
      conversions2: 6,
    });

    expect(res.isStatisticallySignificant).toBe(false);
    expect(res.inconclusiveReason).toMatch(/Insufficient sample size/i);
    expect(res.provenance).toBe('demo');
  });

  it('returns inconclusive when pValue >= 0.05 even with large sample sizes', () => {
    const res = evaluateTwoProportionExperiment({
      n1: 1000,
      conversions1: 100,
      n2: 1000,
      conversions2: 108,
    });

    expect(res.n1).toBe(1000);
    expect(res.n2).toBe(1000);
    expect(res.pValue).toBeGreaterThanOrEqual(0.05);
    expect(res.isStatisticallySignificant).toBe(false);
    expect(res.inconclusiveReason).toMatch(/Not statistically significant/i);
    expect(res.provenance).toBe('demo');
  });

  it('computes valid z-score, p-value, CI, power, and MDE for a statistically significant difference', () => {
    const res = evaluateTwoProportionExperiment({
      n1: 2000,
      conversions1: 100,
      n2: 2000,
      conversions2: 180,
    });

    expect(res.p1).toBeCloseTo(0.05, 4);
    expect(res.p2).toBeCloseTo(0.09, 4);
    expect(res.absoluteEffect).toBeCloseTo(0.04, 4);
    expect(res.relativeEffect).toBeCloseTo(0.8, 4);
    expect(res.ci95Low).toBeGreaterThan(0);
    expect(res.ci95High).toBeGreaterThan(res.ci95Low);
    expect(res.zScore).toBeGreaterThan(4);
    expect(res.pValue).toBeLessThan(0.001);
    expect(res.power).toBeGreaterThan(0.95);
    expect(res.mde).toBeGreaterThan(0);
    expect(res.mde).toBeLessThan(0.05);
    expect(res.isStatisticallySignificant).toBe(true);
    expect(res.inconclusiveReason).toBeNull();
    expect(res.provenance).toBe('demo');
  });
});

describe('Experimentation Service statistical integrity', () => {
  it('never fabricates confidence on creation and refuses to declare a winner on insufficient data', async () => {
    const services = createMockServices();

    const created = await services.experiments.create({
      repositoryId: 'repo-auso-core',
      campaignId: 'camp-auso-v18',
      name: 'Hook Framing Test',
      hypothesis: 'Benchmark-first hook improves click-through rate over narrative hook.',
      variableTested: 'hook',
      primaryMetric: 'ctr',
      arms: [
        { label: 'Control (Narrative)', description: 'Standard narrative intro' },
        { label: 'Variant (Benchmark)', description: 'Reproducible metric lead' },
      ],
    });

    expect(created.error).toBeUndefined();
    expect(created.provenance).toBe('demo');
    expect(created.data.confidenceLevel).toBe(0);
    expect(created.data.winningArmId).toBeNull();
    expect(created.data.evaluation?.isStatisticallySignificant).toBe(false);

    // Record inadequate observations (too few expected conversions)
    const arm1 = created.data.arms[0];
    const arm2 = created.data.arms[1];
    await services.experiments.recordObservation({
      experimentId: created.data.id,
      armId: arm1.id,
      impressions: 20,
      engagements: 3,
      clicks: 1,
    });
    const obs2 = await services.experiments.recordObservation({
      experimentId: created.data.id,
      armId: arm2.id,
      impressions: 20,
      engagements: 6,
      clicks: 3,
    });

    expect(obs2.data.status).toBe('inconclusive');
    expect(obs2.data.evaluation?.isStatisticallySignificant).toBe(false);

    // Attempting to conclude must fail and refuse to declare a winner
    const concludeAttempt = await services.experiments.concludeExperiment({
      experimentId: created.data.id,
      winningArmId: arm2.id,
    });

    expect(concludeAttempt.error).toBeTruthy();
    expect(concludeAttempt.data.winningArmId).toBeNull();
    expect(concludeAttempt.data.status).toBe('insufficient_data');
  });

  it('concludes and declares the winning arm when observations reach statistical significance', async () => {
    const services = createMockServices();

    const created = await services.experiments.create({
      repositoryId: 'repo-auso-core',
      campaignId: 'camp-auso-v18',
      name: 'Diagram vs Plain Snippet',
      hypothesis: 'Architecture diagram increases click-through rate.',
      variableTested: 'visual_style',
      primaryMetric: 'ctr',
      arms: [
        { label: 'Control (Snippet)', description: 'Code block only' },
        { label: 'Variant (Diagram)', description: 'System diagram card' },
      ],
    });

    const [arm1, arm2] = created.data.arms;

    await services.experiments.recordObservation({
      experimentId: created.data.id,
      armId: arm1.id,
      impressions: 2000,
      engagements: 150,
      clicks: 80,
    });
    await services.experiments.recordObservation({
      experimentId: created.data.id,
      armId: arm2.id,
      impressions: 2000,
      engagements: 260,
      clicks: 170,
    });

    const evalRes = await services.experiments.evaluate(created.data.id);
    expect(evalRes.error).toBeUndefined();
    expect(evalRes.data?.isStatisticallySignificant).toBe(true);
    expect(evalRes.data?.pValue).toBeLessThan(0.05);

    const concluded = await services.experiments.concludeExperiment({
      experimentId: created.data.id,
    });
    expect(concluded.error).toBeUndefined();
    expect(concluded.data.status).toBe('concluded');
    expect(concluded.data.winningArmId).toBe(arm2.id);

    const resultsRes = await services.experiments.getResults(created.data.id);
    expect(resultsRes.data).toHaveLength(2);
    expect(resultsRes.provenance).toBe('demo');
  });
});
