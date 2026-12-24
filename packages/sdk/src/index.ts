import { deployments } from './deployments.ts';

export * from './types.ts';
export { createClient } from './client.ts';
export { outlook, worstYear, type Estimate, type Outlook, type Stretch } from './growth.ts';
export { createBurnerGiver, createQuantumKey } from './keys.ts';
export { returnsIn } from './history.ts';
export { demoYear, ownsFund, replayYearOf, tokenOf, vaultOf } from './vault.ts';

/** Changes with every deployment, so a browser never mixes up funds from two of them. */
export const DEPLOYMENT: string = deployments.worlds[0].vault;
