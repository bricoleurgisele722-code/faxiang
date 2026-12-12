import { capBridge } from '../native/capBridge';

export const hapticService = {
  async triggerLightImpact(): Promise<void> {
    await capBridge.triggerLightHaptic();
  },
};
