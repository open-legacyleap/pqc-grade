// The one post-quantum surface in the fixture.
import { ml_kem768 } from '@noble/post-quantum/ml-kem';

export const kem = ml_kem768.keygen();